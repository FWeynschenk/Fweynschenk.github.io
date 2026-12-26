// Rigid bodies: ragdolls for men and horses, dropped weapons and shields. Results are written back as bone rows.
import { qmul, qrot, qaxis, clamp } from './util.js'
import { NB, ROW, poseSoldier, poseHorse, outP as P, outQ as Q, joints, hjoints, writeRow, writeHorse, SEAT } from './pose.js'
import { WEAPONS } from './data.js'
import { SIZE, RES } from './terrain.js'
// part: [bones that ride on it, first bone, joint a, joint b, radius, mass, parent part, hinge]
const MAN = [
  [[0, 19, 20], 0, 0, 1, .15, 14, -1], [[1, 2, 3, 5, 9], 2, 2, 3, .16, 22, 0], [[4], 4, 4, 4, .115, 5, 1],
  [[6], 6, 6, 7, .06, 2.4, 1], [[7, 8], 7, 7, 8, .05, 2, 3], [[10], 10, 10, 11, .06, 2.4, 1], [[11, 12], 11, 11, 12, .05, 2, 5],
  [[13], 13, 13, 14, .085, 8, 0], [[14, 15], 14, 14, 15, .065, 5, 7, 1], [[16], 16, 16, 17, .085, 8, 0], [[17, 18], 17, 17, 18, .065, 5, 9, 1]]
const HORSE = [
  [[0, 1], 0, 0, 1, .30, 300, -1], [[2, 3], 2, 2, 4, .15, 50, 0], [[4], 4, 4, 4, .13, 22, 1], [[19, 20, 21], 20, 20, 21, .04, 4, 0],
  [[5], 5, 5, 6, .09, 14, 0], [[6, 7], 6, 6, 7, .055, 7, 4, -1], [[8], 8, 8, 9, .09, 14, 0], [[9, 10], 9, 9, 10, .055, 7, 6, -1],
  [[11, 12], 11, 11, 13, .11, 20, 0], [[13, 14], 13, 13, 14, .05, 7, 8, 1], [[15, 16], 15, 15, 17, .11, 20, 0], [[17, 18], 17, 17, 18, .05, 7, 10, 1]]
