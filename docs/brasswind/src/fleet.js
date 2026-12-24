// Ship views, wrecks, and shells in flight. Reads simulation state, never writes it.
import * as THREE from 'three';
import { GLOW, FIRE, SMOKE, STREAK } from './fx.js';
import { BOUNDS, GUNS, GUN_KEYS, SHIPS } from './data.js';
import { PART, G, pellets } from './sim.js';
import { shipModel, shipShape } from './models.js';
import { add, clamp, damp, dist, lerp, norm, rand, rot, scale, unrot, sub, v3 } from './util.js';

const COL = { gatling: [7, 4.2, 1.4], flak: [6, 2.4, 0.7], scatter: [6, 4.4, 2], rifle: [2, 5, 7], burner: [0, 0, 0], harpoon: [2, 1.8, 1.4], mines: [0, 0, 0], cannon: [7, 3, 0.8], heavyflak: [7, 2.2, 0.6], carronade: [6.5, 4, 1.6], rockets: [8, 4, 1.4] };
const WID = { gatling: 0.09, flak: 0.17, scatter: 0.07, rifle: 0.13, harpoon: 0.13, cannon: 0.26, heavyflak: 0.24, carronade: 0.09, rockets: 0.2 };
const MUZ = { gatling: 0.5, flak: 1, scatter: 1.1, rifle: 1.1, burner: 0, harpoon: 0.5, mines: 0.5, cannon: 1.9, heavyflak: 1.7, carronade: 1.9, rockets: 0.9 };

