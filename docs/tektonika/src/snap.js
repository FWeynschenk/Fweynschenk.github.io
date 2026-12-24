// Binary snapshots: the whole match in one to two kB. One table per kind of object describes both writing and reading.
import { CREEPS, CREEP_KEYS, HERO_KEYS, statsOf } from './data.js';
import { sOfX } from './maps.js';
import { clamp } from './util.js';

const buf = new ArrayBuffer(32768), W = new DataView(buf); let o = 0, D = null;
// type: [write, read]. Numbers after a letter are fixed-point scales.
const TY = {
  u8: [v => W.setUint8(o++, clamp(Math.round(v), 0, 255)), () => D.getUint8(o++)], i8: [v => W.setInt8(o++, clamp(Math.round(v), -127, 127)), () => D.getInt8(o++)],
  u16: [v => { W.setUint16(o, clamp(Math.round(v), 0, 65535)); o += 2; }, () => { o += 2; return D.getUint16(o - 2); }], u32: [v => { W.setUint32(o, v >>> 0); o += 4; }, () => { o += 4; return D.getUint32(o - 4); }], f: [v => { W.setFloat32(o, v); o += 4; }, () => { o += 4; return D.getFloat32(o - 4); }],
  d: [v => TY.i8[0](v * 100), () => TY.i8[1]() / 100], t: [v => TY.u16[0](Math.max(0, v) * 1000), () => TY.u16[1]() / 1000], c: [v => { W.setInt16(o, clamp(Math.round(v * 100), -32767, 32767)); o += 2; }, () => { o += 2; return D.getInt16(o - 2) / 100; }], s: [v => TY.u8[0](Math.max(0, v) * 10), () => TY.u8[1]() / 10],
};
const HERO = [['coin', 'f'], ['earned', 'f'], ['kills', 'u8'], ['deaths', 'u8'], ['assists', 'u8'], ['streak', 'u8'], ['dealt', 'u32'], ['healed', 'u32'], ['wait', 'f'], ['x', 'f'], ['y', 'f'], ['vx', 'f'], ['vy', 'f'], ['face', 'i8'], ['on', 'u8'], ['jl', 'u8'], ['jc', 'u8'], ['thr', 'u8'], ['jb', 't'], ['co', 't'], ['fuel', 'f'], ['dt', 'f'], ['dk', 'u8'], ['dvx', 'f'], ['dvy', 'f'], ['drop', 't'], ['kn', 't'], ['pb', 'u16'], ['cx', 'd'], ['cy', 'd'], ['stun', 't'], ['slow', 't'], ['slowK', 'd'], ['silence', 't'], ['inv', 't'], ['cloak', 't'], ['over', 't'], ['shield', 'u16'], ['shieldT', 't'], ['qcd', 't'], ['ecd', 't'], ['acd', 't'], ['rec', 't'], ['burn', 'u8'], ['burnT', 't'], ['burnBy', 'i8'], ['hp', 'f'], ['max', 'u16'], ['ax', 'd'], ['ay', 'd'], ['an', 'u8'], ['mag', 'u8'], ['rl', 't'], ['chg', 'd']];
const AREAS = ['mast', 'spill', 'pool'], AREA = [['id', 'u16'], ['team', 'u8'], ['own', 'u8'], ['x', 'c'], ['y', 'c'], ['r', 'c'], ['t', 'f'], ['v', 'f']], WALL = [['team', 'u8'], ['own', 'u8'], ['x', 'c'], ['y', 'c'], ['h', 'c'], ['t', 'f'], ['d', 'i8']];
export const SHOTS = ['rivet', 'ray', 'twin', 'wave', 'flask', 'vial', 'charge', 'hook', 'bomb', 'pellet', 'shell', 'bolt', 'orb'], GRAV = { flask: 26, vial: 26, charge: 34, bomb: 32 };
const PH = ['ready', 'play', 'end'], put = (t, v) => TY[t][0](v), get = t => TY[t][1](), wr = (T, x) => { for (const [k, t] of T) put(t, x[k] || 0); }, rd = (T, x) => { for (const [k, t] of T) x[k] = get(t); return x; };

export function encode(w, seq, acks = {}) {
  o = 0; put('u8', 8); put('u32', seq); put('f', w.t); put('u8', PH.indexOf(w.phase)); put('f', w.phaseT); put('i8', w.winner); put('f', w.waveT); put('u16', w.wave); put('d', w.lead); const q = w.press; put('f', q.at); put('u8', q.on ? 1 : 0); put('i8', q.own); put('f', q.v);
  put('u8', w.heroes.length); for (const p of w.heroes) { put('u32', acks[p.id] || 0); put('u8', HERO_KEYS.indexOf(p.hero) | (HERO_KEYS.indexOf(p.next) << 4)); put('u8', p.alive ? 1 : 0); let u = 0; p.up.forEach((n, i) => (u |= n << (i * 2))); put('u32', u); wr(HERO, p); }
  for (const b of w.builds) { put('u16', b.alive ? Math.max(1, b.hp) : 0); put('u16', b.max); put('u8', b.open); put('d', b.ax); put('d', b.ay); put('i8', b.tgt); }
  put('u8', w.creeps.length); for (const c of w.creeps.slice(0, 255)) { put('u16', c.id); put('u8', CREEP_KEYS.indexOf(c.type) | (c.team << 3) | ((c.lane + 1) << 5)); put('c', c.x); put('c', c.y); put('u16', c.hp); put('u16', c.max); put('u8', (c.face > 0 ? 1 : 0) | (c.at > 0 ? 2 : 0) | (c.flash > 0 ? 4 : 0) | (c.burnT > 0 ? 8 : 0)); }
  const s = w.shots.slice(0, 200); put('u8', s.length); for (const p of s) { put('u16', p.id); put('u8', SHOTS.indexOf(p.k) | (p.team << 4) | (p.stuck ? 64 : 0)); put('i8', p.own); put('c', p.x); put('c', p.y); put('c', p.vx); put('c', p.vy); }
  put('u8', w.areas.length); for (const a of w.areas) { put('u8', AREAS.indexOf(a.k)); wr(AREA, a); } put('u8', w.walls.length); for (const g of w.walls) wr(WALL, g); for (const i of w.items) put('s', i.t); for (const c of w.camps) { put('s', c.t); put('u16', c.id); } return buf.slice(0, o);
}

