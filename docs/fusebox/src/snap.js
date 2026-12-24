// Binary snapshots: the full match state in about 1 kB, written by the host and applied to a client-side Sim.
import { RUNNER_KEYS, FOE_KEYS } from './data.js';
import { DT, move } from './sim.js';
import { clamp } from './util.js';

const PH = ['ready', 'play', 'over', 'end'], buf = new ArrayBuffer(16384), dv = new DataView(buf); let o = 0;
const w8 = n => dv.setUint8(o++, clamp(Math.round(n), 0, 255)), wi8 = n => dv.setInt8(o++, clamp(Math.round(n), -127, 127)), w16 = n => { dv.setUint16(o, clamp(Math.round(n), 0, 65535)); o += 2; }, wi16 = n => { dv.setInt16(o, clamp(Math.round(n), -32767, 32767)); o += 2; }, wf = n => { dv.setFloat32(o, n); o += 4; }, w32 = n => { dv.setUint32(o, n); o += 4; };

export function encode(w, seq, acks) {
  o = 0; w8(7); w32(seq); wf(w.t); wf(w.time); w8(PH.indexOf(w.phase)); wf(w.phaseT); w8(w.round); wi8(w.winner); w16(w.slab); for (let i = 0; i < 8; i++) { w8(w.wins[i]); wf(w.score[i]); }
  w8(w.zone ? 1 : 0); if (w.zone) { w8(w.zone.x); w8(w.zone.y); wi8(w.zone.own); } for (const c of w.cores) w8(c.hp); if (w.level) { w8(w.exit?.open ? 1 : 0); w8(w.lives); w8(w.left); w8(w.need); w8(w.lostLife ? 1 : 0); }
  for (let i = 0; i < w.occ.length; i++) w8(w.occ[i] | (w.item[i] << 3));
  w8(w.players.length); for (const p of w.players) {
    w32(acks?.[p.id] || 0); w8((p.on ? 1 : 0) | (p.alive ? 2 : 0) | (p.ghost ? 4 : 0) | (p.kick ? 8 : 0) | (p.pierce ? 16 : 0) | (p.shield ? 32 : 0) | (p.lock ? 64 : 0)); w8(RUNNER_KEYS.indexOf(p.run) | (p.team << 4)); w8(p.held | (p.curse << 2)); w8(p.special);
    wf(p.x); wf(p.y); wi16(p.vx * 1000); wi16(p.vy * 1000); wi16(p.kx * 1000); wi16(p.ky * 1000); wi16(p.face * 5000); wi16(p.jx * 1000); wi16(p.jy * 1000); w8(p.bombs | (p.range << 4)); w8(p.speed); w16(p.cd * 1000); w16(p.dash * 10000); w16(p.air * 10000); w16(p.frozen * 1000); w16(p.inv * 1000); w16(p.cloak * 1000); w16(p.curseT * 1000); w16(Math.max(0, p.respawn) * 1000); w8(p.kills); w8(p.deaths); w8(p.chips);
  }
  w8(w.bombs.length); for (const b of w.bombs) { w16(b.id); wi8(b.o); wi8(b.team); w16(b.x * 256 + 256); w16(b.y * 256 + 256); w8(b.tx); w8(b.ty); w8((b.dx + 1) | ((b.dy + 1) << 2) | (b.p ? 16 : 0) | (b.free ? 32 : 0) | (b.belt ? 64 : 0) | (b.barrel ? 128 : 0)); w8(b.spd * 10); w8(b.r | (b.k << 4)); w16(Math.max(0, b.f) * 1000); w8(Math.max(0, b.air) * 200); w8(b.at * 200); w16(b.sx * 256 + 256); w16(b.sy * 256 + 256); }
  w8(w.foes.length); for (const f of w.foes) { w16(f.id); w8(FOE_KEYS.indexOf(f.type)); w16(f.x * 256); w16(f.y * 256); w8(f.tx); w8(f.ty); w8(f.dir | (f.st << 2) | (f.kind << 4)); w8(f.hp); w8(f.max); w8(Math.max(0, f.stun) * 50); w8(Math.max(0, f.tm) * 40); }
  return buf.slice(0, o);
}