export class Fleet {
  constructor(gfx, fx, tracers, audio, arena) { Object.assign(this, { gfx, fx, tracers, audio, arena }); this.v = []; this.shots = new Map(); this.wrecks = []; this.shake = 0; }
  clear() { for (const v of this.v) v && this.#remove(v); for (const w of this.wrecks) { this.gfx.scene.remove(w.m.g); w.m.dispose(); } this.v = []; this.wrecks = []; this.shots.clear(); }
  #remove(v) { this.gfx.scene.remove(v.m.g); v.m.dispose(); }
  view(s) {
    const sig = s.kind + s.loadout.join(); let v = this.v[s.id]; if (v?.sig === sig) return v; if (v) this.#remove(v);
    v = this.v[s.id] = { sig, m: shipModel(s.kind, s.team, s.loadout), prop: 0, smoke: rand(1), crew: v3(), rec: s.guns.map(() => 0) }; Object.assign(v.crew, { x: v.m.parts.boiler[0], y: v.m.parts.boiler[1], z: v.m.parts.boiler[2] }); this.gfx.scene.add(v.m.g); return v;
  }
  // Deck position the hand walks to for a part.
  #station(s, p) { const H = shipShape(s.kind), at = (x, z) => { const t = clamp(z / H.L + 0.5, 0.05, 0.95); return v3(clamp(x, -H.w(t) * 0.8, H.w(t) * 0.8), H.sh(t), z); }; if (p >= PART.GUN && p < PART.FIRE) { const q = s.guns[p - PART.GUN]?.slot; return q ? v3(q.x + (q.x > 0 ? -1 : 1), q.y, q.z + 0.6) : at(0, 0); } if (p === PART.ENGINE || p === PART.ENGINE + 1) return at(p === PART.ENGINE ? -9 : 9, s.spec.engines[0][2]); if (p === PART.BALLOON) return at(-0.8, -H.L * 0.12); if (p === PART.ARMOUR) return at(9, -H.L * 0.15); return at(0.6, H.L * 0.1 - 2.4); }

  update(dt, world, pose, me, first) {
    const fx = this.fx, cam = this.gfx.cam.position;
    for (const s of world.ships) {
      if (s.dead) { const v = this.v[s.id]; if (v && (v.gone = (v.gone || 0) + dt) > 0.6) { this.#remove(v); this.v[s.id] = null; } continue; } // online, the wreck event can arrive after the snapshot
      if (this.v[s.id]) this.v[s.id].gone = 0;
      const v = this.view(s), m = v.m, sp = s.spec, P = pose(s.id), far = dist(P.p, cam); v.pose = P;
      m.g.position.set(P.p.x, P.p.y, P.p.z); m.g.quaternion.set(P.q.x, P.q.y, P.q.z, P.q.w);
      m.dmg.value = damp(m.dmg.value, clamp(1 - s.hull / sp.hull) * 0.9 + (s.broken & 1 ? 0.1 : 0), 3, dt); const bl = s.balloon / sp.balloon, pop = s.broken & (1 << PART.BALLOON); m.tear.value = damp(m.tear.value, pop ? 0.85 : (1 - bl) * 0.62, 3, dt);
      v.sag = damp(v.sag ?? 1, pop ? 0.8 : 1, 1.5, dt); m.bag.scale.set(v.sag, 1, 1); m.bag.position.y = -(1 - v.sag) * 3;
      v.prop += dt * (3 + Math.abs(s.thr) * 26 * (s.boosting ? 1.5 : 1)) * (s.thr < 0 ? -1 : 1);
      m.props.forEach((p, i) => { const br = s.broken & (1 << (PART.ENGINE + i)); p.rotation.z = (i ? 1 : -1) * (br ? 0.6 : v.prop); });
      s.guns.forEach((q, i) => { const g = m.guns[i], br = s.broken & (1 << (PART.GUN + i)); g.yaw.rotation.y = q.slot.yaw + q.yaw; g.pitch.rotation.x = br ? -0.35 : q.pitch; v.rec[i] = damp(v.rec[i], 0, 9, dt); g.rec.position.z = v.rec[i]; if (q.key === 'gatling') g.rec.rotation.z += v.rec[i] * dt * 90; });
      // Crew
      const to = this.#station(s, s.busy ? s.work : 99), d = sub(to, v.crew), l = Math.hypot(d.x, d.z), h = m.hand; if (l > 0.15) { const k = Math.min(l, dt * 9) / l; v.crew = add(v.crew, d, k); h.rotation.set(0, Math.atan2(-d.x, -d.z), 0); h.position.set(v.crew.x, v.crew.y + Math.abs(Math.sin(performance.now() * 0.012)) * 0.12, v.crew.z); } else { h.position.set(v.crew.x, v.crew.y, v.crew.z); h.rotation.x = s.busy ? Math.max(0, Math.sin(performance.now() * 0.014)) * -0.35 : 0; if (s.busy && far < 160 && Math.random() < dt * 5) { const w = add(P.p, rot(P.q, add(v.crew, v3(0, 1, -0.7)))); if (s.work === PART.FIRE) fx.emit({ ...w, size: 0.3, grow: 1.4, life: 0.7, color: [0.8, 0.85, 0.9], a: 0.5, vy: 2 }); else fx.sparks(w, 3, 0.25); } }
      m.pilot.rotation.z = Math.sin(performance.now() * 0.002 + s.id) * 0.04 - s.turn * 0.15; m.pilot.visible = !(first && s.id === me); m.gunner.visible = s.gunner != null && !(first && s.id === me); if (m.gunner.visible) { let b = 0; s.guns.forEach((q, i) => { if (q.on) b = i; }); const q = s.guns[b], gy = q.slot.yaw + q.yaw; m.gunner.position.set(q.slot.x + Math.sin(gy) * 1.3, q.slot.y, q.slot.z + Math.cos(gy) * 1.3); m.gunner.rotation.y = gy; }
      // Funnel smoke, steam, damage smoke and fire
      v.smoke -= dt; if (v.smoke <= 0 && far < 900) {
        v.smoke = far > 350 ? 0.2 : 0.07; const W = (x, y, z) => add(P.p, rot(P.q, v3(x, y, z))), st = m.parts.stack, e = W(...st), hot = s.boosting || s.spOn > 0 && sp.special !== 'brace';
        fx.emit({ ...e, vx: s.v.x * 0.35, vy: s.v.y * 0.3 + 3.5, vz: s.v.z * 0.35, size: 0.5, grow: hot ? 1.9 : 1.1, life: rand(1.6, 2.8), color: hot ? [0.16, 0.13, 0.12] : [0.42, 0.4, 0.38], a: 0.26 + Math.abs(s.thr) * 0.22 });
        if (hot) for (const n of sp.engines) { const w = W(n[0], n[1], n[2] + 3); fx.emit({ ...w, vx: s.v.x * 0.5, vy: s.v.y * 0.5, vz: s.v.z * 0.5, size: 0.8, grow: 0.5, life: 0.22, color: [6, 2.4, 0.7], type: FIRE, add: 0.8 }); }
        const hurt = 1 - s.hull / sp.hull; if (hurt > 0.45 && Math.random() < hurt) { const w = W(rand(-1, 1) * sp.beam * 0.3, 0.5, rand(-0.3, 0.3) * sp.len); fx.emit({ ...w, vx: s.v.x * 0.5, vy: 3, vz: s.v.z * 0.5, size: 0.9, grow: 2, life: rand(1.5, 3), color: [0.1, 0.09, 0.09], a: 0.65 }); }
        sp.engines.forEach((n, i) => { if (s.broken & (1 << (PART.ENGINE + i))) fx.emit({ ...W(...n), vx: s.v.x * 0.4, vy: 3, vz: s.v.z * 0.4, size: 0.7, grow: 1.8, life: 1.8, color: [0.08, 0.075, 0.075], a: 0.7 }); });
        for (let i = 0; i < Math.min(s.fire, 8); i += 2.2) { const w = W(rand(-1, 1) * sp.beam * 0.4, rand(0, 1.2), rand(-0.38, 0.38) * sp.len); fx.emit({ ...w, vx: s.v.x * 0.75, vy: s.v.y * 0.7 + rand(3, 6), vz: s.v.z * 0.75, size: rand(0.7, 1.3), grow: 0.8, life: rand(0.35, 0.8), color: [5.5, 2.2, 0.5], type: FIRE, add: 0.6, drag: 0.6 }); }
        if (s.spOn > 0 && sp.special === 'steam') for (let i = 0; i < 5; i++) { const w = W(rand(-6, 6), rand(-3, 9), rand(-9, 9)); fx.emit({ ...w, vx: s.v.x * 0.3 + rand(-5, 5), vy: rand(-2, 3), vz: s.v.z * 0.3 + rand(-5, 5), size: 4, grow: 3.4, life: rand(3, 5), color: [0.72, 0.74, 0.76], a: 0.8, drag: 1 }); }
        if (s.v.y < -5 && pop) fx.emit({ ...W(rand(-2, 2), sp.bag.y, rand(-5, 5)), vy: 3, size: 1, grow: 2.4, life: 2, color: [0.6, 0.58, 0.54], a: 0.5 });
      }
    }
    this.#wreck(dt); this.#fly(dt, world, pose);
  }
  #wreck(dt) {
    this.wrecks = this.wrecks.filter(w => {
      w.t += dt; const g = w.m.g, fx = this.fx; w.v.y -= 5.5 * dt; w.v.x *= 1 - dt * 0.25; w.v.z *= 1 - dt * 0.25; g.position.addScaledVector(w.v, dt); g.rotateOnAxis(w.ax, dt * w.w * Math.min(w.t * 0.5, 1)); w.m.dmg.value = Math.min(1, w.m.dmg.value + dt); w.m.tear.value = Math.min(1.15, w.m.tear.value + dt * 0.5); w.m.bag.position.y += dt * 2.4; w.m.bag.scale.x = Math.max(0.35, w.m.bag.scale.x - dt * 0.2); w.m.bag.rotation.z += dt * 0.15;
      if ((w.s -= dt) < 0) { w.s = 0.05; const p = g.position; for (let i = 0; i < 2; i++) { const o = new THREE.Vector3(rand(-3, 3), rand(-2, 9), rand(-0.4, 0.4) * w.len).applyQuaternion(g.quaternion).add(p); fx.emit({ x: o.x, y: o.y, z: o.z, vx: w.v.x * 0.5, vy: w.v.y * 0.3 + 3, vz: w.v.z * 0.5, size: rand(1.4, 2.6), grow: 1, life: rand(0.5, 1), color: [6, 2.3, 0.5], type: FIRE, add: 0.6 }); fx.emit({ x: o.x, y: o.y, z: o.z, vy: 3, size: 2, grow: 3, life: rand(2.5, 4.5), color: [0.09, 0.08, 0.08], a: 0.7 }); } }
      if (w.boom > 0 && w.t > w.boom) { w.boom = w.boom > 1.4 ? 0 : w.boom + rand(0.5, 0.9); const o = new THREE.Vector3(rand(-2, 2), 0, rand(-6, 6)).applyQuaternion(g.quaternion).add(g.position); fx.explode(o, 1.6); this.audio.at('boom', o, 0.7); }
      const sunk = g.position.y < -46; if (sunk || w.t > 14) { if (sunk) fx.burst(16, { x: g.position.x, y: -8, z: g.position.z }, (x, y, z) => ({ vx: x * 14, vy: Math.abs(y) * 16 + 4, vz: z * 14, size: rand(3, 6), grow: 4, life: rand(2, 4), color: [0.7, 0.68, 0.66], a: 0.6, drag: 1.4 })); this.gfx.scene.remove(g); w.m.dispose(); return false; } return true;
    });
  }
  #fly(dt, world, pose) {
    const T = this.tracers;
    for (const [id, o] of this.shots) {
      o.t += dt; const g = o.gun; if (g.mine) o.v = scale(o.v, Math.exp(-dt * 0.75)); else o.v.y -= G * g.drop * dt; o.p = add(o.p, o.v, dt);
      if (o.t > o.life + 0.6) { this.shots.delete(id); if (g.mine) this.arena.mine(id, o.p, false); continue; }
      if (g.mine) { this.arena.mine(id, o.p, true); continue; } if (g.key === 'burner' || o.t > o.life) continue;
      const n = norm(o.v), l = Math.min(o.t * g.speed, g.key === 'gatling' ? 13 : g.pellets ? 6 : g.key === 'harpoon' ? 3 : 11); T.add(o.p, add(o.p, n, -l), WID[g.key], COL[g.key]);
      if (g.key === 'rockets' && (o.s = (o.s || 0) - dt) < 0) { o.s = 0.03; this.fx.emit({ ...o.p, size: 0.35, grow: 0.8, life: rand(0.6, 1.2), color: [0.5, 0.48, 0.46], a: 0.45 }); this.fx.emit({ ...o.p, size: 0.6, life: 0.09, color: [7, 3, 0.8], type: GLOW, add: 1 }); }
      if (g.key === 'harpoon') { const s = world.ships[o.by]; if (!s.dead) T.add(o.p, pose(o.by).p, 0.05, [0.3, 0.25, 0.17]); }
    }
  }
  event(e, world, pose, me) {
    const fx = this.fx, au = this.audio, cam = this.gfx.cam.position;
    if (e[0] === 'shot') {
      const [, id, by, gi, k, seed, x, y, z, dx, dy, dz] = e, gun = GUNS[GUN_KEYS[k]], dir = v3(dx, dy, dz), p = v3(x, y, z), s = world.ships[by], v = this.v[by]; pellets(gun, dir, seed).forEach((d, i) => this.shots.set(id + i, { gun, by, p, v: scale(d, gun.speed), t: 0, life: gun.mine || gun.range / gun.speed }));
      if (v) { v.rec[gi] = Math.min(0.9, 0.12 + (MUZ[gun.key] || 0.3) * 0.4); const g = v.m.guns[gi]; if (g && dist(p, cam) < 700) { const w = new THREE.Vector3(0, 0, -g.len).applyMatrix4(g.pitch.matrixWorld); if (gun.key === 'burner') { const u = scale(dir, 62); for (let i = 0; i < 2; i++) fx.emit({ x: w.x, y: w.y, z: w.z, vx: s.v.x + u.x + rand(-4, 4), vy: s.v.y + u.y + rand(-3, 3), vz: s.v.z + u.z + rand(-4, 4), size: 0.5, grow: 3.2, life: rand(0.7, 1.15), color: [6, 2.4, 0.55], type: FIRE, add: 0.55, drag: 0.35 }); if (Math.random() < 0.2) this.gfx.light(w, 0.25); } else { fx.muzzle({ x: w.x, y: w.y, z: w.z }, dir, MUZ[gun.key], s.v); if (gun.size === 'H' || by === me) this.gfx.light(w, 0.18 * MUZ[gun.key]); } } }
      if (by === me) this.shake = Math.min(1, this.shake + (MUZ[gun.key] || 0) * 0.13); au.at(gun.key, p, by === me ? 1 : 0.8);
    } else if (e[0] === 'hit') {
      const [, id, x, y, z, sid, part, by, k] = e, gun = GUNS[GUN_KEYS[k]], p = v3(x, y, z), big = !!gun.aoe; this.shots.delete(id); if (gun.mine) this.arena.mine(id, p, false); const d = dist(p, cam); if (d > 900) return;
      if (big) { fx.explode(p, gun.aoe > 10 ? 1.5 : gun.aoe > 5 ? 0.95 : 0.7); au.at(gun.aoe > 9 ? 'boom' : 'burst', p, 0.8); } else if (gun.key === 'burner') { if (Math.random() < 0.3) fx.emit({ ...p, size: 0.8, grow: 1.4, life: 0.5, color: [5, 2, 0.5], type: FIRE, add: 0.6, vy: 3 }); } else { fx.sparks(p, gun.key === 'gatling' ? 4 : 7, 0.5); au.at(sid < 0 ? 'thud' : part === PART.BALLOON ? 'rip' : 'clang', p, 0.5); }
      if (sid < 0) fx.smoke(p, big ? 5 : 1, big ? 1.4 : 0.6, 0.35); else if (part === PART.BALLOON) { if (gun.key !== 'burner') fx.smoke(p, 1, 0.6, 0.6); } else if (gun.dmg > 20) fx.splinters(p, 6, 0.7);
      if (sid === me) { this.shake = Math.min(1.2, this.shake + gun.dmg * 0.005); this.gfx.hurt = Math.min(0.7, this.gfx.hurt + gun.dmg * 0.0025); }
    } else if (e[0] === 'end') { this.shots.delete(e[1]); const p = v3(e[2], e[3], e[4]); this.arena.mine(e[1], p, false); if (e[5]) { fx.explode(p, 0.6); au.at('burst', p, 0.5); } }
    else if (e[0] === 'die') {
      const s = world.ships[e[1]], v = this.v[e[1]], p = v3(e[3], e[4], e[5]); fx.explode(p, 3.2, true); fx.explode(add(p, v3(0, s.spec.bag.y, 0)), 2.6, true); fx.splinters(p, 40, 1.7); au.at('wreck', p, 1.2); if (dist(p, cam) < 160) { this.shake = 1; this.gfx.flash = 0.35; }
      if (v) { v.m.hand.visible = v.m.gunner.visible = v.m.pilot.visible = false; this.wrecks.push({ m: v.m, v: new THREE.Vector3(s.v.x * 0.7, Math.min(s.v.y, 1), s.v.z * 0.7), ax: new THREE.Vector3(rand(-1, 1), rand(-0.3, 0.3), rand(-1, 1)).normalize(), w: rand(0.25, 0.55), t: 0, s: 0, len: s.spec.len, boom: 0.5 }); this.v[e[1]] = null; }
    } else if (e[0] === 'break') { const s = world.ships[e[1]], P = this.v[e[1]] && pose(e[1]); if (P) { const at = e[2] >= PART.GUN ? s.guns[e[2] - PART.GUN].slot : e[2] >= PART.ENGINE ? (([x, y, z]) => ({ x, y, z }))(s.spec.engines[e[2] - PART.ENGINE]) : e[2] === PART.BALLOON ? v3(0, s.spec.bag.y, 0) : v3(0, -1, 0), p = add(P.p, rot(P.q, at)); if (e[2] >= PART.ENGINE) fx.explode(p, 0.8); else { fx.splinters(p, 26, 1.3); fx.smoke(p, 8, 1.6, e[2] === PART.BALLOON ? 0.65 : 0.3); } au.at(e[2] === PART.BALLOON ? 'deflate' : 'crack', p, 1); } }
    else if (e[0] === 'bump') { const P = this.v[e[1]] && pose(e[1]); if (P) { fx.splinters(P.p, 8, 1); fx.sparks(P.p, 8, 0.7); au.at('crash', P.p, clamp(e[3] / 6, 0.4, 1.2)); if (e[1] === me) this.shake = Math.min(1.2, this.shake + e[3] * 0.09); } }
    else if (e[0] === 'special') { const P = this.v[e[1]] && pose(e[1]); if (P) au.at('steam', P.p, 1); }
  }
}
