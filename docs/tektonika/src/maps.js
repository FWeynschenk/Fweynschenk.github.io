// Maps are drawn as the left half and mirrored. y points up, a unit is about half a hero.
// solid [x0,y0,x1,y1]; plat [x0,y0,x1,y1,hard?] is a walkable line: heroes pass it from below and drop through it unless it is hard ground.
const DEFS = {
  tribune: {
    name: 'Tribune', lanes: 1, w: 96, top: 30, theme: 'dusk',
    solid: [[0, -9, 16, 4], [30, 6.2, 38, 7.4]], mid: [[16, -9, 80, 0], [42, 0, 54, 3]],
    plat: [[16, 4, 24, 0], [37, 0, 42, 3], [24, 3.8, 29, 3.8], [18.5, 8.2, 27, 8.2], [39, 5.6, 41.8, 5.6], [27, 12.2, 35, 12.2], [38, 11.6, 43, 13.6]], midPlat: [[43.5, 9, 52.5, 9]],
    belt: [[30, 38, 7.4, 4.5]], pad: [[40, 0, 25]], lift: [], camp: [], midCamp: [], pack: [[31, 12.2]], purse: [[48, 9]],
    turret: [[34, 0, 0], [24.8, 0, 0]], press: [48, 3], paths: [[[8, 4], [16, 4], [24, 0], [37, 0], [42, 3], [54, 3], [59, 0], [72, 0], [80, 4], [88, 4]]],
  },
  foundry: {
    name: 'Foundry', lanes: 2, w: 132, top: 38, theme: 'day',
    solid: [[0, -9, 20, 8], [28, 14.8, 50, 16], [35, 6, 46, 7.2]], mid: [[20, -9, 112, 0], [58, 14.8, 74, 16], [60, 7.8, 72, 9]],
    plat: [[20, 8, 30, 0], [16, 8, 28, 16], [50, 16, 58, 16], [50, 4.2, 56, 4.2], [49, 11.6, 57, 11.6], [38, 20.6, 45, 20.6], [54, 20.6, 61, 20.6], [26.5, 7.2, 32, 7.2]], midPlat: [[62.5, 4.4, 69.5, 4.4]],
    belt: [], pad: [[58, 0, 32]], lift: [], camp: [[40.5, 7.2]], midCamp: [], pack: [[57.5, 20.6]], purse: [[41.5, 20.6]],
    turret: [[47, 16, 0], [33, 16, 0], [47, 0, 1], [33, 0, 1]], press: [66, 9], paths: [[[8, 8], [16, 8], [28, 16], [104, 16], [116, 8], [124, 8]], [[8, 8], [20, 8], [30, 0], [102, 0], [112, 8], [124, 8]]],
  },
  aerodrome: {
    name: 'Aerodrome', lanes: 2, w: 148, top: 44, theme: 'night',
    solid: [[0, -13, 20, 10], [20, -13, 54, 2], [36, 17.8, 52, 19], [40, 8, 50, 9.2]], mid: [[54, -13, 94, -3], [66, 22.8, 82, 24], [68, 8.8, 80, 10]],
    plat: [[18, 10, 36, 19], [20, 10, 34, 2], [54, 2, 64, -3, 1], [52, 19, 66, 24], [48.5, 5.6, 53.5, 5.6], [52, 14.1, 57, 14.1], [62.5, 1.4, 67, 1.4], [62.8, 6, 67.2, 6], [41, 23.6, 48, 23.6], [54.5, 25.6, 60, 25.6], [27, 9, 34, 9]], midPlat: [[70, 14.6, 78, 14.6]],
    belt: [], pad: [], lift: [[57.2, -2, 61.8, 20]], camp: [[45, 9.2]], midCamp: [], pack: [[57.3, 25.6]], purse: [[44.5, 23.6]],
    turret: [[50.3, 19, 0], [38, 19, 0], [50.5, 2, 1], [36.5, 2, 1]], press: [74, 10], paths: [[[8, 10], [18, 10], [36, 19], [52, 19], [66, 24], [82, 24], [96, 19], [112, 19], [130, 10], [140, 10]], [[8, 10], [20, 10], [34, 2], [54, 2], [64, -3], [84, -3], [94, 2], [114, 2], [128, 10], [140, 10]]],
  },
};
export const MAP_KEYS = Object.keys(DEFS);
export const mapName = k => DEFS[k].name;
export const mapLanes = k => DEFS[k].lanes;
export const isMap = k => Object.hasOwn(DEFS, k);

