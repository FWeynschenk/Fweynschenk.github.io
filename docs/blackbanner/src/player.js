// You: a general above the field, or any one man on it. Input, possession, fighting, cameras.
import * as THREE from 'three'
import { clamp, damp, dampA, lerp, wrap, smooth } from './util.js'
import { WEAPONS } from './data.js'
import { SEAT, outP, outQ, poseSoldier } from './pose.js'
import { FIELD } from './terrain.js'
import { drive, newPilot, seat, unseat } from './pilot.js'
const V = THREE.Vector3
export function createPlayer(S, gfx, T, hooks, opt) {
  const cam = gfx.cam, P = { ...newPilot(), side: 0, mode: 'cmd', man: null, last: null, tp: false, yaw: 0, pitch: 0, K: {}, atk: false, blk: false, edge: 0, mx: 0, my: 0, dir: 3, trauma: 0, kills: 0, focus: { x: 0, z: -60, d: 46, yaw: 0 }, swoop: null, dead: 0, pos: new V(), hotT: 0, aimSpread: .02 }
  const K = P.K, pos = new V(), dir = new V(), look = new V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M4 = new THREE.Matrix4(), UP = new V(0, 1, 0)
  P.fwd = () => dir.set(Math.sin(P.yaw) * Math.cos(P.pitch), -Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch))
  P.swoopFrom = (t = 1.15) => { P.swoop = { t: 0, T: t, p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov } }
  P.take = m => { if (!m || m.state !== 0 || m.side !== P.side || m.player && m !== P.man) return false; P.release(); P.man = P.last = m; seat(S, m); P.yaw = m.yaw; P.pitch = 0; P.mode = 'man'; P.dead = 0; P.swoopFrom(P.instant ? .01 : 1.2); hooks.took(m); return true }
  P.release = () => { if (P.man) { unseat(P.man); hooks.left?.() } P.man = null; gfx.focus = 0 }
  P.command = () => { const m = P.man || P.last; P.focus.x = m && P.mode === 'man' ? (m.cx ?? m.x) : P.focus.x; P.focus.z = m && P.mode === 'man' ? (m.cz ?? m.z) : P.focus.z; if (P.mode === 'man') { P.focus.yaw = P.yaw; P.focus.d = 34 } P.release(); P.mode = 'cmd'; P.dead = 0; P.swoopFrom(); hooks.commanding() }
  /** Nearest living own soldier to a point, optionally from the same unit. */
  P.nearest = (x, z, u, r = 1e9) => { let b = null, bd = r * r; for (const m of S.men) if (m.side === P.side && m.state === 0 && !m.flee && !m.player) { const d = (m.x - x) ** 2 + (m.z - z) ** 2 + (u && m.u !== u ? 900 : 0); if (d < bd) { bd = d; b = m } } return b }
  // ---- input
  P.move = (dx, dy) => { const k = opt.sens * .0021 * (cam.fov / 70); P.yaw = wrap(P.yaw - dx * k); P.pitch = clamp(P.pitch + dy * k * (opt.invert ? -1 : 1), -1.25, 1.2); P.mx = P.mx * .8 + dx; P.my = P.my * .8 + dy; const l = Math.hypot(P.mx, P.my); if (l > 7) { P.dir = Math.abs(P.mx) > Math.abs(P.my) ? (P.mx < 0 ? 0 : 1) : P.my < 0 ? 2 : 3; P.dirT = S.t; P.dirAt = performance.now() } }
  P.press = b => { if (b === 0) { P.atk = true; P.edge = .28; P.presses = (P.presses || 0) + 1 } else if (b === 2) P.blk = true }
  P.lift = b => { if (b === 0) P.atk = false; else if (b === 2) P.blk = false }
  P.clear = () => { for (const k in K) K[k] = false; P.atk = P.blk = false }
  P.nearHorse = () => { const m = P.man; return m && !m.mounted && S.loose.some(h => !h.dead && Math.hypot(h.x - m.x, h.z - m.z) < 3.2) }
  S.playerStep = (m, dt) => drive(S, P, m, dt, hooks.say)
  // ---- cameras
  const eyeOf = m => { const o = m.root || m, by = m.mounted ? SEAT[1] + (m.h.bob || 0) : 0, zz = m.mounted ? SEAT[2] : 0; if (m.state === 3 && m.headP) return look.set(...m.headP); poseSoldier(m); const hx = outP[12], hy = outP[13], hz = outP[14]; const up = [2 * (outQ[16] * outQ[17] - outQ[19] * outQ[18]), 1, 0]; void up; const lx = hx * .55, ly = lerp(m.state === 1 ? hy : 1.48, hy, .55) + .125, lz = lerp(m.state === 1 ? hz : .05, hz, .55) + .03, y = o.yaw, c = Math.cos(y), s = Math.sin(y); return look.set(o.x + lx * c + (lz + zz) * s, o.y + by + ly, o.z - lx * s + (lz + zz) * c) }
  P.camera = (dt, real) => {
    let fov = 68; P.trauma = damp(P.trauma, 0, 5, dt); const m = P.man
    if (P.mode === 'man' && m) {
      P.fwd(); eyeOf(m); const zoom = m.aimT > .5 && m.state === 0; fov = zoom ? (P.tp ? 46 : 42) : 74 + (m.mounted ? clamp(m.h.speed - 6, 0, 7) * 1.1 : clamp(m.speed - 4, 0, 2) * 2); if (m.state === 1) { P.fwd() }
      if (P.tp || m.state === 3) { const back = (m.mounted ? 4.6 : 3.3) * (zoom ? .62 : 1), rx = -Math.cos(P.yaw), rz = Math.sin(P.yaw), so = zoom ? .42 : .5; if (m.state !== 3) look.set((m.x + look.x) / 2, m.y + (m.mounted ? 2.45 : 1.62), (m.z + look.z) / 2); pos.copy(look).addScaledVector(dir, -back); pos.x += rx * so; pos.z += rz * so; pos.y += .30; pos.y = Math.max(pos.y, T.height(pos.x, pos.z) + .35) } else { pos.copy(look); if (m.mounted && P.pitch > .4) pos.addScaledVector(dir, 0) } look.copy(pos).add(dir) }
    else { const f = P.focus, sp = (18 + f.d * 1.25) * real, w = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), d = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0); f.vx = damp(f.vx || 0, (Math.sin(f.yaw) * w - Math.cos(f.yaw) * d), 8, real); f.vz = damp(f.vz || 0, (Math.cos(f.yaw) * w + Math.sin(f.yaw) * d), 8, real); f.x = clamp(f.x + f.vx * sp, -FIELD[0], FIELD[0]); f.z = clamp(f.z + f.vz * sp, -FIELD[1] - 10, FIELD[1] + 10); f.vr = damp(f.vr || 0, (K.KeyQ ? 1 : 0) - (K.KeyE ? 1 : 0), 8, real); f.yaw += f.vr * 1.7 * real; f.d0 = f.d0 ? damp(f.d0, f.d, 9, real) : f.d; const D = f.d0, pt = lerp(.30, .92, smooth(8, 120, D)) + (f.tilt || 0), gy = f.gy = damp(f.gy ?? T.height(f.x, f.z), Math.max(T.height(f.x, f.z), T.water ?? -99), 5, real); pos.set(f.x - Math.sin(f.yaw) * Math.cos(pt) * D, gy + 1.4 + Math.sin(pt) * D, f.z - Math.cos(f.yaw) * Math.cos(pt) * D); pos.y = Math.max(pos.y, T.height(pos.x, pos.z) + 1.7); look.set(f.x, gy + 1.4, f.z); fov = 52 }
    M4.lookAt(pos, look, UP); q2.setFromRotationMatrix(M4)
    if (P.trauma > .005) { const k = P.trauma * P.trauma, t = performance.now() * .031; q1.setFromEuler(new THREE.Euler(Math.sin(t * 1.3) * k * .12, Math.sin(t * 1.7 + 1) * k * .12, Math.sin(t * 1.1 + 2) * k * .16)); q2.multiply(q1) }
    if (P.swoop) { const s = P.swoop; s.t += real; const u = clamp(s.t / s.T), e = u * u * u * (u * (u * 6 - 15) + 10); cam.position.lerpVectors(s.p, pos, e); cam.position.y += Math.sin(Math.PI * u) * Math.min(5, s.p.distanceTo(pos) * .06); cam.quaternion.slerpQuaternions(s.q, q2, e); cam.fov = lerp(s.f, fov, e); if (u >= 1) P.swoop = null } else { cam.position.copy(pos); cam.quaternion.copy(q2); cam.fov = damp(cam.fov, fov, 10, real) } cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    P.fp = P.mode === 'man' && m && !P.tp && m.state !== 3 && !(P.swoop && P.swoop.t < P.swoop.T * .82) ? m : null; void dampA; void WEAPONS }
  return P
}
