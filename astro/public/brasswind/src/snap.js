// Binary snapshots and the client-side copy of the match that they update.
import { MAPS, MODES, SHIP_KEYS, GUN_KEYS } from './data.js';
import { makeShip, outfit } from './sim.js';
import { makeTerrain } from './terrain.js';
import { add, clamp, scale, v3 } from './util.js';

const buf = new ArrayBuffer(4096), dv = new DataView(buf); let o = 0;
const w8 = n => dv.setUint8(o++, clamp(Math.round(n), 0, 255)), wi8 = n => dv.setInt8(o++, clamp(Math.round(n), -127, 127)), w16 = n => { dv.setUint16(o, clamp(Math.round(n), 0, 65535)); o += 2; }, wi16 = n => { dv.setInt16(o, clamp(Math.round(n), -32767, 32767)); o += 2; }, wf = n => { dv.setFloat32(o, n); o += 4; };
const wq = q => { for (const k of ['x', 'y', 'z', 'w']) wi16(q[k] * 32000); }, wv = (v, s) => { wi16(v.x * s); wi16(v.y * s); wi16(v.z * s); }, wp = p => { wf(p.x); wf(p.y); wf(p.z); };
const PH = ['warm', 'play', 'end'];

export function encode(m, seq) {
  o = 0; w8(1); w8(m.ships.length); dv.setUint32(o, seq); o += 4; wf(m.t); wf(m.time); w8(PH.indexOf(m.phase)); wf(m.phaseT); wf(m.score[0]); wf(m.score[1]); wi8(m.winner);
  for (const w of m.wells) { wi8(w.own); wi8(w.cap * 100); w8(w.n[0]); w8(w.n[1]); }
  if (m.crate) { const c = m.crate; wp(c.p); wi8(c.by); w8(c.state); w8(c.t); w8(c.spot); }
  w8(m.tethers.length); for (const t of m.tethers) { w8(t.a); w8(t.b); w8(t.l); wv(t.at, 200); w8(t.t * 20); }
  for (const s of m.ships) {
    w8(SHIP_KEYS.indexOf(s.kind)); for (let i = 0; i < 5; i++) w8(s.loadout[i] ? GUN_KEYS.indexOf(s.loadout[i]) : 255);
    w8((s.dead ? 1 : 0) | (s.boosting ? 2 : 0) | (s.carry ? 4 : 0) | (s.protect > 0 ? 8 : 0) | (s.docked ? 16 : 0) | (s.busy ? 32 : 0)); wp(s.p); wq(s.q); wv(s.v, 200); wv(s.w, 2000); wi8(s.thr * 100); wi8(s.turn * 100);
    w16(s.armour); w16(s.hull); w16(s.balloon); w16(s.eng[0]); w16(s.eng[1]); w16(s.broken); w8(s.fire * 10); w8(s.work); w8(s.order); w8((s.workT || 0) * 200); w8(s.spOn * 10); w8(s.spCd * 8); w8(s.steam * 250); w8(Math.max(s.respawn, 0) * 20); w8(s.kills); w8(s.deaths); w16(s.obj); w16(s.dmg / 4);
    for (let i = 0; i < 5; i++) { const g = s.guns[i]; if (g) { w8(g.hp / 2); wi16(g.yaw * 8000); wi16(g.pitch * 8000); w8(g.ammo); w8(g.reload * 20); w8(g.on ? 1 : 0); } else o += 8; }
  }
  return buf.slice(0, o);
}