const cache = {};
export function getMap(key) {
  if (cache[key]) return cache[key]; const d = DEFS[key], W = d.w, m = x => W - x;
  const map = { key, name: d.name, theme: d.theme, w: W, top: d.top, floor: Math.min(...d.solid.map(s => s[1])), lanes: d.lanes, solids: [], plats: [], belts: [], pads: [], lifts: [], camps: [], packs: [], purses: [], turrets: [], press: { x: d.press[0], y: d.press[1] }, paths: [] };
  const solid = s => map.solids.push({ x0: s[0], y0: s[1], x1: s[2], y1: s[3] }), plat = p => map.plats.push({ x0: p[0], y0: p[1], x1: p[2], y1: p[3], k: (p[3] - p[1]) / (p[2] - p[0]), hard: !!p[4] });
  for (const s of d.solid) { solid(s); solid([m(s[2]), s[1], m(s[0]), s[3]]); } d.mid.forEach(solid);
  for (const p of d.plat) { plat(p); plat([m(p[2]), p[3], m(p[0]), p[1], p[4]]); } d.midPlat.forEach(plat);
  for (const [a, b, y, v] of d.belt) map.belts.push({ x0: a, x1: b, y, v }, { x0: m(b), x1: m(a), y, v: -v });
  for (const [x, y, v] of d.pad) map.pads.push({ x, y, v }, { x: m(x), y, v }); for (const l of d.lift) map.lifts.push({ x0: l[0], y0: l[1], x1: l[2], y1: l[3] }, { x0: m(l[2]), y0: l[1], x1: m(l[0]), y1: l[3] });
  for (const k of ['camp', 'pack', 'purse']) for (const [x, y] of d[k]) { map[k + 's'].push({ x, y }); if (Math.abs(x - W / 2) > 0.1) map[k + 's'].push({ x: m(x), y }); } for (const [x, y] of d.midCamp) map.camps.push({ x, y });
  d.turret.forEach(([x, y, lane], i) => { for (const team of [0, 1]) map.turrets.push({ team, lane, x: team ? m(x) : x, y, inner: i % 2 }); });
  const base = d.solid[0]; map.base = [0, 1].map(t => ({ x: t ? m(8) : 8, y: base[3], spawn: t ? m(3.4) : 3.4, x0: t ? m(14) : 0, x1: t ? W : 14 }));
  map.paths = d.paths.map(p => { const pts = p.map(([x, y]) => ({ x, y, s: 0 })); for (let i = 1; i < pts.length; i++) pts[i].s = pts[i - 1].s + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); return { pts, len: pts.at(-1).s }; });
  // column index, so that physics only looks at nearby geometry
  map.col = Array.from({ length: Math.ceil(W / 4) + 2 }, () => ({ s: [], p: [] })); const put = (o, k) => { for (let i = Math.max(0, Math.floor((o.x0 - 1.2) / 4)); i <= Math.min(map.col.length - 1, Math.floor((o.x1 + 1.2) / 4)); i++) map.col[i][k].push(o); }; map.solids.forEach(s => put(s, 's')); map.plats.forEach(p => put(p, 'p'));
  return (cache[key] = map);
}
export const colAt = (map, x) => map.col[Math.max(0, Math.min(map.col.length - 1, Math.floor(x / 4)))];

// Position on a lane. s runs from team 0's core; team 1 walks it backwards.
export function onPath(path, s) { const p = path.pts; let i = 1; while (i < p.length - 1 && p[i].s < s) i++; const a = p[i - 1], b = p[i], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s))); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, k: (b.y - a.y) / (b.x - a.x) }; }
export function sOfX(path, x) { const p = path.pts; for (let i = 1; i < p.length; i++) if (x <= p[i].x || i === p.length - 1) { const a = p[i - 1], b = p[i], t = Math.max(0, Math.min(1, (x - a.x) / (b.x - a.x))); return a.s + (b.s - a.s) * t; } return 0; }

// First thing a straight line hits: solids and hard ground. Returns t in 0..1 or 1 when free.
export function trace(map, x0, y0, x1, y1, pad = 0) {
  let best = 1; const dx = x1 - x0, dy = y1 - y0;
  for (const s of map.solids) {
    let a = 0, b = best; const ax0 = s.x0 - pad, ax1 = s.x1 + pad, ay0 = s.y0 - pad, ay1 = s.y1 + pad; if (Math.abs(dx) < 1e-9) { if (x0 < ax0 || x0 > ax1) continue; } else { let u = (ax0 - x0) / dx, v = (ax1 - x0) / dx; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); if (a > b) continue; }
    if (Math.abs(dy) < 1e-9) { if (y0 < ay0 || y0 > ay1) continue; } else { let u = (ay0 - y0) / dy, v = (ay1 - y0) / dy; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); if (a > b) continue; } if (a < best) best = a;
  }
  for (const p of map.plats) if (p.hard) { const f0 = y0 - (p.y0 + (x0 - p.x0) * p.k), f1 = y1 - (p.y0 + (x1 - p.x0) * p.k); if (f0 > 0 === f1 > 0) continue; const t = f0 / (f0 - f1), x = x0 + dx * t; if (x >= p.x0 && x <= p.x1 && t < best) best = t; }
  return best;
}
// Ground directly below a point: { y, p } where p is the platform, or null for solid ground.
export function groundBelow(map, x, y, r = 0) { const c = colAt(map, x); let best = -1e9, on = null; for (const s of c.s) if (x > s.x0 - r && x < s.x1 + r && s.y1 <= y + 0.05 && s.y1 > best) { best = s.y1; on = null; } for (const p of c.p) if (x >= p.x0 && x <= p.x1) { const py = p.y0 + (x - p.x0) * p.k; if (py <= y + 0.05 && py > best) { best = py; on = p; } } return { y: best, p: on }; }
