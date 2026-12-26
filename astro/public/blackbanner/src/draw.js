// From simulation state to instances: poses, levels of detail, corpses, horses.
import { NB, ROW, poseSoldier, poseHorse, writeRow, writeHorse, SEAT } from './pose.js'
import { dress, WEAPONS, SIDES } from './data.js'
import { clamp } from './util.js'
export function createDrawer(army, S, gfx) {
  const D = { fp: null, n: 0 }, horses = [], maxMen = S.men.length, looks = new Map(); let fr = 0; void NB
  const hrow = h => { if (h.row < 0) { h.row = maxMen + horses.length; horses.push(h) } return h.row }; D.rowOf = x => x.u ? x.id : hrow(x); D.rows = () => maxMen + horses.length; for (const m of S.men) if (m.h) hrow(m.h)
  const look = m => { let l = looks.get(m.id); if (!l) { l = { L: dress(m.type, m.sk, m.seed), cord: SIDES[m.sk].cord, paint: SIDES[m.sk].paint, sh: m.T.shield }; looks.set(m.id, l) } return l }
  const mane = c => c.map(v => v * (c[2] > .2 ? .62 : .42))
  const f = { x: 0, y: 0, z: 0 }, lodOf = d => d < 7 * D.k ? 0 : d < 24 * D.k ? 1 : d < 62 * D.k ? 2 : 3
  const horse = (h, x, y, z, yaw, d, tint, vis, still) => { const r = hrow(h), l = d < 9 * D.k ? 0 : d < 32 * D.k ? 1 : d < 80 * D.k ? 2 : 3; if (!still && (l < 2 || (fr + r) % (l === 2 ? 2 : 4) === 0 || !h.posed)) { poseHorse(h); writeHorse(army.bones, r * ROW); h.posed = true } if (!vis) return; army.add('horse', l, x, y, z, yaw, r, h.seed, .18, h.blood || 0, h.coat); if (l < 3) army.add('mane', l, x, y, z, yaw, r, h.seed, .1, 0, mane(h.coat)); army.add('tack', l, x, y, z, yaw, r, h.seed, .2, (h.blood || 0) * .4, tint) }
  D.update = dt => { fr++; const c = gfx.cam, e = c.matrixWorld.elements, ex = e[12], ey = e[13], ez = e[14]; f.x = -e[8]; f.y = -e[9]; f.z = -e[10]; D.k = gfx.q.soldiers * 65 / clamp(c.fov, 20, 90); D.n = 0; const wide = Math.cos(Math.atan(Math.tan(c.fov * Math.PI / 360) * Math.hypot(1, c.aspect)) + .10); army.begin()
    const vis = (x, y, z, d) => d < 14 || ((x - ex) * f.x + (y + 1 - ey) * f.y + (z - ez) * f.z) / d > wide - 3 / d
    for (const m of S.men) { if (m.state === 4) continue; const o = m.root || m, x = m.state === 3 && m.doll ? m.cx ?? o.x : m.x, d = Math.hypot(x - ex, m.y + 1 - ey, (m.state === 3 && m.doll ? m.cz ?? o.z : m.z) - ez), v = vis(x, m.y, m.state === 3 && m.doll ? m.cz ?? o.z : m.z, d), l = lodOf(d); m.dist = d; m.seen = v
      if (m.h) horse(m.h, m.x, m.y, m.z, m.yaw, d, look(m).cord, v, false)
      if (m.state === 3) { if (!m.doll && !m.laid) { m.fullT += dt; if (m.fullT > 2.35) { m.fullT = 2.35; m.laid = true } m.speed = 0; poseSoldier(m); writeRow(army.bones, m.id * ROW) } if (v) parts(m, l, o.x, o.y, o.z, o.yaw, false); continue }
      const rate = l < 1 ? 1 : l === 1 ? (d > 30 * D.k ? 2 : 1) : l === 2 ? 3 : 5; if ((v || d < 20) && (rate === 1 || (fr + m.id) % rate === 0 || !m.posed || m.state === 1 && rate < 4)) { poseSoldier(m); writeRow(army.bones, m.id * ROW); m.posed = true }
      if (!v || D.tp && m !== D.tp && Math.hypot(m.x - ex, m.z - ez) < 1.35) continue; let X = m.x, Y = m.y, Z = m.z; if (m.mounted) { Y += SEAT[1] + (m.h.bob || 0); X += Math.sin(m.yaw) * SEAT[2]; Z += Math.cos(m.yaw) * SEAT[2] } parts(m, l, X, Y, Z, m.yaw, m === D.fp) }
    for (const h of S.loose) { const d = Math.hypot(h.x - ex, h.y - ey, h.z - ez); horse(h, h.x, h.y, h.z, h.yaw, d, h.tint || SIDES[S.sideNames[h.home || 0]].cord, vis(h.x, h.y, h.z, d), false) }
    for (const h of horses) if (h.dead) { const o = h.root, x = h.cx ?? o.x, z = h.cz ?? o.z, d = Math.hypot(x - ex, o.y - ey, z - ez); if (h.down && !h.posed2) { h.posed = false; h.posed2 = true; h.speed = 0; o.y -= .55; horse(h, o.x, o.y, o.z, o.yaw, d, SIDES[S.sideNames[h.home || 0]].cord, vis(x, o.y, z, d), false) } else horse(h, o.x, o.y, o.z, o.yaw, d, SIDES[S.sideNames[h.home || 0]].cord, vis(x, o.y, z, d), true) }
    army.end() }
  const parts = (m, l, x, y, z, yaw, fp) => { D.n++; const k = look(m), r = m.id; for (const [p, t] of k.L) { if (fp && (p[0] === 'h')) continue; if (l > 2 && (p === 'scab' || p === 'quiver')) continue; if (p === 'scab' && m.w === 'jian' && m.T.main !== 'jian') continue; army.add(p, l, x, y, z, yaw, r, m.seed, m.dirt, m.blood, t) } army.add(WEAPONS[m.w].part, l, x, y, z, yaw, r, m.seed, .05, m.kills ? Math.min(.7, .3 + m.kills * .1) : 0, k.cord); if (k.sh && m.hasShield) army.add(k.sh, l, x, y, z, yaw, r, m.seed, m.dirt, m.blood * .5, k.paint) }
  D.reset = () => looks.clear(); return D
}