// Writes a snapshot into a client's copy. Returns the last input the host had used per hero, or null for an old packet.
export function apply(w, b) {
  D = new DataView(b); o = 0; if (get('u8') !== 8) return null; const seq = get('u32'); if (seq <= (w.seq || 0)) return null; w.seq = seq; w.t = get('f'); w.phase = PH[get('u8')]; w.phaseT = get('f'); w.winner = get('i8'); w.waveT = get('f'); w.wave = get('u16'); w.lead = get('d'); const q = w.press; q.at = get('f'); q.on = !!get('u8'); q.own = get('i8'); q.v = get('f'); const acks = [], T = w.t, trail = (e, x, y) => { const h = (e.buf ??= []); h.push({ t: T, x, y }); if (h.length > 8) h.shift(); };
  const n = get('u8'); for (let i = 0; i < n; i++) { const p = w.heroes[i]; acks[i] = get('u32'); const h = get('u8'), hero = HERO_KEYS[h & 15]; p.next = HERO_KEYS[h >> 4]; const was = p.alive; p.alive = !!get('u8'); const u = get('u32'); if (u !== p.upBits || hero !== p.hero) { p.upBits = u; p.hero = hero; for (let k = 0; k < 12; k++) p.up[k] = (u >>> (k * 2)) & 3; p.s = statsOf(hero, p.up, p.hpMul); } const ox = p.x, oy = p.y; rd(HERO, p); if (was !== p.alive || Math.hypot(ox - p.x, oy - p.y) > 9) p.buf = []; trail(p, p.x, p.y); }
  for (const b of w.builds) { const hp = get('u16'); if (hp < b.hp && hp) b.flash = 0.1; b.alive = hp > 0; b.hp = hp; b.max = get('u16'); b.open = get('u8'); b.ax = get('d'); b.ay = get('d'); b.tgt = get('i8'); }
  const old = new Map(w.creeps.map(c => [c.id, c])), nc = get('u8'); w.creeps = []; for (let i = 0; i < nc; i++) { const id = get('u16'), k = get('u8'), type = CREEP_KEYS[k & 7], c = old.get(id) || { kind: 'creep', id, type, team: (k >> 3) & 3, lane: (k >> 5) - 1, r: CREEPS[type].r, h: CREEPS[type].h, dir: (k >> 3) & 3 ? -1 : 1, alive: true, cd: 0.5, stun: 0, slow: 0, burnT: 0, hop: 0, hopV: 0, push: 0, mad: -1, off: 0 }; c.x = get('c'); c.y = get('c'); c.hp = get('u16'); c.max = get('u16'); const f = get('u8'); c.face = f & 1 ? 1 : -1; c.at = f & 2 ? 0.3 : 0; c.flash = f & 4 ? 0.1 : 0; trail(c, c.x, c.y); w.creeps.push(c); }
  const os = new Map(w.shots.map(s => [s.id, s])), ns = get('u8'); w.shots = []; for (let i = 0; i < ns; i++) { const id = get('u16'), k = get('u8'), s = os.get(id) || { id }; s.k = SHOTS[k & 15]; s.team = (k >> 4) & 3; s.stuck = !!(k & 64); s.own = get('i8'); s.x = get('c'); s.y = get('c'); s.vx = get('c'); s.vy = get('c'); s.st = T; w.shots.push(s); }
  const na = get('u8'); w.areas = []; for (let i = 0; i < na; i++) { const k = AREAS[get('u8')]; w.areas.push(rd(AREA, { k })); } const nw = get('u8'); w.walls = []; for (let i = 0; i < nw; i++) w.walls.push(rd(WALL, {})); for (const i of w.items) i.t = get('s'); for (const c of w.camps) { c.t = get('s'); c.id = get('u16'); } return acks;
}

// A client becomes the host: fill in what snapshots leave out.
export function takeOver(w) {
  w.host = true; w.shots = []; w.late = []; w.events.length = 0; for (const p of w.heroes) { p.hits = {}; p.hist = []; p.leap = 0; p.idle = p.cb = p.lkT = p.dgT = 0; p.lk = null; p.rams = new Set(); p.buf = null; p.px = p.x; p.py = p.y; } for (const c of w.creeps) { c.buf = null; c.px = c.x; c.py = c.y; c.dmg = (CREEPS[c.type].dmg * c.max) / CREEPS[c.type].hp; if (c.lane >= 0) c.s = sOfX(w.map.paths[c.lane], c.x); c.tg = null; } w.nid = 30000 + Math.floor(Math.random() * 20000); for (const c of w.camps) if (c.id && !w.creeps.some(q => q.id === c.id)) { c.id = 0; c.t = 20; }
}
