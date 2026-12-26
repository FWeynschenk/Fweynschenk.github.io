// Turns a soldier's or horse's state into bone matrices: mocap legs, IK arms on authored weapon paths, procedural gaits.
import { qmul, qrot, qaxis, qnlerp, qfromto, qframe, clamp, smooth, lerp, TAU } from './util.js'
export const NB = 23, ROW = NB * 12
export const B = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, clavL: 5, uarmL: 6, farmL: 7, handL: 8, clavR: 9, uarmR: 10, farmR: 11, handR: 12, thighL: 13, calfL: 14, footL: 15, thighR: 16, calfR: 17, footR: 18, skirtF: 19, skirtB: 20, weapon: 21, shield: 22 }
let J, PAR, HJ, HPAR, CL, GRIP = {}
export let hipHeight = .888
export function initPose(kit, anim, buf) {
  J = kit.joints; PAR = kit.parent; HJ = kit.hjoints; HPAR = kit.hparent; CL = {}
  for (const k in anim.clips) { const c = anim.clips[k], n = c.n, i16 = new Int16Array(buf, c.o, n * 76 + n * 3), q = new Float32Array(n * 76), p = new Float32Array(n * 3); for (let i = 0; i < n * 76; i++) q[i] = i16[i] / 32767; for (let i = 0; i < n * 3; i++) p[i] = i16[n * 76 + i] / 8000; CL[k] = { n, len: c.len, loop: c.loop, q, p } }
  for (const s of 'LR') { const [x, y, z] = kit.grip[s], q = new Float32Array(4); qframe(q, 0, ...x, ...y, ...z); GRIP[s] = Float32Array.of(-q[0], -q[1], -q[2], q[3]) }
  hipHeight = J[0][1]
}
export const clip = k => CL[k]
// ---- authored weapon keys: right hand position (chest space, metres), shaft direction, edge direction, torso twist
const K = (p, d, e, tw = 0, pitch = 0) => ({ p, q: frameQ(d, e), tw, pitch })
function frameQ(d, e) { let l = Math.hypot(...d); d = d.map(v => v / l); const s = d[0] * e[0] + d[1] * e[1] + d[2] * e[2]; let x = e.map((v, i) => v - s * d[i]); l = Math.hypot(...x) || 1; x = x.map(v => v / l); const z = [x[1] * d[2] - x[2] * d[1], x[2] * d[0] - x[0] * d[2], x[0] * d[1] - x[1] * d[0]], q = new Float32Array(4); qframe(q, 0, ...x, ...d, ...z); return q }
const SW = {
  sword: {
    guard: K([-.23, .02, .30], [.12, .86, .50], [.1, -.5, .85], -.12), carry: K([-.27, -.20, .16], [.02, .45, .9], [0, -.9, .45]),
    atk: [
      [K([.16, .26, .22], [.66, .60, -.45], [-.6, .1, -.6], .55), K([-.04, .20, .54], [.12, .08, 1], [-1, 0, .1], 0), K([-.46, .02, .20], [-.90, -.10, .38], [-.4, -.1, -.9], -.55)],
      [K([-.44, .28, -.04], [-.52, .56, -.64], [.7, .2, -.5], -.65), K([-.10, .20, .54], [-.10, .08, 1], [1, 0, .1], 0), K([.26, .02, .28], [.88, -.12, .42], [.4, -.1, -.9], .55)],
      [K([-.22, .56, .02], [.06, .42, -.90], [0, .9, .42], -.25, -.1), K([-.13, .42, .48], [.02, .62, .80], [0, -.8, .6], .05, .1), K([-.08, -.08, .48], [.10, -.50, .86], [0, -.86, -.5], .25, .28)],
      [K([-.33, .14, -.14], [.08, .04, 1], [0, -1, 0], -.5), K([-.18, .18, .32], [.04, .02, 1], [0, -1, 0], .1), K([-.05, .20, .68], [.03, .00, 1], [0, -1, 0], .45, .08)]],
    block: [K([.12, .12, .36], [.18, 1, .12], [.9, 0, .4], .25), K([-.34, .10, .32], [-.10, 1, .14], [-.9, 0, .4], -.25), K([-.20, .44, .32], [.98, .16, .12], [0, 1, .3], 0, -.08), K([-.24, -.02, .38], [.62, .66, .42], [.3, -.5, .8], 0)]
  },
  pole: {
    guard: K([-.23, -.10, .02], [.22, .34, .92], [.3, -.9, .2], -.30), carry: K([-.27, -.12, .16], [-.02, 1, .03], [1, 0, 0]), brace: K([-.24, -.22, -.02], [.16, .36, .92], [.3, -.9, .2], -.35),
    atk: [
      [K([-.16, .06, .10], [.80, .30, .50], [-.5, 0, .8], .60), K([-.18, .06, .14], [.08, .10, 1], [-1, 0, 0], .05), K([-.30, .02, .06], [-.80, -.06, .58], [-.6, 0, -.8], -.55)],
      [K([-.32, .10, -.08], [-.72, .34, .58], [.6, 0, .8], -.75), K([-.20, .06, .14], [-.05, .10, 1], [1, 0, 0], -.05), K([-.12, .02, .12], [.80, -.04, .60], [.6, 0, -.8], .60)],
      [K([-.20, .20, .02], [-.10, .97, -.12], [0, .1, 1], -.35, -.12), K([-.18, .16, .14], [0, .62, .78], [0, -.78, .62], -.10, .08), K([-.17, -.10, .14], [.04, -.16, .98], [0, -1, -.16], .05, .26)],
      [K([-.27, .06, -.32], [.14, .05, 1], [0, -1, 0], -.75), K([-.22, .10, -.02], [.09, .03, 1], [0, -1, 0], -.25), K([-.14, .16, .34], [.03, .01, 1], [0, -1, 0], .30, .08)]],
    block: [K([.04, -.06, .30], [.10, 1, .10], [0, 0, 1], .2), K([-.36, -.04, .26], [-.06, 1, .10], [0, 0, 1], -.2), K([-.30, .34, .30], [1, .10, .06], [0, 0, 1], 0, -.05), K([-.30, -.12, .30], [.72, .62, .25], [0, 0, 1], 0)]
  },
  xbow: { guard: K([-.16, -.04, .18], [.42, -.10, .90], [1, 0, -.4], -.2), carry: K([-.16, -.08, .20], [.62, .42, .66], [.8, 0, -.7], -.1), aim: K([-.105, .285, .20], [.015, 0, 1], [1, 0, 0], -.35), load: K([-.05, -.44, .34], [.05, -.96, .25], [1, .05, 0], 0, .55), nock: K([-.10, .02, .24], [.20, .30, .93], [1, 0, -.2], -.1, .15) },
  bow: { guard: K([-.20, .02, .20], [.1, .3, .9], [0, 1, 0], -.2), carry: K([-.25, -.2, .12], [0, .2, 1], [0, 1, 0]), aim: K([-.10, .31, .10], [0, 0, 1], [0, 1, 0], -.85), draw0: K([.02, .27, .52], [0, 0, 1], [0, 1, 0], -.6) }
}
// left hand: shield centre / bow grip, facing direction (local +Z), up
const SH = { guard: K2([.25, .02, .32], [.30, 0, 1]), up: K2([.10, .16, .44], [.10, .05, 1]), attack: K2([.34, .0, .20], [.6, 0, .8]), carry: K2([.36, -.16, .06], [.95, 0, .3]), aim: K2([.07, .28, .62], [-.02, 0, 1]), bow: K2([.26, -.12, .24], [-.5, .1, .8]), high: K2([.12, .42, .34], [.08, .55, .84]), left: K2([.27, .13, .34], [.62, 0, .8]), right: K2([-.06, .13, .46], [-.35, 0, .95]) }
function K2(p, f, u = [0, 1, 0]) { const l = Math.hypot(...f); f = f.map(v => v / l); let x = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]]; const m = Math.hypot(...x); x = x.map(v => v / m); const y = [f[1] * x[2] - f[2] * x[1], f[2] * x[0] - f[0] * x[2], f[0] * x[1] - f[1] * x[0]], q = new Float32Array(4); qframe(q, 0, ...x, ...y, ...f); return { p, q } }
export const GRIP2 = { pole: .56, xbow: .37 }
// ---- scratch
const Q = new Float32Array(NB * 4), P = new Float32Array(NB * 3), T = new Float32Array(32), V = new Float32Array(32), G = { p: [0, 0, 0], q: new Float32Array(4), tw: 0, pitch: 0 }, SG = { p: [0, 0, 0], q: new Float32Array(4) }
export const outP = P, outQ = Q
const mixKey = (o, a, b, t) => { for (let i = 0; i < 3; i++) o.p[i] = lerp(a.p[i], b.p[i], t); qnlerp(o.q, 0, a.q, 0, b.q, 0, t); if ('tw' in a || 'tw' in o) { o.tw = lerp(a.tw || 0, b.tw || 0, t); o.pitch = lerp(a.pitch || 0, b.pitch || 0, t) } return o }
const TMPK = { p: [0, 0, 0], q: new Float32Array(4), tw: 0, pitch: 0 }
/** How far a rider leans out of the saddle into a blow, 0 to 1. */
const strike = s => !s.mounted ? 0 : s.actK === 1 ? smooth(0, 1, s.actT) * .7 : s.actK === 2 ? .7 + .3 * smooth(0, .4, s.actT) : s.actK === 3 ? 1 - smooth(0, 1, s.actT) : 0
/** Weapon grip for an action phase. a = {k:'idle'|'wind'|'swing'|'rec'|'block'|'aim'|'load', dir, t:0..1}; writes G. */
function weaponKey(cls, s) {
  const S = SW[cls], c = s.carry
  if (cls === 'xbow' || cls === 'bow') {
    const base = mixKey(G, S.guard, S.carry, c), a = s.aimT
    if (a > 0) mixKey(G, base, S.aim, smooth(0, 1, a))
    if (cls === 'xbow' && s.loadT > 0) { const l = s.loadT; const w = smooth(0, .12, l) * (1 - smooth(.62, .74, l)); if (w > 0) { mixKey(G, G, S.load, w); G.p[1] += .10 * w * Math.sin(l * 26) * smooth(.12, .2, l) } const w2 = smooth(.64, .74, l) * (1 - smooth(.92, 1, l)); if (w2 > 0) mixKey(G, G, S.nock, w2) }
    if (cls === 'bow' && a > 0) { const d = s.drawT; mixKey(TMPK, S.draw0, S.aim, smooth(0, 1, d)); mixKey(G, base, TMPK, smooth(0, 1, a)) }
    return G
  }
  if (s.actK === 0) return mixKey(G, S.guard, s.brace && S.brace ? S.brace : S.carry, s.brace ? 1 : c)
  if (s.actK === 4) { mixKey(TMPK, S.guard, S.carry, c); return mixKey(G, TMPK, S.block[s.dir], smooth(0, 1, s.actT)) }
  const A = S.atk[s.dir], t = s.actT
  if (s.actK === 1) { mixKey(TMPK, S.guard, S.carry, c); return mixKey(G, TMPK, A[0], smooth(0, 1, t)) }
  if (s.actK === 2) { const u = t * t * (1.7 - .7 * t); return u < .5 ? mixKey(G, A[0], A[1], u * 2) : mixKey(G, A[1], A[2], u * 2 - 1) }
  return mixKey(G, A[2], S.guard, smooth(.12, 1, t))   // 3 recover
}
const swingArc = s => s.actK === 2
function sampleClip(c, t, o, w) { // blends clip rotation into Q[0..18] with weight w (w=1 overwrites)
  let f = t / c.len * (c.n - 1); if (c.loop) { f %= c.n - 1; if (f < 0) f += c.n - 1 } else f = clamp(f, 0, c.n - 1.001); const i = f | 0, u = f - i, a = i * 76, b = Math.min(i + 1, c.n - 1) * 76
  for (let k = 0; k < 19; k++) { if (w >= 1) qnlerp(Q, k * 4, c.q, a + k * 4, c.q, b + k * 4, u); else { qnlerp(T, 0, c.q, a + k * 4, c.q, b + k * 4, u); qnlerp(Q, k * 4, Q, k * 4, T, 0, w) } }
  const pa = i * 3, pb = Math.min(i + 1, c.n - 1) * 3; for (let k = 0; k < 3; k++) { const v = lerp(c.p[pa + k], c.p[pb + k], u); o[k] = w >= 1 ? v : lerp(o[k], v, w) } }
