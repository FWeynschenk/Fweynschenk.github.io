// Arena layouts, the layout generator and the campaign level list.
import { rng, shuffle } from './util.js';
export const OCC = { NONE: 0, SOLID: 1, CRATE: 2, BARREL: 3, BARRIER: 4, CORE: 5, NODE: 6, SLAB: 7 };
export const FL = { FLOOR: 0, ICE: 1, U: 2, R: 3, D: 4, L: 5, PAD: 6, PIT: 7, RAIL: 8, GA: 9, GB: 10, JUMP: 11 };
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// . floor that may get a crate   _ always empty   # wall   c crate   b barrel   i coolant ice   ^>v< conveyor   o gap
// J jump pad   = rail   A B gates   1 teleporter   S s spawn points
// 9x7 layouts are one quarter and get mirrored. 17x7 layouts are the top half and get rotated.
export const ARENAS = {
  market: { name: 'Night Market', theme: 'market', density: 0.74, rows: ['S.......s', '.#.#.#.#.', '.........', '.#.#.#b#.', '....b....', '.#.#.#.#.', 's.......c'] },
  roofs: { name: 'Rooftops', theme: 'roofs', density: 0.62, rows: ['S.......s', '.#.#.#.#.', '...oo....', '.#.oJ.#..', '.......#.', '.#J#....o', 's....#.oo'] },
  metro: { name: 'Metro', theme: 'metro', density: 0.72, rows: ['S.......s', '.#.#.#.#.', '.........', '=========', '.........', '.#.#b#.#.', 's...c....'] },
  cold: { name: 'Cold Store', theme: 'cold', density: 0.62, rows: ['S.......s', '.#.#.#.#.', '..iiiii..', '.#i#i#i#i', '..iiiii..', '.#i#.#.#.', 's.i...b..'] },
  foundry: { name: 'Foundry', theme: 'foundry', density: 0.7, rows: ['S.......s.......S', '.#.#.#.#.#.#.#.#.', '..>>>>>>>>>>>>v..', '.#^#.#.#.#.#.#v#.', '..^...........v..', '.#^#.#b#.#b#.#v#.', 's.^.....c.....v.s'] },
  vault: { name: 'Data Vault', theme: 'vault', density: 0.68, rows: ['S.......s', '.#.#A#.#.', '..1......', '.#.#.#.#A', '.A....B..', '.#.#B#.#.', 's......#c'] },
  blackout: { name: 'Blackout', theme: 'blackout', density: 0.62, rows: ['S.......s', '.#.##.#..', '.........', '.#.b.##.#', '.#.#.....', '...#.#.#.', 's.......b'] },
  docks: { name: 'Drydock', theme: 'docks', density: 0.55, drops: 2.6, rows: ['S.......s', '.##.##.#.', '.........', '.#.##.##.', '.#......#', '...##.#..', 's..b...._'] },
  shuffle: { name: 'Shuffle', theme: null, density: 0.68, gen: true },
};
export const ARENA_KEYS = Object.keys(ARENAS), THEMES = ['market', 'roofs', 'metro', 'cold', 'foundry', 'vault', 'blackout', 'docks'];

const flipX = c => ({ '>': '<', '<': '>' }[c] || c), flipY = c => ({ '^': 'v', v: '^' }[c] || c);
export function expand(rows) {
  if (rows[0].length > 9) { const bot = rows.slice(0, 6).reverse().map(r => [...r].reverse().map(c => flipX(flipY(c))).join('')); return [...rows, ...bot]; }
  const full = rows.map(r => r + [...r.slice(0, 8)].reverse().map(flipX).join('')); return [...full, ...full.slice(0, 6).reverse().map(r => [...r].map(flipY).join(''))];
}

