// Whoever steers a man: the player here or someone on another computer. Same rules for both, and no graphics.
import { clamp, damp, wrap } from './util.js'
export const newPilot = () => ({ K: {}, yaw: 0, pitch: 0, atk: false, blk: false, edge: 0, mx: 0, my: 0, dir: 3, dirT: -9, alt: 0, aimSpread: .02, trauma: 0, hotT: 0, cancel: false, spaceHeld: false })
/** Put a person in charge of a man. Online, a man is only patched up the first time. */
export function seat(S, m) { m.player = true; if (!S.net || !m.used) m.hp = Math.max(m.hp, m.max * .85); m.used = true; m.stam = 1; m.flee = false; m.actK = 0; m.aiming = 0; m.aimT = 0; m.hold = false; m.brace = 0; m.wall = 0; m.pitch = 0; if (m.u.bearer === m) m.u.bearer = null }
export function unseat(m) { m.player = false; m.pilot = null; m.lag = 0; m.fpv = 0; m.pitch = 0; m.twist = 0; m.actK = 0; m.hold = false; m.aiming = 0; m.aimT = 0; m.slot = m.slot || 0 }
export function swapWeapon(S, m) { if (m && m.state === 0 && m.T.side) S.equip(m, m.w === m.T.main ? m.T.side : m.T.main) }
/** Get off the horse, or onto the nearest loose one. */
export function useHorse(S, m) {
  if (!m || m.state !== 0) return
  if (m.mounted) { const h = S.freeHorse(m); h.panic = 0; h.speed = Math.min(h.speed, 1.5); m.x += Math.cos(m.yaw) * .95; m.z -= Math.sin(m.yaw) * .95; m.y = S.T.height(m.x, m.z); m.vx = m.vz = 0; m.lean = 0; m.twist = 0; m.bounce = 0; S.events[S.events.length - 1].off = 1 }
  else { let b = null, bd = 3.4; for (const h of S.loose) { const d = Math.hypot(h.x - m.x, h.z - m.z); if (d < bd && !h.dead) { bd = d; b = h } } if (b) S.mount(m, b) } }
/** Orders as plain data, so that they can travel: { u, k, x, z, yaw, run, target, form, lead, foff, v }. */
export function applyCmd(S, c) {
  const u = S.units[c.u]; if (!u) return
  if (c.k === 'auto') u.auto = !!c.v; else if (c.k === 'fire') u.fire = !!c.v; else if (c.k === 'form') S.setForm(u, c.form)
  else { if (c.k === 'follow') { u.lead = S.men[c.lead]; u.foff = c.foff; if (!u.lead) return } S.order(u, c.k, { x: c.x, z: c.z, yaw: c.yaw, run: c.run, form: c.form, target: S.units[c.target] || null }); u.auto = false } }