const wq = new Float32Array(8), v3 = new Float32Array(3)
export function createPhys(RAPIER, T, army, rowOf) {
  const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), X = { w, dolls: [], max: 22 }; w.timestep = 1 / 60
  const n = RES, H = new Float32Array((n + 1) * (n + 1)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) H[i * (n + 1) + j] = T.H[j * T.N + i]   // column major: x columns, z rows
  w.createCollider(RAPIER.ColliderDesc.heightfield(n, n, H, { x: SIZE, y: 1, z: SIZE }).setFriction(1.1).setCollisionGroups(0x0001ffff))
  const free = d => { for (const b of d.bodies) w.removeRigidBody(b); if (d.extra) for (const e of d.extra) w.removeRigidBody(e.b); d.bodies = []; d.extra = [] }
  const doll = (spec, J, m, root, vel, imp, hitBone, nb) => { // P/Q hold the model pose; root = {x,y,z,yaw}
    const c = Math.cos(root.yaw), s = Math.sin(root.yaw), yq = [0, Math.sin(root.yaw / 2), 0, Math.cos(root.yaw / 2)], d = { m, root, spec, J, nb, t: 0, bodies: [], follow: [], extra: [], still: 0 }
    const W = (x, y, z) => [root.x + x * c + z * s, root.y + y, root.z - x * s + z * c]
    spec.forEach(([bones, k0, a, b, r, mass, par, hinge], i) => {
      const pa = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], pb = a === b ? [pa[0], pa[1] + .10, pa[2] + .02] : [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]]; if (nb === 22 && i === 2) { qrot(v3, 0, Q, 16, 0, -.18, .34); pb[0] = pa[0] + v3[0]; pb[1] = pa[1] + v3[1]; pb[2] = pa[2] + v3[2] }
      const mid = pa.map((v, q) => (v + pb[q]) / 2), L = Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]), o = W(...mid); qmul(wq, 0, yq, 0, Q, k0 * 4)
      const bd = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...o).setRotation({ x: wq[0], y: wq[1], z: wq[2], w: wq[3] }).setLinvel(vel[0], vel[1], vel[2]).setAngularDamping(nb === 22 ? 1.6 : 2.6).setLinearDamping(.12).setCcdEnabled(i < 2))
      // capsule axis from a to b expressed in the body frame
      const iq = [-Q[k0 * 4], -Q[k0 * 4 + 1], -Q[k0 * 4 + 2], Q[k0 * 4 + 3]]; qrot(v3, 0, iq, 0, (pb[0] - pa[0]) / (L || 1), (pb[1] - pa[1]) / (L || 1), (pb[2] - pa[2]) / (L || 1)); const ax = v3[0], ay = v3[1], az = v3[2]; let qx = az, qz = -ax, qw = 1 + ay; const ql = Math.hypot(qx, qz, qw) || 1; if (ay < -.9999) { qx = 1; qz = 0; qw = 0 } else { qx /= ql; qz /= ql; qw /= ql }
      w.createCollider(RAPIER.ColliderDesc.capsule(Math.max(.01, L / 2 - r * .3), r).setRotation({ x: qx, y: 0, z: qz, w: qw }).setMass(mass).setFriction(.9).setRestitution(.05).setCollisionGroups(0x00020001), bd); d.bodies.push(bd)
      const rel = (px, py, pz) => { qrot(v3, 0, iq, 0, px - mid[0], py - mid[1], pz - mid[2]); return { x: v3[0], y: v3[1], z: v3[2] } }
      for (const k of bones) { const p = rel(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]), q = new Float32Array(4); qmul(q, 0, iq, 0, Q, k * 4); d.follow.push([k, i, p, q]) }
      if (par >= 0) { const pb_ = spec[par], pk = pb_[1], pm = d.mids[par], piq = [-Q[pk * 4], -Q[pk * 4 + 1], -Q[pk * 4 + 2], Q[pk * 4 + 3]]; qrot(v3, 0, piq, 0, pa[0] - pm[0], pa[1] - pm[1], pa[2] - pm[2]); const a1 = { x: v3[0], y: v3[1], z: v3[2] }, a2 = rel(...pa); let jd; if (hinge) { jd = RAPIER.JointData.revolute(a1, a2, { x: 1, y: 0, z: 0 }); jd.limitsEnabled = true; jd.limits = hinge > 0 ? [-.05, 2.3] : [-.1, 2.2] } else jd = RAPIER.JointData.spherical(a1, a2); w.createImpulseJoint(jd, d.bodies[par], bd, true) }
      (d.mids ||= []).push(mid) })
    if (imp) { const b = d.bodies[hitBone] || d.bodies[1], M = b.mass(); b.applyImpulse({ x: imp[0] * M, y: imp[1] * M, z: imp[2] * M }, true); d.bodies[0].applyImpulse({ x: imp[0] * 6, y: imp[1] * 6, z: imp[2] * 6 }, true) }
    X.dolls.push(d); return d }
  const loose = (d, k, half, r, box) => { const { root } = d, c = Math.cos(root.yaw), s = Math.sin(root.yaw), yq = [0, Math.sin(root.yaw / 2), 0, Math.cos(root.yaw / 2)]; qmul(wq, 0, yq, 0, Q, k * 4); qrot(v3, 0, Q, k * 4, 0, half[3] || 0, 0); const x = P[k * 3] + v3[0], y = P[k * 3 + 1] + v3[1], z = P[k * 3 + 2] + v3[2]; const v = d.bodies[1].linvel(), b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(root.x + x * c + z * s, root.y + y, root.z - x * s + z * c).setRotation({ x: wq[0], y: wq[1], z: wq[2], w: wq[3] }).setLinvel(v.x * .8, v.y + .6, v.z * .8).setAngvel({ x: Math.random() * 3 - 1.5, y: Math.random() * 2 - 1, z: Math.random() * 3 - 1.5 }).setAngularDamping(1).setCcdEnabled(true)); w.createCollider((box ? RAPIER.ColliderDesc.cuboid(half[0], half[1], half[2]) : RAPIER.ColliderDesc.capsule(half[1], r)).setMass(box ? 4 : 2).setFriction(.8).setCollisionGroups(0x00040001), b); d.extra.push({ k, b, o: half[3] || 0 }) }
  const world2 = m => ({ x: m.x + (m.mounted ? Math.sin(m.yaw) * SEAT[2] : 0), y: m.y + (m.mounted ? SEAT[1] + (m.h?.bob || 0) : 0), z: m.z + (m.mounted ? Math.cos(m.yaw) * SEAT[2] : 0), yaw: m.yaw })
  X.active = () => X.dolls.length
  /** A man dies: ragdoll if there is room, else the canned fall. e is the sim's 'die' event. */
  X.man = (m, e, near) => { const seat = e.mounted; m.mounted = seat ? 1 : 0; if (!near && X.dolls.length > 7 || X.dolls.length >= X.max) { m.mounted = 0; m.fullK = 'death'; m.fullT = 0; return false } poseSoldier(m); const root = world2(m); m.mounted = 0; m.root = root; m.doll = true; const part = e.part === 0 ? 2 : e.part === 3 ? (Math.random() < .5 ? 7 : 9) : 1, d = doll(MAN, joints(), m, root, [e.vx, .2, e.vz], [e.ix, e.iy, e.iz], part, NB); d.row = rowOf(m); const W = WEAPONS[m.w], L = (W.reach || .5); loose(d, 21, [0, Math.max(.12, L * .5), 0, L * .35], .02); if (m.hasShield) loose(d, 22, [.27, .42, .03, 0], 0, 1); else d.follow.push([22, 4, { x: 0, y: 0, z: 0 }, new Float32Array([0, 0, 0, 1])]); X.write(d); return true }
  X.horse = (h, e) => { const root = { x: h.x, y: h.y, z: h.z, yaw: h.yaw }; h.root = root; poseHorse(h); if (X.dolls.length >= X.max + 5) { h.roll = 1.45; h.down = true; return false } h.doll = true; const s = Math.sin(h.yaw), c = Math.cos(h.yaw), side = Math.random() < .5 ? 1 : -1; const d = doll(HORSE, hjoints(), h, root, [h.vx, .6, h.vz], [c * side * 1.6 + (e.dx || 0), .5, -s * side * 1.6 + (e.dz || 0)], 0, 22); d.bodies[0].setAngvel({ x: s * side * -2.4 + c * h.speed * .22, y: 0, z: c * side * -2.4 - s * h.speed * .22 }, true); d.row = rowOf(h); X.write(d); return true }
  X.write = d => { const { root } = d, c = Math.cos(root.yaw), s = Math.sin(root.yaw), iy = [0, -Math.sin(root.yaw / 2), 0, Math.cos(root.yaw / 2)], t = d.bodies.map(b => [b.translation(), b.rotation()]), put = (k, p, r, off, q) => { wq[0] = r.x; wq[1] = r.y; wq[2] = r.z; wq[3] = r.w; qmul(wq, 4, iy, 0, wq, 0); qrot(v3, 0, wq, 4, off.x, off.y, off.z); const dx = p.x - root.x, dz = p.z - root.z; P[k * 3] = dx * c - dz * s + v3[0]; P[k * 3 + 1] = p.y - root.y + v3[1]; P[k * 3 + 2] = dx * s + dz * c + v3[2]; if (q) qmul(Q, k * 4, wq, 4, q, 0); else { Q[k * 4] = wq[4]; Q[k * 4 + 1] = wq[5]; Q[k * 4 + 2] = wq[6]; Q[k * 4 + 3] = wq[7] } }
    for (const [k, i, p, q] of d.follow) put(k, t[i][0], t[i][1], p, q); for (const e of d.extra) put(e.k, e.b.translation(), e.b.rotation(), { x: 0, y: -e.o, z: 0 }); if (d.nb === 22) writeHorse(army.bones, d.row * ROW); else writeRow(army.bones, d.row * ROW); if (d.nb !== 22) { d.m.headP = [root.x + P[12] * c + P[14] * s, root.y + P[13], root.z - P[12] * s + P[14] * c]; d.m.headQ = Float32Array.from(Q.subarray(16, 20)) } const p0 = t[0][0]; d.m.cx = p0.x; d.m.cz = p0.z; d.m.cy = p0.y }
  X.step = dt => { if (!X.dolls.length) return; w.step(); for (let i = X.dolls.length - 1; i >= 0; i--) { const d = X.dolls[i]; d.t += dt; X.write(d); const v = d.bodies[0].linvel(), sp = Math.hypot(v.x, v.y, v.z); d.still = sp < .12 ? d.still + dt : 0; const p = d.bodies[0].translation(); if (d.still > .8 && d.t > 1.4 || d.t > 7 || p.y < -60) { free(d); X.dolls.splice(i, 1); d.m.frozen = true } } }
  X.poke = (x, z, r, vx, vz) => { for (const d of X.dolls) for (const b of d.bodies) { const p = b.translation(); if (Math.hypot(p.x - x, p.z - z) < r) b.applyImpulse({ x: vx * b.mass(), y: .3 * b.mass(), z: vz * b.mass() }, true) } }
  X.dispose = () => w.free(); void clamp; void qaxis; return X
}