// Symmetric random layout. Retries until every open tile can be reached.
export function generate(o) {
  const w = o.w ?? 17, h = o.h ?? 13, cx = (w - 1) / 2, cy = (h - 1) / 2;
  for (let tries = 0; ; tries++) {
    const r = rng((o.seed ?? 1) * 7919 + tries * 104729), g = Array.from({ length: h }, () => Array(w).fill('.'));
    const put = (x, y, c) => { if (x < 0 || y < 0 || x >= w || y >= h) return; g[y][x] = c; g[y][w - 1 - x] = flipX(c); g[h - 1 - y][x] = flipY(c); g[h - 1 - y][w - 1 - x] = flipX(flipY(c)); };
    const some = (n, c, ok = () => true) => { for (let i = 0, k = 0; i < n && k < 200; k++) { const x = Math.floor(r() * (cx + 1)), y = Math.floor(r() * (cy + 1)); if (x + y > 3 && g[y][x] === '.' && ok(x, y)) { put(x, y, c); i++; } } };
    for (let y = 1; y <= cy; y += 2) for (let x = 1; x <= cx; x += 2) if (r() > (o.gaps ?? 0.12)) put(x, y, '#');
    for (let i = 0; i < (o.walls ?? 2); i++) { const x = 1 + 2 * Math.floor(r() * (cx / 2)), y = 1 + 2 * Math.floor(r() * (cy / 2)); if (r() < 0.5) put(x + 1, y, '#'); else put(x, y + 1, '#'); }
    const lane = () => 2 * (1 + Math.floor(r() * Math.max(1, Math.floor(cy / 2) - 0.01)));
    if (o.rails) for (let i = 0; i < o.rails; i++) { const y = lane(); for (let x = 0; x < w; x++) { g[y][x] = '='; g[h - 1 - y][x] = '='; } }
    if (o.belts) { const y = lane(), d = r() < 0.5 ? '>' : '<', e = d === '>' ? '<' : '>'; for (let x = 2; x < w - 2; x++) if (g[y][x] !== '=') { g[y][x] = d; if (h - 1 - y !== y) g[h - 1 - y][x] = e; } }
    if (o.ice) { const x0 = 2 + Math.floor(r() * 3), y0 = 2 + Math.floor(r() * 2); for (let y = y0; y <= Math.min(cy, y0 + 1 + o.ice); y++) for (let x = x0; x <= Math.min(cx, x0 + 2 + o.ice * 2); x++) if (g[y][x] === '.') put(x, y, 'i'); }
    if (o.pits) some(o.pits, 'o', (x, y) => y > 1); if (o.jumps) some(o.jumps, 'J'); if (o.gates) for (let i = 0; i < o.gates; i++) some(1, 'AB'[i % 2], (x, y) => (x + y) % 2 === 1);
    if (o.pads) some(1, '1', (x, y) => x < cx - 1 && y < cy); some(o.barrels ?? 1, 'b');
    for (const [x, y] of [[0, 0], [1, 0], [0, 1]]) put(x, y, '_'); put(0, 0, 'S'); if (!o.level) { for (const [x, y] of [[cx, 0], [0, cy]]) if (g[y][x] !== '=') put(x, y, 's'); }
    if (connected(g)) return g.map(r => r.join('')); if (tries > 400) { o = { ...o, pits: 0, walls: 0 }; }
  }
}
function connected(g) { const h = g.length, w = g[0].length, seen = new Set([0]), q = [[0, 0]]; let open = 0; for (const r of g) for (const c of r) if (c !== '#' && c !== 'o') open++; while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of DIRS) { const a = x + dx, b = y + dy, k = b * w + a; if (a < 0 || b < 0 || a >= w || b >= h || seen.has(k) || g[b][a] === '#' || g[b][a] === 'o') continue; seen.add(k); q.push([a, b]); } } return seen.size === open; }

const CODE = { i: FL.ICE, '^': FL.U, '>': FL.R, v: FL.D, '<': FL.L, 1: FL.PAD, o: FL.PIT, '=': FL.RAIL, A: FL.GA, B: FL.GB, J: FL.JUMP };
// The fixed part of a map, derived from the match settings on every machine.
export function layout(cfg) {
  const lv = cfg.mode === 'campaign' ? CAMPAIGN[cfg.stage] : null, a = lv || ARENAS[cfg.map], theme = a.theme || THEMES[cfg.seed % THEMES.length];
  const rows = lv ? generate({ ...lv, level: true, seed: lv.seed ?? cfg.stage + 11 }) : a.gen ? generate(shuffleOpts(cfg.seed)) : expand(a.rows), W = rows[0].length + 2, H = rows.length + 2;
  const floor = new Uint8Array(W * H), base = Array(W * H).fill('#'), spawns = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { const i = (y + 1) * W + x + 1; base[i] = c; floor[i] = CODE[c] || 0; if (c === 'S' || c === 's') spawns.push([x + 1, y + 1, c === 'S' ? 0 : 1]); }));
  // Opposite corners first, then the edges.
  const order = [[1, 1], [W - 2, H - 2], [W - 2, 1], [1, H - 2]]; spawns.sort((p, q) => { const k = s => (s[2] ? 4 + (s[0] === 1 ? 0 : s[0] === W - 2 ? 1 : s[1] === 1 ? 2 : 3) : order.findIndex(o => o[0] === s[0] && o[1] === s[1])); return k(p) - k(q); });
  const rails = []; for (let y = 1; y < H - 1; y++) if (floor[y * W + 1] === FL.RAIL) { rails.push(y); }
  return { W, H, floor, base, spawns, rails, theme, density: a.density ?? 0.6, drops: a.drops || 0, level: lv };
}
function shuffleOpts(seed) { const r = rng(seed ^ 0x51ab), kinds = shuffle(['rails', 'belts', 'ice', 'pits', 'gates', 'pads', 'jumps'], r).slice(0, 2), o = { seed, barrels: 1 + Math.floor(r() * 2), walls: 1 + Math.floor(r() * 3), gaps: 0.1 + r() * 0.15 }; for (const k of kinds) o[k] = k === 'pits' ? 3 : k === 'gates' ? 3 : 1; if (o.pits) o.jumps = 1; return o; }