const hip = [0, 0, 0]
const rotAll = (q, a, b) => { for (let k = a; k <= b; k++) qmul(Q, k * 4, q, 0, Q, k * 4) }
const fk = k => { const p = PAR[k], a = J[k], b = J[p]; qrot(V, 0, Q, p * 4, a[0] - b[0], a[1] - b[1], a[2] - b[2]); P[k * 3] = P[p * 3] + V[0]; P[k * 3 + 1] = P[p * 3 + 1] + V[1]; P[k * 3 + 2] = P[p * 3 + 2] + V[2] }
function armIK(side, tx, ty, tz, hq, hqi) { // hand grips a shaft frame hq at (tx,ty,tz)
  const u = side ? 10 : 6, f = u + 1, h = u + 2, wj = side ? 21 : 22, g = side ? GRIP.R : GRIP.L, s = side ? -1 : 1, sx = P[u * 3], sy = P[u * 3 + 1], sz = P[u * 3 + 2]
  // free twist about the shaft: point the hand away from the shoulder
  qrot(V, 0, hq, hqi, 0, 1, 0); const dx = V[0], dy = V[1], dz = V[2]; let rx = tx - sx + s * -.12, ry = ty - sy + .22, rz = tz - sz; const k = rx * dx + ry * dy + rz * dz; rx -= dx * k; ry -= dy * k; rz -= dz * k; let l = Math.hypot(rx, ry, rz) || 1; rx /= l; ry /= l; rz /= l
  qframe(T, 8, dy * rz - dz * ry, dz * rx - dx * rz, dx * ry - dy * rx, dx, dy, dz, rx, ry, rz); qmul(Q, h * 4, T, 8, g, 0)
  const hj = J[h], w = J[wj]; qrot(V, 0, Q, h * 4, w[0] - hj[0], w[1] - hj[1], w[2] - hj[2]); let wx = tx - V[0], wy = ty - V[1], wz = tz - V[2]
  const a = J[u], b = J[f], L1 = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L2 = Math.hypot(hj[0] - b[0], hj[1] - b[1], hj[2] - b[2]); let ex = wx - sx, ey = wy - sy, ez = wz - sz, D = Math.hypot(ex, ey, ez) || 1e-4; const M = (L1 + L2) * .995; if (D > M) { ex *= M / D; ey *= M / D; ez *= M / D; D = M; wx = sx + ex; wy = sy + ey; wz = sz + ez }
  const ca = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca); const nx = ex / D, ny = ey / D, nz = ez / D
  let px = s * .55, py = -.75, pz = -.35; const q = px * nx + py * ny + pz * nz; px -= q * nx; py -= q * ny; pz -= q * nz; l = Math.hypot(px, py, pz) || 1; px /= l; py /= l; pz /= l
  const kx = sx + (nx * ca + px * sa) * L1, ky = sy + (ny * ca + py * sa) * L1, kz = sz + (nz * ca + pz * sa) * L1
  const c = Q, pc = 8; qrot(V, 0, c, pc, (b[0] - a[0]) / L1, (b[1] - a[1]) / L1, (b[2] - a[2]) / L1); qfromto(T, 0, V[0], V[1], V[2], (kx - sx) / L1, (ky - sy) / L1, (kz - sz) / L1); qmul(Q, u * 4, T, 0, c, pc)
  P[f * 3] = kx; P[f * 3 + 1] = ky; P[f * 3 + 2] = kz; qrot(V, 0, Q, u * 4, (hj[0] - b[0]) / L2, (hj[1] - b[1]) / L2, (hj[2] - b[2]) / L2); qfromto(T, 0, V[0], V[1], V[2], (wx - kx) / L2, (wy - ky) / L2, (wz - kz) / L2); qmul(Q, f * 4, T, 0, Q, u * 4); qnlerp(Q, f * 4, Q, f * 4, Q, h * 4, .35)
  // re-aim the forearm after sharing twist with the hand
  qrot(V, 0, Q, f * 4, (hj[0] - b[0]) / L2, (hj[1] - b[1]) / L2, (hj[2] - b[2]) / L2); qfromto(T, 0, V[0], V[1], V[2], (wx - kx) / L2, (wy - ky) / L2, (wz - kz) / L2); qmul(T, 4, T, 0, Q, f * 4); Q.set(T.subarray(4, 8), f * 4)
  P[h * 3] = wx; P[h * 3 + 1] = wy; P[h * 3 + 2] = wz
}
/** Compute the pose of soldier s (model space, facing +Z). Results in outP/outQ. */
export function poseSoldier(s) {
  const mounted = s.mounted, spd = s.speed
  if (s.fullK) { sampleClip(CL[s.fullK], s.fullT, hip, 1) }
  else if (mounted) { sampleClip(CL.idle, s.phase * .5, hip, 1); hip[0] = hip[1] = hip[2] = 0 }
  else {
    const cy = s.phase   // stride cycles
    sampleClip(CL[s.carry > .5 ? 'idle' : 'ready'], s.t * .8 + s.seed * 2, hip, 1)
    if (spd > .05) { const w = smooth(0, .8, spd); if (spd < 1.9) sampleClip(CL.walk, cy * CL.walk.len, hip, w); else if (spd < 4.6) { sampleClip(CL.walk, cy * CL.walk.len, hip, 1); sampleClip(CL.jog, cy * CL.jog.len, hip, smooth(1.9, 2.8, spd)) } else { sampleClip(CL.jog, cy * CL.jog.len, hip, 1); sampleClip(CL.run, cy * CL.run.len, hip, smooth(4.6, 6, spd)) } }
    if (s.crouch > .01) sampleClip(CL.crouch, cy * CL.crouch.len, hip, s.crouch)
    if (s.air > .01) sampleClip(CL.fall, s.t, hip, s.air)
  }
  // legs follow the direction of travel, trunk faces the target
  if (!mounted && !s.fullK && s.legYaw) { qaxis(T, 12, 0, 1, 0, s.legYaw); qmul(Q, 0, T, 12, Q, 0); for (let k = 13; k < 19; k++) qmul(Q, k * 4, T, 12, Q, k * 4); qaxis(T, 12, 0, 1, 0, s.legYaw * .4); qmul(Q, 4, T, 12, Q, 4) }
  P[0] = J[0][0] + hip[0]; P[1] = J[0][1] + hip[1]; P[2] = J[0][2] + hip[2]
  if (mounted) { // seat, thighs around the barrel
    const b = s.bounce || 0; P[0] = 0; P[1] = J[0][1]; P[2] = 0; const lean = s.lean || 0
    qaxis(T, 12, 1, 0, 0, lean); for (let k = 0; k < 13; k++) qmul(Q, k * 4, T, 12, Q, k * 4)
    for (const [k, sg] of [[13, 1], [16, -1]]) { qaxis(T, 12, 0, 1, 0, sg * .50); qaxis(T, 16, 1, 0, 0, -1.08 + b * .3); qmul(T, 20, T, 12, T, 16); qaxis(T, 16, 0, 0, 1, sg * .36); qmul(Q, k * 4, T, 20, T, 16); qaxis(T, 16, 1, 0, 0, .20 - b * .4); qaxis(T, 24, 0, 1, 0, sg * .28); qmul(Q, k * 4 + 4, T, 24, T, 16); qaxis(T, 16, 1, 0, 0, -.05); qmul(Q, k * 4 + 8, T, 24, T, 16) }
  }
  if (!s.fullK) {
    // steadier trunk when fighting, then twist, look pitch and flinch
    const steady = s.carry > .5 ? .15 : .6; qaxis(T, 12, 0, 1, 0, 0); for (let k = 1; k < 5; k++) qnlerp(Q, k * 4, Q, k * 4, T, 12, steady)
    const cls = s.cls, g = weaponKey(cls, s); const dip = strike(s), pit = (s.pitch || 0) + dip * .75, tw = g.tw * (mounted ? 1.25 : 1) + (s.twist || 0), fl = s.flinchX || 0, fz = s.flinchZ || 0
    qaxis(T, 12, 0, 1, 0, tw * .45); qaxis(T, 16, 1, 0, 0, (pit * .30 + g.pitch) * .5 + fz * .5); qmul(T, 20, T, 12, T, 16); qmul(Q, 4, T, 20, Q, 4)
    qaxis(T, 12, 0, 1, 0, tw); qaxis(T, 16, 1, 0, 0, pit * .55 + g.pitch + fz); qmul(T, 20, T, 12, T, 16); qaxis(T, 16, 0, 0, 1, fl); qmul(T, 24, T, 20, T, 16); qmul(Q, 8, T, 24, Q, 8)
    qaxis(T, 12, 0, 1, 0, (s.look || 0) * .5 + tw * .3); qaxis(T, 16, 1, 0, 0, pit * .7); qmul(T, 20, T, 12, T, 16); qmul(Q, 12, T, 20, Q, 12); qaxis(T, 12, 0, 1, 0, s.look || 0); qaxis(T, 16, 1, 0, 0, pit * .85 + fz * .6); qmul(T, 20, T, 12, T, 16); qaxis(T, 28, 0, 0, 1, 0); qnlerp(Q, 16, Q, 16, T, 28, .5); qmul(Q, 16, T, 20, Q, 16)
  }
  for (let k = 1; k < 19; k++) if (s.fullK || k < 6 || k > 8 && k < 10 || k > 12) { fk(k) } else if (k === 6 || k === 10) fk(k)
  if (!s.fullK) { for (const k of [5, 9]) { Q.copyWithin(k * 4, 8, 12); fk(k); fk(k + 1) } fk(3); fk(4)
    // weapon frame: chest-anchored, aimed by facing (not by torso roll), pitched with the look
    const cx = P[6], cy = P[7], cz = P[8], dip = strike(s), pit = (s.pitch || 0) + dip * .22; qaxis(T, 16, 0, 1, 0, s.twist || 0); qaxis(T, 20, 1, 0, 0, pit); qmul(T, 12, T, 16, T, 20); const g = G; if (dip) { g.p[1] -= .10 * dip; g.p[2] += .16 * dip } if (s.fpv) { const a = s.cls === 'xbow' || s.cls === 'bow' ? s.aimT : 0; g.p[0] += .07 * a * s.fpv; g.p[1] += lerp(.22, .135, a) * s.fpv; g.p[2] += lerp(.25, .10, a) * s.fpv }
    qrot(V, 4, T, 12, g.p[0], g.p[1] - .22, g.p[2]); const wx = cx + V[4], wy = cy + V[5] + .22 + (mounted ? .03 : 0), wz = cz + V[6]; qmul(Q, 84, T, 12, g.q, 0)
    if (s.shake) { qaxis(T, 24, 0, 0, 1, s.shake); qmul(T, 28, T, 24, Q, 84); Q.set(T.subarray(28, 32), 84) }
    P[63] = wx; P[64] = wy; P[65] = wz; armIK(1, wx, wy, wz, Q, 84)
    // the solved hand may fall short: keep the weapon in it
    { const h = J[12], w = J[21]; qrot(V, 8, Q, 48, w[0] - h[0], w[1] - h[1], w[2] - h[2]); P[63] = P[36] + V[8]; P[64] = P[37] + V[9]; P[65] = P[38] + V[10] }
    if (s.cls === 'pole' && !(mounted && s.oneHand) && !(s.carry > .6)) { qrot(V, 12, Q, 84, 0, GRIP2.pole, 0); armIK(0, P[63] + V[12], P[64] + V[13], P[65] + V[14], Q, 84); Q.set(Q.subarray(84, 88), 88) }
    else if (s.cls === 'xbow') { const l = s.loadT > 0 ? smooth(0, .12, s.loadT) * (1 - smooth(.62, .74, s.loadT)) : 0, y = lerp(GRIP2.xbow, .10, l); qrot(V, 12, Q, 84, lerp(0, .10, l), y, lerp(-.005, .06, l)); qrot(V, 16, Q, 84, 1, 0, 0); qrot(V, 20, Q, 84, 0, 1, 0); const lx = P[63] + V[12], ly = P[64] + V[13], lz = P[65] + V[14]; qaxis(T, 24, 0, 1, 0, 0); qframe(T, 24, V[20], V[21], V[22], -V[16], -V[17], -V[18], V[16 + 1] * V[20 + 2] * 0 + (V[20 + 1] * -V[18] - V[20 + 2] * -V[17]), V[20 + 2] * -V[16] - V[20] * -V[18], V[20] * -V[17] - V[20 + 1] * -V[16]); armIK(0, lx, ly, lz, T, 24); P[66] = lx; P[67] = ly; P[68] = lz }
    else { // shield, bow or free hand
      let a; if (s.cls === 'bow') a = mixKey(SG, SH.bow, SH.aim, smooth(0, 1, s.aimT)); else if (s.hasShield) { const u = s.actK === 4 ? smooth(0, 1, s.actT) : 0, atk = s.actK === 1 ? s.actT * .7 : s.actK === 2 ? .7 : s.actK === 3 ? .7 * (1 - s.actT) : 0; mixKey(SG, SH.guard, SH.carry, s.carry); if (atk) mixKey(SG, SG, SH.attack, atk); if (u) mixKey(SG, SG, s.dir === 2 ? SH.high : s.dir === 0 ? SH.left : s.dir === 1 ? SH.right : SH.up, u); if (s.wall && !u) mixKey(SG, SG, SH.up, s.wall * .8); a = SG } else { mixKey(SG, SH.guard, SH.carry, s.mounted ? 0 : .75); a = SG; if (s.mounted) { SG.p[0] = .07; SG.p[1] = -.16; SG.p[2] = .30 } }
      qrot(V, 4, T, 12, a.p[0], a.p[1] - .22, a.p[2]); const lx = cx + V[4], ly = cy + V[5] + .22, lz = cz + V[6]; qmul(Q, 88, T, 12, a.q, 0); P[66] = lx; P[67] = ly; P[68] = lz; armIK(0, lx, ly, lz, Q, 88)
      const h = J[8], w = J[22]; qrot(V, 8, Q, 32, w[0] - h[0], w[1] - h[1], w[2] - h[2]); P[66] = P[24] + V[8]; P[67] = P[25] + V[9]; P[68] = P[26] + V[10] }
  } else { for (const [k, h, j] of [[21, 12, 21], [22, 8, 22]]) { const a = J[h], w = J[j]; qrot(V, 8, Q, h * 4, w[0] - a[0], w[1] - a[1], w[2] - a[2]); P[k * 3] = P[h * 3] + V[8]; P[k * 3 + 1] = P[h * 3 + 1] + V[9]; P[k * 3 + 2] = P[h * 3 + 2] + V[10]; const g = h === 12 ? GRIP.R : GRIP.L; T[0] = -g[0]; T[1] = -g[1]; T[2] = -g[2]; T[3] = g[3]; qmul(Q, k * 4, Q, h * 4, T, 0); if (k === 22) { qaxis(T, 4, 0, 1, 0, 1.2); qmul(T, 8, Q, 88, T, 4); Q.set(T.subarray(8, 12), 88) } } }
  // skirt panels: pushed by the thighs, swing with speed
  for (const [k, sg] of [[19, 1], [20, -1]]) { let a = 0; for (const t of [13, 16]) { qrot(V, 0, Q, t * 4, 0, -1, 0); const v = Math.atan2(V[2], Math.max(.05, -V[1])); a = sg > 0 ? Math.max(a, v) : Math.min(a, v) } const sway = Math.sin(s.phase * TAU * 2 + k) * .05 * Math.min(1, spd / 3) - sg * -.03; qaxis(T, 0, 1, 0, 0, -(a * .8 + sway)); qmul(Q, k * 4, T, 0, Q, 0); if (!mounted) qnlerp(Q, k * 4, Q, k * 4, T, 0, .5); fk(k) }
}
/** Write bone matrices (3x4 rows, rest-relative) for the current pose into a Float32Array at o. */
export function writeRow(a, o, joints = J, n = NB) { for (let k = 0; k < n; k++) { const x = Q[k * 4], y = Q[k * 4 + 1], z = Q[k * 4 + 2], w = Q[k * 4 + 3], j = joints[k], m = o + k * 12, a0 = 1 - 2 * (y * y + z * z), a1 = 2 * (x * y - w * z), a2 = 2 * (x * z + w * y), b0 = 2 * (x * y + w * z), b1 = 1 - 2 * (x * x + z * z), b2 = 2 * (y * z - w * x), c0 = 2 * (x * z - w * y), c1 = 2 * (y * z + w * x), c2 = 1 - 2 * (x * x + y * y); a[m] = a0; a[m + 1] = a1; a[m + 2] = a2; a[m + 3] = P[k * 3] - (a0 * j[0] + a1 * j[1] + a2 * j[2]); a[m + 4] = b0; a[m + 5] = b1; a[m + 6] = b2; a[m + 7] = P[k * 3 + 1] - (b0 * j[0] + b1 * j[1] + b2 * j[2]); a[m + 8] = c0; a[m + 9] = c1; a[m + 10] = c2; a[m + 11] = P[k * 3 + 2] - (c0 * j[0] + c1 * j[1] + c2 * j[2]) } }
export const writeHorse = (a, o) => writeRow(a, o, HJ, 22)
export const joints = () => J, hjoints = () => HJ, parents = () => PAR, hparents = () => HPAR
// ---- horse: phase offsets per gait [fL, fR, hL, hR]
const GAIT = { walk: [.25, .75, 0, .5], trot: [.5, 0, 0, .5], gallop: [.55, .70, .10, 0] }
const hq = (k, ax, ang) => { qaxis(Q, k * 4, ax === 0 ? 1 : 0, ax === 1 ? 1 : 0, ax === 2 ? 1 : 0, ang) }
const hchild = (k, pitch, yaw = 0, roll = 0) => { const p = HPAR[k]; qaxis(T, 0, 0, 1, 0, yaw); qaxis(T, 4, 1, 0, 0, pitch); qmul(T, 8, T, 0, T, 4); if (roll) { qaxis(T, 4, 0, 0, 1, roll); qmul(T, 12, T, 8, T, 4); qmul(Q, k * 4, Q, p * 4, T, 12) } else qmul(Q, k * 4, Q, p * 4, T, 8); const a = HJ[k], b = HJ[p]; qrot(V, 0, Q, p * 4, a[0] - b[0], a[1] - b[1], a[2] - b[2]); P[k * 3] = P[p * 3] + V[0]; P[k * 3 + 1] = P[p * 3 + 1] + V[1]; P[k * 3 + 2] = P[p * 3 + 2] + V[2] }
export function poseHorse(h) {
  const v = h.speed, ph = h.phase, wk = smooth(.05, .8, v), tr = smooth(2.2, 3.4, v), ga = smooth(6, 8, v), run = Math.max(tr, ga), idle = 1 - wk
  const c = Math.cos(ph * TAU), sn = Math.sin(ph * TAU); let bob = 0, pit = 0
  bob = wk * (1 - tr) * .015 * Math.cos(ph * TAU * 2) + tr * (1 - ga) * .045 * Math.cos(ph * TAU * 2) + ga * .085 * Math.sin(ph * TAU + .5); pit = ga * .085 * Math.sin(ph * TAU + 1.9) + (h.pitch || 0) - (h.rear || 0) * .75
  hq(0, 0, pit); if (h.roll) { qaxis(T, 0, 0, 0, 1, h.roll); qmul(T, 4, Q, 0, T, 0); Q.set(T.subarray(4, 8), 0) }
  P[0] = HJ[0][0]; P[1] = HJ[0][1] + bob + (h.rear || 0) * .28; P[2] = HJ[0][2]; h.bob = bob; h.pit = pit
  hchild(1, ga * .10 * Math.sin(ph * TAU + 3.4) - (h.rear || 0) * .15, 0)
  const nod = wk * (1 - ga) * .045 * Math.sin(ph * TAU * 2 + .6) + ga * .13 * Math.sin(ph * TAU + .3), gz = idle * (.05 * Math.sin(h.t * .5 + h.seed * 9)), turn = clamp(h.turn || 0, -1, 1)
  hchild(2, nod + gz + ga * .24 + (h.graze || 0) * 1.1, turn * .16); hchild(3, nod * .6 + gz + ga * .10 + (h.graze || 0) * .5, turn * .16); hchild(4, -nod * .8 - ga * .28 - pit * .5 + idle * .06 * Math.sin(h.t * .9 + h.seed * 5) - (h.graze || 0) * .4, turn * .12)
  const amp = wk * .34 + tr * .10 + ga * .32
  for (let i = 0; i < 4; i++) {
    let o = GAIT.walk[i] * (1 - tr) + GAIT.trot[i] * tr; if (ga > 0) { let d = GAIT.gallop[i] - o; d -= Math.round(d); o += d * ga } const p = (ph + o) * TAU, sw = Math.cos(p), lift = Math.max(0, Math.sin(p)) , front = i < 2, r = h.rear || 0
    if (front) { const k = i === 0 ? 5 : 8; hchild(k, -sw * amp - lift * run * .32 - r * 1.0, 0); hchild(k + 1, lift * (wk * .75 + run * .85) + r * 1.5, 0); hchild(k + 2, lift * (wk * .5 + run * .7) + Math.max(0, -sw) * -.25 * wk + r * .6, 0) }
    else { const k = i === 2 ? 11 : 15; hchild(k, -sw * amp * .95 - lift * run * .22 + ga * .06 + r * .55, 0); hchild(k + 1, lift * (wk * .5 + run * .55), 0); hchild(k + 2, -lift * (wk * .75 + run * .7), 0); hchild(k + 3, lift * (wk * .7 + run * .7) + Math.max(0, -sw) * .15 * wk, 0) }
  }
  const tw = Math.sin(h.t * 1.3 + h.seed * 7) * .10; hchild(19, -run * .55 - ga * .3 + .05, tw); hchild(20, -run * .22 + .08 * Math.sin(ph * TAU + 1), tw * .7); hchild(21, -run * .10 + .12 * Math.sin(ph * TAU + .3), tw)
}
export const SEAT = [0, .66, -.17]   // rider pelvis lift over his standing height, on the horse