export function apply(w, ab) {
  const d = new DataView(ab); let i = 0; const r8 = () => d.getUint8(i++), ri8 = () => d.getInt8(i++), r16 = () => { i += 2; return d.getUint16(i - 2); }, ri16 = () => { i += 2; return d.getInt16(i - 2); }, rf = () => { i += 4; return d.getFloat32(i - 4); }, r32 = () => { i += 4; return d.getUint32(i - 4); };
  if (r8() !== 7) return null; const seq = r32(); if (seq <= w.seq) return null; w.seq = seq; const acks = []; w.t = rf(); w.time = rf(); w.phase = PH[r8()]; w.phaseT = rf(); w.round = r8(); w.winner = ri8(); w.slab = r16(); for (let k = 0; k < 8; k++) { w.wins[k] = r8(); w.score[k] = rf(); }
  if (r8()) w.zone = { x: r8(), y: r8(), own: ri8() }; else w.zone = null; for (const c of w.cores) c.hp = r8(); if (w.level) { w.exit = { x: w.W - 2, y: w.H - 2, open: !!r8() }; w.lives = r8(); w.left = r8(); w.need = r8(); w.lostLife = !!r8(); }
  for (let k = 0; k < w.occ.length; k++) { const v = r8(); w.occ[k] = v & 7; w.item[k] = v >> 3; }
  const n = r8(); for (let k = 0; k < n; k++) {
    const p = w.players[k] || {}; acks[k] = r32(); let f = r8(); p.on = !!(f & 1); p.alive = !!(f & 2); p.ghost = !!(f & 4); p.kick = f & 8 ? 1 : 0; p.pierce = f & 16 ? 1 : 0; p.shield = f & 32 ? 1 : 0; p.lock = f & 64 ? 1 : 0; f = r8(); p.run = RUNNER_KEYS[f & 15]; p.team = f >> 4; f = r8(); p.held = f & 3; p.curse = f >> 2; p.special = r8();
    p.x = rf(); p.y = rf(); p.vx = ri16() / 1000; p.vy = ri16() / 1000; p.kx = ri16() / 1000; p.ky = ri16() / 1000; p.face = ri16() / 5000; p.jx = ri16() / 1000; p.jy = ri16() / 1000; f = r8(); p.bombs = f & 15; p.range = f >> 4; p.speed = r8(); p.cd = r16() / 1000; p.dash = r16() / 10000; p.air = r16() / 10000; p.frozen = r16() / 1000; p.inv = r16() / 1000; p.cloak = r16() / 1000; p.curseT = r16() / 1000; p.respawn = r16() / 1000; p.kills = r8(); p.deaths = r8(); p.chips = r8();
  }
  w.bombs = Array.from({ length: r8() }, () => { const b = { id: r16(), o: ri8(), team: ri8(), x: r16() / 256 - 1, y: r16() / 256 - 1, tx: r8(), ty: r8() }; let f = r8(); b.dx = (f & 3) - 1; b.dy = ((f >> 2) & 3) - 1; b.p = f & 16 ? 1 : 0; b.free = !!(f & 32); b.belt = !!(f & 64); b.barrel = !!(f & 128); b.spd = r8() / 10; f = r8(); b.r = f & 15; b.k = f >> 4; b.f = r16() / 1000; b.air = r8() / 200; b.at = r8() / 200; b.sx = r16() / 256 - 1; b.sy = r16() / 256 - 1; return b; });
  const old = new Map(w.foes.map(f => [f.id, f])); w.foes = Array.from({ length: r8() }, () => { const id = r16(), f = old.get(id) || { id, inv: 0, step: 0 }; f.type = FOE_KEYS[r8()]; f.x = r16() / 256; f.y = r16() / 256; f.tx = r8(); f.ty = r8(); const g = r8(); f.dir = g & 3; f.st = (g >> 2) & 3; f.kind = g >> 4; f.hp = r8(); f.max = r8(); f.stun = r8() / 50; f.tm = r8() / 40; return f; });
  return acks;
}

// Turn a client copy into the running match when the host has left.
export function takeOver(w) { w.auth = true; w.flames = []; w.warns = []; w.timers = []; w.events = []; w.endT = 0; w.dropT = 3; w.chipT = 1; w.waveT = 3; w.zoneT = 12; w.nextId = 30000; w.crates0 ??= 60; w.occ.forEach((o, i) => { if (o === 4) w.timers.push({ i, t: w.t + 3 }); }); for (const c of w.cores) c.inv = 0; for (const f of w.foes) f.inv = 0; w.crates0 = Math.max(40, w.occ.reduce((n, o) => n + (o === 2), 0)); }
export { DT, move };