const L = (name, theme, goal, par, foes, o = {}) => ({ name, theme, goal, par, foes, density: 0.5, kit: [1, 2, 1], ...o });
// kit: bombs, range, speed at the start of the level
export const CAMPAIGN = [
  L('Back Alley', 'market', 'clear', 60, { crawler: 4 }, { w: 13, h: 11 }),
  L('Stall Row', 'market', 'shards', 90, { crawler: 5 }, { n: 4, walls: 3 }),
  L('Curfew', 'market', 'clear', 90, { crawler: 4, hound: 2 }, { barrels: 3, kit: [2, 2, 1] }),
  L('Hawker', 'market', 'boss', 90, {}, { boss: 0, density: 0.3, gaps: 0.4, kit: [2, 3, 2] }),
  L('Platform 9', 'metro', 'clear', 100, { crawler: 4, hound: 2 }, { rails: 1, kit: [2, 2, 1] }),
  L('Relay Run', 'metro', 'nodes', 110, { crawler: 3, wisp: 2, hound: 1 }, { rails: 1, n: 4, w: 21, kit: [2, 3, 1] }),
  L('Rush Hour', 'metro', 'survive', 60, { crawler: 3 }, { rails: 2, n: 60, kit: [2, 3, 2], waves: ['crawler', 'hound', 'wisp'] }),
  L('Conductor', 'metro', 'boss', 110, {}, { boss: 1, rails: 1, density: 0.3, gaps: 0.35, kit: [3, 3, 2] }),
  L('Thaw', 'cold', 'clear', 110, { crawler: 3, wisp: 3, splitter: 1 }, { ice: 2, kit: [2, 3, 2] }),
  L('Meat Locker', 'cold', 'shards', 120, { splitter: 2, hound: 2, turret: 1 }, { ice: 2, n: 5, w: 21, kit: [2, 3, 2] }),
  L('Black Ice', 'cold', 'clear', 120, { guard: 2, hound: 3, turret: 2 }, { ice: 3, pits: 1, kit: [3, 3, 2] }),
  L('Cryostat', 'cold', 'boss', 120, {}, { boss: 2, ice: 3, density: 0.3, gaps: 0.35, kit: [3, 3, 2] }),
  L('Slag Line', 'foundry', 'nodes', 130, { sapper: 2, crawler: 4 }, { belts: 1, n: 4, barrels: 3, kit: [3, 3, 2] }),
  L('Overflow', 'foundry', 'survive', 70, { sapper: 2 }, { belts: 1, n: 70, barrels: 4, kit: [3, 3, 2], waves: ['splitter', 'hound', 'sapper', 'crawler'] }),
  L('Pressure', 'foundry', 'clear', 140, { guard: 3, sapper: 2, turret: 2 }, { belts: 1, jumps: 1, pits: 2, w: 21, kit: [3, 4, 2] }),
  L('Crucible', 'foundry', 'boss', 130, {}, { boss: 3, belts: 1, density: 0.28, gaps: 0.35, kit: [4, 3, 3] }),
  L('Handshake', 'vault', 'shards', 140, { wisp: 4, turret: 3, guard: 1 }, { gates: 3, pads: 1, n: 6, kit: [3, 3, 2] }),
  L('Lights Out', 'blackout', 'clear', 150, { hound: 4, splitter: 2, wisp: 2 }, { barrels: 3, w: 21, kit: [3, 4, 3] }),
  L('Firewall', 'vault', 'nodes', 160, { guard: 3, sapper: 2, turret: 3, hound: 2 }, { gates: 4, pads: 1, n: 6, w: 21, h: 15, kit: [4, 4, 3] }),
  L('Root', 'vault', 'boss', 150, {}, { boss: 4, gates: 2, pads: 1, density: 0.25, gaps: 0.4, kit: [4, 4, 3] }),
];
export const DISTRICTS = ['Night Market', 'Metro', 'Cold Store', 'Foundry', 'Data Vault'];
export const GOALS = { clear: 'Clear all machines', shards: 'Collect the shards', nodes: 'Destroy the nodes', survive: 'Survive', boss: 'Destroy the boss' };