export class Replica {
  constructor({ mode, map, size }) {
    this.mode = mode; this.map = map; this.size = size; this.md = MODES[mode]; this.def = MAPS[map]; this.terrain = makeTerrain(map); this.phase = 'warm'; this.phaseT = 5; this.t = 0; this.time = 0; this.score = [0, 0]; this.winner = -1; this.seq = 0; this.tethers = []; this.at = 0;
    this.wells = mode === 'wells' ? this.def.wells.map(p => ({ p: v3(...p), own: -1, cap: 0, n: [0, 0] })) : []; this.crate = mode === 'cargo' ? { p: v3(), v: v3(), by: -1, state: 0, t: 6, spot: 0 } : null;
    this.docks = [0, 1].map(t => v3(this.def.dock.x * (t ? 1 : -1), this.def.dock.y + 20, this.def.dock.z * (t ? 1 : -1))); this.ships = Array.from({ length: size * 2 }, (_, i) => makeShip(i, i % 2, 'corsair'));
  }
  apply(ab, now) {
    const d = new DataView(ab); let i = 0; const r8 = () => d.getUint8(i++), ri8 = () => d.getInt8(i++), r16 = () => { i += 2; return d.getUint16(i - 2); }, ri16 = () => { i += 2; return d.getInt16(i - 2); }, rf = () => { i += 4; return d.getFloat32(i - 4); }, rv = s => v3(ri16() / s, ri16() / s, ri16() / s), rp = () => v3(rf(), rf(), rf());
    if (r8() !== 1 || r8() !== this.ships.length) return false; const seq = d.getUint32(i); i += 4; if (seq <= this.seq) return false; this.seq = seq; this.at = now;
    this.t = rf(); this.time = rf(); this.phase = PH[r8()]; this.phaseT = rf(); this.score = [rf(), rf()]; this.winner = ri8();
    for (const w of this.wells) { w.own = ri8(); w.cap = ri8() / 100; w.n = [r8(), r8()]; } if (this.crate) { const c = this.crate; c.p = rp(); c.by = ri8(); c.state = r8(); c.t = r8(); c.spot = r8(); }
    this.tethers = Array.from({ length: r8() }, () => ({ a: r8(), b: r8(), l: r8(), at: rv(200), t: r8() / 20 }));
    for (const s of this.ships) {
      const kind = SHIP_KEYS[r8()], lo = []; for (let k = 0; k < 5; k++) { const g = r8(); if (g !== 255) lo.push(GUN_KEYS[g]); } if (kind !== s.kind || lo.join() !== s.loadout.join()) { const n = s.next; outfit(s, kind, lo); s.next = n; }
      const f = r8(), was = s.dead; s.dead = !!(f & 1); s.boosting = !!(f & 2); s.carry = !!(f & 4); s.protect = f & 8 ? 1 : 0; s.docked = !!(f & 16); s.busy = !!(f & 32); s.p = rp(); s.q = { x: ri16() / 32000, y: ri16() / 32000, z: ri16() / 32000, w: ri16() / 32000 }; s.v = rv(200); s.w = rv(2000); s.thr = ri8() / 100; s.turn = ri8() / 100; if (was && !s.dead) s.rp = null;
      s.armour = r16(); s.hull = r16(); s.balloon = r16(); s.eng = [r16(), r16()]; s.broken = r16(); s.fire = r8() / 10; s.work = r8(); s.order = r8(); s.workT = r8() / 200; s.spOn = r8() / 10; s.spCd = r8() / 8; s.steam = r8() / 250; s.respawn = r8() / 20; s.kills = r8(); s.deaths = r8(); s.obj = r16(); s.dmg = r16() * 4;
      for (let k = 0; k < 5; k++) { const g = s.guns[k]; if (g) { g.hp = r8() * 2; g.yaw = ri16() / 8000; g.pitch = ri16() / 8000; g.ammo = r8(); g.reload = r8() / 20; g.on = !!r8(); } else i += 8; }
    }
    return true;
  }
  // Airships are heavy, so running them ahead from the last snapshot hides the delay better than waiting for the next one.
  predict(dt, now) {
    const age = clamp((now - this.at) / 1000, 0, 0.4), k = 1 - Math.exp(-dt * 11);
    for (const s of this.ships) {
      if (s.dead) continue; const p = add(s.p, s.v, age), w = s.w, l = Math.hypot(w.x, w.y, w.z), a = l * age / 2, n = l > 1e-5 ? Math.sin(a) / l : 0, d = { x: w.x * n, y: w.y * n, z: w.z * n, w: Math.cos(a) }, b = s.q, q = { w: d.w * b.w - d.x * b.x - d.y * b.y - d.z * b.z, x: d.w * b.x + d.x * b.w + d.y * b.z - d.z * b.y, y: d.w * b.y - d.x * b.z + d.y * b.w + d.z * b.x, z: d.w * b.z + d.x * b.y - d.y * b.x + d.z * b.w };
      if (!s.rp || Math.hypot(s.rp.x - p.x, s.rp.y - p.y, s.rp.z - p.z) > 40) { s.rp = p; s.rq = q; continue; }
      const e = add(s.rp, s.v, dt); s.rp = add(e, { x: p.x - e.x, y: p.y - e.y, z: p.z - e.z }, k); s.rq = nlerp(s.rq, q, 1 - Math.exp(-dt * 14));
    }
  }
}
export function nlerp(a, b, t) { const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1, r = { x: a.x + (b.x * s - a.x) * t, y: a.y + (b.y * s - a.y) * t, z: a.z + (b.z * s - a.z) * t, w: a.w + (b.w * s - a.w) * t }, l = Math.hypot(r.x, r.y, r.z, r.w) || 1; return { x: r.x / l, y: r.y / l, z: r.z / l, w: r.w / l }; }