/** One simulation step of a man under human control. P holds the buttons and the view. */
export function drive(S, P, m, dt, say) {
  const T = S.T, K = P.K, hard = S.level === 'hard'
  const autoDir = () => { let b = null, bd = 9; S.near(m.x, m.z, 4.5, a => { if (a.side === m.side || a.state || a.actK < 1 || a.actK > 2 || a.tgt !== m) return; const f = Math.abs(wrap(Math.atan2(a.x - m.x, a.z - m.z) - P.yaw)); if (f < 1.3 && f < bd) { bd = f; b = a } }); return b ? S.BLOCK(b.dir) : null }
  // online, the man you strike at should know it: his guard and his warning mark depend on it
  const foeAhead = () => { let b = null, bd = 4; S.near(m.x, m.z, 4, a => { if (a.side === m.side || a.state) return; const d = Math.hypot(a.x - m.x, a.z - m.z) + Math.abs(wrap(Math.atan2(a.x - m.x, a.z - m.z) - P.yaw)) * 2; if (d < bd) { bd = d; b = a } }); return b }
  const W = m.W, w = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), d = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), ranged = W.cls === 'xbow' || W.cls === 'bow'; P.edge -= dt; P.mx *= .9; P.my *= .9; m.mor = 90; m.pitch = P.pitch; const run = K.ShiftLeft || K.ShiftRight
  if (ranged) { S.shooter(m, dt); const can = m.loaded && m.ammo > 0 && m.stun <= 0 && !(m.swapT > 0); if (P.atk && can && !P.cancel) { m.aiming = (m.aiming || 0) + dt; m.aimT = damp(m.aimT, 1, 8, dt); m.drawT = clamp((m.aiming - .18) / .62) } else { if (m.aiming > 0 && !P.atk && m.aimT > .72 && (m.cls !== 'bow' || m.drawT > .85) && can && !P.cancel) { const v = P.aimSpread; S.shoot(m, P.yaw, -P.pitch + .004, v); m.shake = .16; P.trauma = Math.max(P.trauma, .22); if (m.ammo <= 0) say?.('Out of bolts. Press Q for your side arm.') } if (!P.atk) P.cancel = false; m.aiming = 0; m.aimT = damp(m.aimT, 0, 8, dt); m.drawT = 0 } if (P.blk && m.aiming) P.cancel = true; const mv = m.speed / (m.mounted ? 9 : 4); P.aimSpread = damp(P.aimSpread, .0022 + mv * .012 + (m.aiming < .5 ? .012 : 0) + Math.abs(P.mx) * .0002, 5, dt) }
  else { m.aimT = 0; if (P.edge > 0 && m.stun <= 0 && !(m.swapT > 0) && (m.actK === 0 || m.actK === 4 || m.actK === 3 && m.actT > .6)) { P.edge = 0; let a = P.dirT > S.t - .5 ? P.dir : m.cls === 'pole' ? 3 : (P.alt = 1 - (P.alt || 0)); if (m.mounted && !(P.dirT > S.t - .5)) a = m.cls === 'pole' ? 3 : wrap(P.yaw - m.yaw) > 0 ? 0 : 1; if (S.net) m.tgt = foeAhead(); S.begin(m, a); P.trauma = Math.max(P.trauma, .02) } if (m.actK === 1) { if (P.dirT > S.t - .1 && m.actT < .35) m.dir = P.dir; m.hold = P.atk }
    if (P.blk && m.stun <= 0 && (m.actK === 0 || m.actK === 1 && m.at < W.wind)) { m.actK = 4; m.actT = 0; m.at = 0; m.blockT = 0; m.dir = hard ? P.dir : autoDir() ?? P.dir } else if (m.actK === 4) { if (!P.blk) { m.actK = 0; m.actT = 0 } else { const a = hard ? (P.dirT > S.t - .1 ? P.dir : null) : autoDir(); if (a !== null && a !== m.dir) { m.dir = a; m.actT = Math.min(m.actT, .45) } } } }
  if (m.actK) P.hotT = 5; else P.hotT -= dt; const sprint = run && w > 0 && m.actK === 0 && !m.aiming && m.stam > .04; m.tcarry = sprint && !m.mounted ? .8 : 0; m.carry = damp(m.carry, m.tcarry, 7, dt)
  if (m.mounted) { const y0 = m.yaw, h = m.h, sp = K.Space ? 0 : w > 0 ? (run ? 12.5 : 7.6) : w < 0 ? 0 : h.speed * .985, s = d ? m.yaw - d * 1.1 : m.yaw; if (K.Space && h.speed < 2 && !(h.rearT > 0) && !P.spaceHeld) h.rearT = .9; P.spaceHeld = K.Space; S.moveHorse(m, dt, Math.sin(s), Math.cos(s), Math.max(sp, d ? 1.6 : 0)); P.yaw = wrap(P.yaw + wrap(m.yaw - y0)); m.twist = damp(m.twist, clamp(wrap(P.yaw - m.yaw), -1.9, 1.9), 16, dt); m.look = 0 }
  else { m.twist = 0; let v = 0, wx = 0, wz = 0; const l = Math.hypot(w, d); if (l) { const s = Math.sin(P.yaw), c = Math.cos(P.yaw); wx = (s * w - c * d) / l; wz = (c * w + s * d) / l; v = w < 0 ? 2.3 : sprint ? m.T.run * 1.22 : 3.5; if (K.ControlLeft) v = 1.5 } if (sprint) m.stam = Math.max(0, m.stam - dt * .20); if (K.Space && m.y <= T.height(m.x, m.z) + .02 && !P.spaceHeld && m.stam > .1) { m.vy = 4.1; m.y += .03; m.stam -= .1 } P.spaceHeld = K.Space; S.moveFoot(m, dt, wx, wz, v, P.yaw, 22) }
}
