// Height field, ground cover and placement of trees, rocks and camp. Runs without a browser.
import { fbm, noise2, ridge, smooth, clamp, lerp, rng } from './util.js'
export const SIZE = 640, RES = 512, HALF = SIZE / 2, FIELD = [165, 135]   // half extents of the battlefield
export const MAPS = {
  valley: { seed: 11, ground: [0, 1, 2, 4], tint: [1.12, 1.02, .66], cliff: 4, cliffTint: [1.12, 1.0, .82], trees: ['jac', 'elm', 'fir'], treeMix: [.55, .35, .1], dens: 330, grass: [.135, .150, .042], tip: [.39, .345, .165], grassH: .46, fog: .0011, warm: [1.0, .97, .92],
    h: (x, z) => { const d = Math.max(0, Math.abs(x + 12 * Math.sin(z * .013)) - 96); return fbm(x * .011, z * .011, 4, 11) * 5 - 2.5 + 26 * smooth(0, 150, d) + ridge(x * .009, z * .009, 5, 3) * 34 * smooth(20, 190, d) + 1.8 * smooth(30, 130, -z) + 4.5 * smooth(40, 140, z) + (noise2(x * .16, z * .16, 5) - .5) * .28 } },
  river: { seed: 23, ground: [0, 1, 3, 4], tint: [.82, .98, .66], cliff: 4, cliffTint: [.8, .86, .8], trees: ['elm', 'jac', 'fir'], treeMix: [.5, .3, .2], dens: 420, grass: [.050, .105, .022], tip: [.17, .27, .07], grassH: .58, fog: .0052, warm: [.96, 1, 1.02], water: -1.15,
    h: (x, z) => { const c = z - 4 - 10 * Math.sin(x * .017) - 5 * Math.sin(x * .041 + 1), w = 17 + 5 * Math.sin(x * .023 + 2), b = 1 - smooth(w * .35, w, Math.abs(c)); const ford = Math.max(Math.exp(-((x + 34) ** 2) / 330), Math.exp(-((x - 42) ** 2) / 330)); const base = fbm(x * .012, z * .012, 4, 23) * 3.2 + .4 + (noise2(x * .16, z * .16, 7) - .5) * .22; const d = Math.max(0, Math.hypot(x * .9, z) - 175); return lerp(base, lerp(-3.0, -1.62, ford) + noise2(x * .1, z * .1, 9) * .2, b) + ridge(x * .007, z * .007, 5, 8) * 60 * smooth(0, 190, d) } },
  steppe: { seed: 37, ground: [1, 5, 2, 4], tint: [1.12, .93, .66], cliff: 4, cliffTint: [1.2, .95, .72], trees: ['elm', 'fir'], treeMix: [.8, .2], dens: 70, grass: [.20, .15, .062], tip: [.50, .37, .17], grassH: .40, fog: .0016, warm: [1.06, .97, .90], wall: -138,
    h: (x, z) => { const d = Math.max(0, Math.hypot(x, z * .95) - 185); return fbm(x * .008, z * .008, 4, 37) * 8 - 4 + ridge(x * .0065, z * .0065, 5, 5) * 52 * smooth(0, 200, d) + (noise2(x * .14, z * .14, 5) - .5) * .25 + 1.5 * smooth(80, 140, -z) } }
}
export function makeTerrain(id) {
  const m = MAPS[id], N = RES + 1, H = new Float32Array(N * N), cell = SIZE / RES
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = m.h(i * cell - HALF, j * cell - HALF)
  const height = (x, z) => { let u = clamp((x + HALF) / cell, 0, RES - .001), v = clamp((z + HALF) / cell, 0, RES - .001); const i = u | 0, j = v | 0; u -= i; v -= j; const a = H[j * N + i], b = H[j * N + i + 1], c = H[j * N + N + i], d = H[j * N + N + i + 1]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v) }
  const slope = (x, z) => { const e = .8, a = (height(x + e, z) - height(x - e, z)) / (2 * e), b = (height(x, z + e) - height(x, z - e)) / (2 * e); return Math.sqrt(a * a + b * b) }
  // splat: worn, dirt/mud, rock share over the base grass; path of the armies is more worn
  const S = 512, splat = new Uint8Array(S * S * 4)
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i + .5) / S * SIZE - HALF, z = (j + .5) / S * SIZE - HALF, s = slope(x, z), n = fbm(x * .035, z * .035, 4, m.seed + 40), n2 = fbm(x * .12, z * .12, 3, m.seed + 50), h = height(x, z)
    let worn = smooth(.42, .62, n * .7 + n2 * .3), dirt = smooth(.56, .72, n2 * .55 + n * .45 + s * .35), rock = smooth(.55, .85, s + (n2 - .5) * .35)
    const road = Math.exp(-((x + 9 * Math.sin(z * .021) + 4) ** 2) / 14); dirt = Math.max(dirt, road * .95 * (m.water === undefined ? 1 : 0)); if (m.water !== undefined) dirt = Math.max(dirt, smooth(m.water + 1.5, m.water + .3, h + n2 * .5))
    const k = (j * S + i) * 4; splat[k] = 255 * worn; splat[k + 1] = 255 * dirt; splat[k + 2] = 255 * rock; splat[k + 3] = 255 * clamp((1 - dirt) * (1 - rock) * (1 - worn * .45) * smooth(.22, .5, fbm(x * .05, z * .05, 3, m.seed + 60)) )
  }
  const grassAt = (x, z) => { const i = clamp((x + HALF) / SIZE * S | 0, 0, S - 1), j = clamp((z + HALF) / SIZE * S | 0, 0, S - 1); return splat[(j * S + i) * 4 + 3] / 255 }
  const R = rng(m.seed), trees = [], rocks = [], shrubs = [], solid = []
  const inField = (x, z, p = 0) => Math.abs(x) < 108 + p && Math.abs(z) < 112 + p
  for (let k = 0; k < 9000 && trees.length < m.dens; k++) { const x = (R() * 2 - 1) * 305, z = (R() * 2 - 1) * 305, h = height(x, z); if (inField(x, z) && !(Math.abs(x) > 84 && R() < .05) || slope(x, z) > .85 || (m.water !== undefined && h < m.water + 1) || (m.wall && z < m.wall + 14 && z > m.wall - 14)) continue; if (fbm(x * .02, z * .02, 3, m.seed + 9) < .47 + R() * .12) continue; let q = R(), t = 0; while (t < m.treeMix.length - 1 && q > m.treeMix[t]) q -= m.treeMix[t++]; trees.push({ k: m.trees[t], x, y: h - .15, z, s: .75 + R() * .5, r: R() * 6.283 }); if (inField(x, z, 30)) solid.push([x, z, .45]) }
  for (let k = 0; k < 260; k++) { const x = (R() * 2 - 1) * 300, z = (R() * 2 - 1) * 300, inn = inField(x, z); if (inn && R() > .10 || (m.water !== undefined && height(x, z) < m.water - .6)) continue; const s = inn ? .45 + R() * .5 : .7 + R() * R() * 3; rocks.push({ k: ['rockA', 'rockC', 'rockD', 'rockE'][R() * 4 | 0], x, y: height(x, z) - .1 * s, z, s, r: R() * 6.283 }); if (inField(x, z, 30) && s > .6) solid.push([x, z, s * 1.1]) }
  for (let k = 0; k < 1500; k++) { const x = (R() * 2 - 1) * 190, z = (R() * 2 - 1) * 190; if (grassAt(x, z) < .25 || R() < .3 || (m.water !== undefined && height(x, z) < m.water + .4)) continue; shrubs.push({ k: ['shrubA', 'shrubB', 'weed'][R() * 3 | 0], x, y: height(x, z), z, s: .6 + R() * .7, r: R() * 6.283 }) }
  return { id, m, H, N, cell, height, slope, splat, S, grassAt, trees, rocks, shrubs, solid, water: m.water }
}
