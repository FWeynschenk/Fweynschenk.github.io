// Match simulation. Runs on the host, in Node for balance runs, and (movement only) on clients for prediction.
// Units are tiles; tile centres are whole numbers; y points down the screen.
import { RUNNERS, RUNNER_KEYS, IT, ITEMS, MODES, FOES, BOSSES } from './data.js';
import { ARENAS, CAMPAIGN, DIRS, FL, OCC, layout } from './maps.js';
import { clamp, lerp, rng, shuffle } from './util.js';
import { stepFoe, spawnFoe } from './foes.js';

export const DT = 1 / 60, HW = 0.32, FUSE = 2.4, FLAME = 0.42, STEP = 0.028, GATE = 5, TRAIN = { period: 13, len: 12, speed: 26, warn: 2.6 };
export const neutral = () => ({ mx: 0, my: 0, b: 0, a: 0 });
export const speedOf = p => (p.curse === 2 ? 2.1 : 3.4 + 0.4 * p.speed);
const near = (a, b, r) => Math.abs(a.x - b.x) < r && Math.abs(a.y - b.y) < r;

export function makePlayer(id, team, run) {
  return { id, team, run: RUNNERS[run] ? run : 'vex', on: false, x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, face: Math.PI / 2, alive: false, ghost: false, bombs: 1, range: 2, speed: 1, kick: 0, pierce: 0, shield: 0, special: 0, curse: 0, curseT: 0, cd: 0, dash: 0, air: 0, jx: 0, jy: 0, frozen: 0, inv: 0, cloak: 0, held: 0, lock: 0, kills: 0, deaths: 0, chips: 0, respawn: 0, fall: 0 };
}

export class Sim {
  // cfg: { mode, map | stage, seed, rounds, level, ghosts, players: [{ team, run }] }
  constructor(cfg, auth = true) {
    this.cfg = cfg; this.auth = auth; this.md = MODES[cfg.mode]; const l = this.lay = layout(cfg); this.W = l.W; this.H = l.H; this.floor = l.floor; this.level = l.level; this.rand = rng(cfg.seed ^ 0x9e37);
    this.occ = new Uint8Array(l.W * l.H); this.item = new Uint8Array(l.W * l.H); this.bombs = []; this.flames = []; this.foes = []; this.warns = []; this.timers = []; this.events = []; this.nextId = 1; this.seq = 0;
    this.players = cfg.players.map((p, i) => Object.assign(makePlayer(i, p.team, p.run), { on: p.on !== false })); this.t = 0; this.time = 0; this.round = 0; this.wins = Array(8).fill(0); this.score = Array(8).fill(0); this.phase = 'ready'; this.phaseT = 3; this.winner = -1;
    this.zone = null; this.exit = null; this.lives = 0; this.left = 0; this.need = 0; this.lostLife = false; this.slab = 0;
    const cy = (l.H - 1) / 2; this.cores = cfg.mode === 'breach' ? [{ x: 2, y: cy, hp: this.md.target }, { x: l.W - 3, y: cy, hp: this.md.target }] : []; this.spiral = spiral(l.W, l.H); this.zones = cfg.mode === 'uplink' ? this.#zoneSpots() : [];
    if (auth) this.startRound();
  }
  i(x, y) { return y * this.W + x; }
  at(x, y) { return x < 0 || y < 0 || x >= this.W || y >= this.H ? OCC.SOLID : this.occ[y * this.W + x]; }
  fl(x, y) { return x < 0 || y < 0 || x >= this.W || y >= this.H ? 0 : this.floor[y * this.W + x]; }
  emit(...e) { if (this.auth) this.events.push(e); }

  // ---- hazards that follow from the clock ----
  gateUp(kind, t = this.time) { const p = Math.floor(t / GATE) % 2; return kind === FL.GA ? p === 0 : kind === FL.GB ? p === 1 : false; }
  gateWarn() { return clamp(1 - (GATE - (this.time % GATE)), 0, 1); }
  train(y, time = this.time) {
    const k = this.lay.rails.indexOf(y); if (k < 0) return null; const P = TRAIN.period, t = (time + (k * P) / this.lay.rails.length) % P, run = (this.W + TRAIN.len) / TRAIN.speed, s = P - run, dir = k % 2 ? -1 : 1;
    const until = s - t; if (until > 0) return { until, dir, warn: until < TRAIN.warn }; const head = -0.5 + (t - s) * TRAIN.speed, a = head - TRAIN.len, b = head; return dir > 0 ? { until: 0, dir, a, b } : { until: 0, dir, a: this.W - 1 - b, b: this.W - 1 - a };
  }
  blocked(x, y) { const o = this.at(x, y); return o !== 0 || this.gateUp(this.fl(x, y)); }
  bombAt(x, y, air = false) { for (const b of this.bombs) if ((air || b.air <= 0) && ((Math.round(b.x) === x && Math.round(b.y) === y) || (b.tx === x && b.ty === y))) return b; return null; }
  playerAt(x, y) { return this.players.some(p => p.alive && p.air <= 0 && Math.round(p.x) === x && Math.round(p.y) === y); }
  // True when a runner put down here can get round a corner, so out of the way of their own bomb.
  roomy(x, y) { const q = [[x, y]], seen = new Set([this.i(x, y)]); for (let h = 0; h < q.length && h < 30; h++) { const [a, b] = q[h]; if (a !== x && b !== y) return true; for (const [dx, dy] of DIRS) { const c = a + dx, d = b + dy, i = this.i(c, d); if (seen.has(i) || this.at(c, d) || this.fl(c, d) === FL.PIT) continue; seen.add(i); q.push([c, d]); } } return false; }
  freeFloor(x, y) { return !this.blocked(x, y) && this.fl(x, y) !== FL.PIT && !this.bombAt(x, y, true); }

  // ---- rounds ----
  startRound() {
    const { W, H, lay, cfg } = this, r = this.rand; this.occ.fill(0); this.item.fill(0); this.bombs = []; this.flames = []; this.foes = []; this.warns = []; this.timers = []; this.time = 0; this.slab = 0; this.endT = 0; this.phase = 'ready'; this.phaseT = 3; this.round++; this.dropT = 5; this.chipT = 0; this.waveT = 3; this.zoneT = 0; this.winner = -1;
    const clear = new Set(); for (const [x, y] of lay.spawns) for (const [dx, dy] of [[0, 0], ...DIRS]) clear.add(this.i(x + dx, y + dy)); for (const c of this.cores) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) clear.add(this.i(c.x + a, c.y + b));
    const mid = (lay.base.length - 1) / 2; // crates are mirrored too, so no corner starts richer
    for (let i = 0; i < lay.floor.length; i++) if (lay.floor[i] === FL.PAD) for (let a = -2; a <= 2; a++) for (let b = Math.abs(a) - 2; b <= 2 - Math.abs(a); b++) clear.add(i + a + b * this.W); // never step out of a teleporter into a pocket
    for (let i = 0; i < lay.base.length; i++) { const c = lay.base[i]; if (c === '#') this.occ[i] = OCC.SOLID; else if (c === 'b' && !clear.has(i)) this.occ[i] = OCC.BARREL; else if ((c === 'c' && !clear.has(i)) || ('.i'.includes(c) && !clear.has(i) && i <= mid && r() < lay.density)) { this.occ[i] = OCC.CRATE; const j = lay.base.length - 1 - i; if ('.i'.includes(c) && '.i'.includes(lay.base[j]) && !clear.has(j)) this.occ[j] = OCC.CRATE; } }
    for (const c of this.cores) { c.hp = this.md.target; c.inv = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (this.occ[this.i(c.x + a, c.y + b)] === OCC.SOLID && c.y + b > 0 && c.x + a > 0 && c.x + a < W - 1) this.occ[this.i(c.x + a, c.y + b)] = 0; this.occ[this.i(c.x, c.y)] = OCC.CORE; }
    this.crates0 = this.occ.reduce((n, o) => n + (o === OCC.CRATE), 0); if (this.level) this.#stage(r);
    const order = this.#spawnOrder(); for (const p of this.players) { const [x, y] = order[p.id % order.length]; if (p.next) { p.run = p.next; p.next = null; } Object.assign(p, makePlayer(p.id, p.team, p.run), { on: p.on, kills: p.kills, deaths: p.deaths, chips: 0, x, y, alive: p.on, face: Math.atan2(H / 2 - y, W / 2 - x) }); if (this.level) this.#kit(p); if (this.md.respawn && !this.level) { p.bombs = 2; } }
    this.emit('round', this.round);
  }
  #kit(p) { const [b, r, s] = this.level.kit; p.bombs = b; p.range = r; p.speed = s; }
  #spawnOrder() {
    const s = this.lay.spawns.map(a => [a[0], a[1]]); if (this.level) return [[1, 1], [2, 1], [1, 2], [2, 1]];
    if (!this.md.teams) { const n = this.players.filter(p => p.on).length; if (n > 4) return s; const k = Math.floor(this.rand() * 4), c = s.slice(0, 4); return n <= 2 ? (k % 2 ? c : [c[2], c[3], c[0], c[1]]) : shuffle(c, this.rand); }
    const mid = (this.W - 1) / 2, left = s.filter(a => a[0] < mid), right = s.filter(a => a[0] > mid), m = s.filter(a => a[0] === mid); if (m[0]) left.push(m[0]); if (m[1]) right.push(m[1]); const out = []; const idx = [0, 0]; for (const p of this.players) { const l = p.team ? right : left; out[p.id] = l[idx[p.team]++ % l.length]; } return out;
  }
  #zoneSpots() { const w = this.W, h = this.H, cx = (w - 1) / 2, cy = (h - 1) / 2; return [[cx, cy], [cx, 3], [cx, h - 4], [cx - 4, cy], [cx + 4, cy]]; }
  #stage(r) {
    const lv = this.level, n = this.players.filter(p => p.on).length || 1, free = []; for (let y = 1; y < this.H - 1; y++) for (let x = 1; x < this.W - 1; x++) if (x + y > 8 && !this.blocked(x, y) && this.fl(x, y) !== FL.PIT && this.fl(x, y) !== FL.RAIL) free.push([x, y]);
    shuffle(free, r); if (this.lives <= 0) this.lives = 2 + n; this.lostLife = false; this.exit = { x: this.W - 2, y: this.H - 2, open: false }; this.occ[this.i(this.exit.x, this.exit.y)] = 0; this.left = this.need = 0;
    const list = Object.entries(lv.foes).flatMap(([k, c]) => Array(c + (n > 2 && k !== 'turret' ? 1 : 0)).fill(k)); for (const k of list) { const c = free.pop(); if (c) spawnFoe(this, k, c[0], c[1]); }
    if (lv.goal === 'nodes') { this.need = lv.n; const spots = shuffle(this.#inner(), r).slice(0, lv.n); for (const [x, y] of spots) this.occ[this.i(x, y)] = OCC.NODE; }
    if (lv.goal === 'shards') { this.need = lv.n; const spots = shuffle(this.#inner(), r).slice(0, lv.n); for (const [x, y] of spots) { this.occ[this.i(x, y)] = 0; this.item[this.i(x, y)] = IT.SHARD; } }
    if (lv.goal === 'boss') { const f = spawnFoe(this, 'boss', this.W - 4, (this.H - 1) / 2); f.kind = lv.boss; f.hp = f.max = BOSSES[lv.boss].hp + (n - 1) * 3; }
  }
  #inner() { const o = []; for (let y = 1; y < this.H - 1; y++) for (let x = 1; x < this.W - 1; x++) { const k = this.at(x, y), f = this.fl(x, y); if (x + y > 9 && (k === 0 || k === OCC.CRATE) && (f === FL.FLOOR || f === FL.ICE) && !(x === this.exit.x && y === this.exit.y) && DIRS.some(([a, b]) => this.at(x + a, y + b) !== OCC.SOLID)) o.push([x, y]); } return o; }

  // ---- main step; inputs[id] = { mx, my, b, a } ----
  step(inputs) {
    this.t += DT; if (this.phase !== 'play') { this.phaseT -= DT; if (this.phaseT <= 0) { if (this.phase === 'ready') { this.phase = 'play'; this.emit('go'); } else if (this.phase === 'over') { this.startRound(); } } if (this.phase === 'ready') return; } else this.time += DT;
    for (const p of this.players) if (p.on) this.#player(p, inputs[p.id] || neutral());
    this.#touch(); this.#bombs(); this.#flames(); this.#world(); for (const f of [...this.foes]) stepFoe(this, f, DT); this.foes = this.foes.filter(f => f.hp > 0); if (this.phase === 'play') this.#rules();
  }

  #player(p, inp) {
    const press = this.phase === 'play' ? { b: inp.b && !(p.held & 1), a: inp.a && !(p.held & 2) } : {}; const use = press.a && p.alive && p.cd <= 0 && p.frozen <= 0 && p.air <= 0; // read before move() starts a dash
    if (this.phase !== 'play') inp = { ...inp, a: 0 }; const before = [Math.round(p.x), Math.round(p.y)], lock = p.lock, air = p.air; move(this, p, inp, DT);
    if (!p.alive) { if (p.respawn > 0 && this.phase === 'play' && (p.respawn -= DT) <= 0) this.#respawn(p); if (p.ghost && press.b && p.cd <= 0) this.#ghostBomb(p); return; }
    p.inv = Math.max(0, p.inv - DT); p.cloak = Math.max(0, p.cloak - DT); if (p.curse && (p.curseT -= DT) <= 0) p.curse = 0;
    if (p.air > 0 && air <= 0) this.emit('jump', p.id); if (p.lock && !lock && p.air <= 0) this.emit('port', p.id, before[0], before[1]);
    const x = Math.round(p.x), y = Math.round(p.y), i = this.i(x, y);
    if (p.air > 0) return;
    if (this.fl(x, y) === FL.PIT && p.dash <= 0 && !this.at(x, y) && Math.abs(p.x - x) < 0.42 && Math.abs(p.y - y) < 0.42) { p.shield = 0; return this.kill(p, p.shover ?? -1, 'fall'); }
    if (this.at(x, y) === OCC.SLAB) return this.kill(p, -1, 'crush');
    const it = this.item[i]; if (it && near(p, { x, y }, 0.5)) this.#pickup(p, it, i);
    if (p.frozen > 0) return;
    if ((press.b || (p.curse === 3 && !this.bombAt(x, y))) && p.curse !== 4) this.dropBomb(p, x, y); if (use) this.#ability(p, x, y);
  }
  held(p) { let n = 0; for (const b of this.bombs) if (b.o === p.id && !b.free) n++; return n; }
  addBomb(o, x, y, x2 = {}) { const b = { id: this.nextId = (this.nextId % 60000) + 1, x, y, tx: x, ty: y, dx: 0, dy: 0, spd: 0, o, team: -1, r: 2, f: FUSE, k: 0, p: 0, air: 0, at: 0, sx: x, sy: y, ...x2 }; this.bombs.push(b); return b; }
  dropBomb(p, x, y) {
    if (this.held(p) >= p.bombs || this.bombAt(x, y) || this.at(x, y) || this.fl(x, y) === FL.PIT) return null; const k = p.special ? p.special - IT.NOVA + 1 : 0; p.special = 0; p.cloak = Math.min(p.cloak, 0.3);
    const b = this.addBomb(p.id, x, y, { team: p.team, r: p.range, k, p: p.pierce }); this.emit('place', p.id, x, y, k); return b;
  }
  // Flying bombs land on the first free tile near the wanted distance.
  lob(b, x, y, dx, dy, want) { for (const d of [want, want + 1, want + 2, want - 1, want + 3, want - 2, 1]) { const a = x + dx * d, c = y + dy * d; if (d > 0 && a > 0 && c > 0 && a < this.W - 1 && c < this.H - 1 && this.freeFloor(a, c)) { b.sx = b.x; b.sy = b.y; b.tx = a; b.ty = c; b.at = b.air = 0.28 + d * 0.06; b.dx = b.dy = b.spd = 0; b.f = Math.max(b.f, b.air + 0.5); this.emit('throw', b.id, b.x, b.y); return true; } } return false; }
  #ghostBomb(p) {
    const [dx, dy] = p.y <= 0.01 ? [0, 1] : p.y >= this.H - 1.01 ? [0, -1] : p.x <= 0.01 ? [1, 0] : [-1, 0], x = Math.round(p.x), y = Math.round(p.y), b = this.addBomb(p.id, p.x, p.y, { team: p.team, r: 2, free: true, f: 2 });
    if (this.lob(b, x, y, dx, dy, 3)) p.cd = 6; else this.bombs.pop();
  }
  #ability(p, x, y) {
    const [dx, dy] = card(p.face), cd = RUNNERS[p.run].cd; let ok = true;
    if (p.run === 'mako') { const a = x + dx, b = y + dy; ok = this.at(a, b) === 0 && !this.bombAt(a, b) && !this.playerAt(a, b) && this.fl(a, b) !== FL.PIT; if (ok) { this.occ[this.i(a, b)] = OCC.BARRIER; this.timers.push({ i: this.i(a, b), t: this.t + 5 }); } }
    if (p.run === 'hex') { const own = this.bombs.filter(b => b.o === p.id && b.air <= 0 && !b.free); ok = own.length > 0; for (const b of own) b.f = Math.min(b.f, 0.03); }
    if (p.run === 'rook') this.shove(p.x, p.y, 2.7, p);
    if (p.run === 'kite') { const f = this.bombAt(x + dx, y + dy); if (f) ok = this.lob(f, x + dx, y + dy, dx, dy, 3); else if (this.held(p) < p.bombs) { const b = this.dropBomb(p, x, y); ok = !!b && this.lob(b, x, y, dx, dy, 3); } else ok = false; }
    if (p.run === 'iris') p.cloak = 3;
    if (ok) { if (p.run !== 'vex') p.cd = cd; this.emit('abil', p.id, p.run, p.x, p.y, dx, dy); } else this.emit('deny', p.id);
  }
  shove(x, y, r, by = null) {
    for (const b of this.bombs) { const dx = b.x - x, dy = b.y - y; if (b.air > 0 || Math.hypot(dx, dy) > r || (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3)) continue; const h = Math.abs(dx) >= Math.abs(dy); this.kick(b, h ? Math.sign(dx) : 0, h ? 0 : Math.sign(dy), 9) || this.kick(b, h ? 0 : Math.sign(dy), h ? Math.sign(dx) : 0, 9); }
    for (const q of this.players) if (q !== by && q.alive && q.air <= 0) { const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy); if (d < r) { q.kx = (dx / (d || 1)) * 12; q.ky = (dy / (d || 1)) * 12; q.shover = by ? by.id : -1; q.shoveT = 1; } }
    for (const f of this.foes) if (Math.hypot(f.x - x, f.y - y) < r) f.stun = Math.max(f.stun, f.type === 'boss' ? 0.4 : 1.6);
  }
  kick(b, dx, dy, spd = 7.5) { if (b.air > 0 || (b.spd && b.dx === dx && b.dy === dy) || (!dx && !dy)) return false; const x = Math.round(b.x), y = Math.round(b.y); if (!this.#bombFree(x + dx, y + dy, b)) return false; b.x = dx ? b.x : x; b.y = dy ? b.y : y; b.dx = dx; b.dy = dy; b.spd = spd; b.tx = x + dx; b.ty = y + dy; return true; }
  #bombFree(x, y, me) { if (this.blocked(x, y) || this.playerAt(x, y) || this.foes.some(f => f.type !== 'boss' && Math.round(f.x) === x && Math.round(f.y) === y)) return false; const b = this.bombAt(x, y); return !b || b === me; }
  #pickup(p, it, i) {
    if (it === IT.SHARD) { if (this.phase !== 'play') return; this.left++; } this.item[i] = 0; this.emit('pick', p.id, it, i % this.W, Math.floor(i / this.W));
    if (it === IT.BOMB) p.bombs = Math.min(8, p.bombs + 1); if (it === IT.RANGE) p.range = Math.min(9, p.range + 1); if (it === IT.SPEED) p.speed = Math.min(6, p.speed + 1); if (it === IT.KICK) p.kick = 1; if (it === IT.PIERCE) p.pierce = 1; if (it === IT.SHIELD) p.shield = 1;
    if (it >= IT.NOVA && it <= IT.CRYO) p.special = it; if (it === IT.VIRUS) { p.curse = 1 + Math.floor(this.rand() * 4); p.curseT = 8; } if (it === IT.CHIP) { p.chips++; this.score[p.team]++; }
  }
  #touch() { const a = this.players.filter(p => p.alive && p.air <= 0); for (let i = 0; i < a.length; i++) { const p = a[i]; if (p.shoveT > 0 && (p.shoveT -= DT) <= 0) p.shover = -1; for (let j = i + 1; j < a.length; j++) { const q = a[j]; if (!near(p, q, 0.55)) continue; const s = p.curse && !q.curse ? [p, q] : q.curse && !p.curse ? [q, p] : null; if (s && s[0].curseT < 7.2) { s[1].curse = s[0].curse; s[1].curseT = 8; s[0].curse = 0; this.emit('virus', s[1].id); } } } }

  // ---- bombs and flames ----
  #bombs() {
    for (const b of this.bombs) {
      if (b.air > 0) { b.air -= DT; const k = 1 - Math.max(0, b.air) / b.at; b.x = lerp(b.sx, b.tx, k); b.y = lerp(b.sy, b.ty, k); if (b.air <= 0) { b.x = b.tx; b.y = b.ty; if (this.blocked(b.tx, b.ty)) { b.f = 0; } this.emit('land', b.x, b.y); } }
      else this.#slide(b);
      if (b.gone) continue; const rail = this.train(Math.round(b.y)); if (rail && rail.b != null && b.air <= 0 && b.x > rail.a && b.x < rail.b) b.f = 0; if ((b.f -= DT) <= 0) { b.gone = true; this.#detonate(b); }
    }
    this.bombs = this.bombs.filter(b => !b.gone);
  }
  #slide(b) {
    if (!b.spd) { const f = this.fl(b.x, b.y); if (f >= FL.U && f <= FL.L && !this.at(b.x, b.y)) { const [dx, dy] = DIRS[f - FL.U]; if (this.#bombFree(b.x + dx, b.y + dy, b)) { b.dx = dx; b.dy = dy; b.spd = 1.7; b.belt = true; b.tx = b.x + dx; b.ty = b.y + dy; } } if (this.fl(b.x, b.y) === FL.PIT && !this.at(b.x, b.y)) { b.gone = true; this.emit('drop', b.id, b.x, b.y); } if (!b.spd) return; }
    let rem = b.spd * DT; for (let n = 0; n < 3 && rem > 0; n++) {
      const d = Math.abs(b.tx - b.x) + Math.abs(b.ty - b.y); if (d > rem) { b.x += Math.sign(b.tx - b.x) * Math.min(rem, Math.abs(b.tx - b.x)); b.y += Math.sign(b.ty - b.y) * Math.min(rem, Math.abs(b.ty - b.y)); return; }
      rem -= d; b.x = b.tx; b.y = b.ty; const f = this.fl(b.x, b.y);
      if (f === FL.PIT && !this.at(b.x, b.y)) { b.gone = true; this.emit('drop', b.id, b.x, b.y); return; }
      if (f === FL.PAD && !b.belt) { const x = this.W - 1 - b.x, y = this.H - 1 - b.y; if (this.#bombFree(x, y, b)) { this.emit('warp', b.x, b.y, x, y); b.x = b.tx = x; b.y = b.ty = y; } }
      if (b.belt) { b.spd = 0; b.belt = false; return; } if (this.#bombFree(b.x + b.dx, b.y + b.dy, b)) { b.tx = b.x + b.dx; b.ty = b.y + b.dy; } else { b.spd = 0; this.emit('stop', b.x, b.y); return; }
    }
  }
  #detonate(b) { const x = Math.round(b.x), y = Math.round(b.y), cells = rays(this, x, y, b.r, b.p, b.k === 1); for (const c of cells) this.flames.push({ x: c.x, y: c.y, t0: this.t + c.d, t1: this.t + c.d + FLAME, o: b.o, team: b.team, k: b.k, dx: c.k < 4 ? DIRS[c.k][0] : 0, dy: c.k < 4 ? DIRS[c.k][1] : 0 }); this.emit('blast', x, y, b.o, b.k, cells.map(c => [c.x, c.y, Math.round(c.d * 1000), c.k, c.e ? 1 : 0])); }
  #flames() {
    for (const f of this.flames) {
      if (this.t < f.t0) continue; const i = this.i(f.x, f.y);
      if (!f.lit) {
        f.lit = true; const o = this.occ[i]; if (o === OCC.CRATE) this.breakCrate(f.x, f.y, f.dx, f.dy); if (o === OCC.BARREL) { this.occ[i] = 0; const b = this.addBomb(f.o, f.x, f.y, { team: f.team, r: 2, f: 0.06, free: true }); b.barrel = true; this.emit('barrel', f.x, f.y); }
        if (o === OCC.BARRIER) { this.occ[i] = 0; this.emit('fizz', f.x, f.y); } if (o === OCC.NODE && f.team >= 0) { this.occ[i] = 0; this.left++; this.emit('node', f.x, f.y); }
        if (o === OCC.CORE) { const n = this.cores.findIndex(c => c.x === f.x && c.y === f.y), c = this.cores[n]; if (c && f.team !== n && c.inv <= this.t && c.hp > 0) { c.hp--; c.inv = this.t + 0.8; this.score[1 - n] = this.md.target - c.hp; this.emit('core', n, c.hp, f.o); } }
        const it = this.item[i]; if (it && o === 0 && it < IT.CHIP) { this.item[i] = 0; this.emit('burn', f.x, f.y); }
      }
      if (this.t > f.t0 + FLAME * 0.8) continue; const b = this.bombAt(f.x, f.y); if (b && b.f > 0.03) b.f = 0.03;
      for (const p of this.players) if (p.alive && p.air <= 0 && p.dash <= 0 && near(p, f, 0.6)) this.hurt(p, f.o, f.k === 3 ? 'cryo' : f.k === 9 ? 'laser' : 'blast', f);
      if (f.team >= 0) for (const e of this.foes) if (e.hp > 0 && e.inv <= this.t && near(e, f, e.type === 'boss' ? 1.5 : 0.6)) this.hitFoe(e, f);
    }
    this.flames = this.flames.filter(f => this.t < f.t1);
  }
  breakCrate(x, y, dx, dy) { const i = this.i(x, y); this.occ[i] = 0; const r = this.rand; if (this.phase === 'play' && r() < (this.level ? 0.32 : 0.42)) this.item[i] = this.rollItem(); this.emit('crate', x, y, dx, dy); if (this.item[i]) { this.occ[i] = 0; } }
  rollItem() { const w = ITEMS.map((t, k) => (!t || (this.level && k === IT.VIRUS) ? 0 : t.w)); let s = this.rand() * w.reduce((a, b) => a + b); for (let k = 1; k < w.length; k++) if ((s -= w[k]) < 0) return k; return IT.BOMB; }
  hitFoe(e, f) { if (f.k === 3) { e.stun = 2.5; } e.hp--; e.inv = this.t + (e.type === 'boss' ? 1.1 : 0.7); this.emit('foehit', e.id, e.type, e.x, e.y, e.hp, f.dx, f.dy); const p = this.players[f.o]; if (e.hp > 0) return; if (p) { p.kills++; this.score[p.team] += e.type === 'boss' ? 10 : 1; } if (e.type === 'splitter') for (const s of [-1, 1]) { const m = spawnFoe(this, 'mite', e.x, e.y); m.inv = this.t + 0.7; m.dir = s > 0 ? 1 : 3; } if (this.rand() < 0.25 && !this.at(Math.round(e.x), Math.round(e.y))) { const i = this.i(Math.round(e.x), Math.round(e.y)); if (!this.item[i]) this.item[i] = this.rollItem(); } }

  // ---- damage ----
  hurt(p, by, cause, f = null) {
    if (p.inv > 0 || !p.alive || this.phase === 'end') return; const o = this.players[by]; if (this.level && o && o !== p && by >= 0) return; // no friendly fire in the campaign
    if (cause === 'cryo') { if (p.frozen <= 0) { p.frozen = 1.8; p.inv = 0; p.vx = p.vy = 0; this.emit('freeze', p.id); p.inv = 0.45; } return; }
    if (p.shield) { p.shield = 0; p.inv = 1.4; this.emit('shield', p.id); return; } this.kill(p, by, cause, f);
  }
  kill(p, by, cause, f = null) {
    if (!p.alive || this.phase === 'end') return; p.alive = false; p.deaths++; p.dash = p.air = p.frozen = p.cloak = p.curse = 0; const k = this.players[by]; if (k && k !== p && k.team !== p.team) { k.kills++; if (this.cfg.mode === 'heist') { /* chips are the score */ } }
    this.emit('die', p.id, by, cause, f?.dx || 0, f?.dy || 0, p.x, p.y); const loot = [];
    if (this.cfg.mode === 'heist') { const n = Math.ceil(p.chips / 2); p.chips -= n; this.score[p.team] -= n; for (let i = 0; i < n; i++) loot.push(IT.CHIP); } else if (this.md.rounds) { for (let i = 0; i < Math.min(3, p.bombs - 1); i++) loot.push(IT.BOMB); for (let i = 0; i < Math.min(2, p.range - 2); i++) loot.push(IT.RANGE); }
    this.timers.push({ loot, x: Math.round(p.x), y: Math.round(p.y), t: this.t + 0.6 });
    if (this.level) { this.lostLife = true; if (this.lives > 0) { this.lives--; p.respawn = this.md.respawn; } } else if (this.md.respawn) p.respawn = this.md.respawn;
    else if (this.cfg.ghosts !== false) { p.ghost = true; p.cd = 3; const d = [p.y, this.W - 1 - p.x, this.H - 1 - p.y, p.x], m = d.indexOf(Math.min(...d)); if (m === 0) p.y = 0; if (m === 1) p.x = this.W - 1; if (m === 2) p.y = this.H - 1; if (m === 3) p.x = 0; p.vx = p.vy = p.kx = p.ky = 0; }
  }
  #respawn(p) {
    const s = this.level ? this.#spawnOrder() : this.lay.spawns.filter(a => !this.md.teams || (p.team ? a[0] >= (this.W - 1) / 2 : a[0] <= (this.W - 1) / 2)), foe = this.players.filter(q => q.alive && q.team !== p.team);
    let best = s[0], bs = -1e9; for (const a of s) { if (this.at(a[0], a[1])) continue; let v = Math.min(8, ...foe.map(q => Math.hypot(q.x - a[0], q.y - a[1]))) + this.rand() * 2; if (this.flames.some(f => Math.abs(f.x - a[0]) + Math.abs(f.y - a[1]) < 2) || this.bombs.some(b => Math.abs(b.x - a[0]) + Math.abs(b.y - a[1]) < 3)) v -= 20; if (v > bs) { bs = v; best = a; } }
    p.x = best[0]; p.y = best[1]; p.vx = p.vy = p.kx = p.ky = 0; p.alive = true; p.respawn = 0; p.inv = 2.5; p.lock = 0; p.shield = 0; p.special = 0; if (!this.level) { p.bombs = Math.max(2, p.bombs - 1); p.range = Math.max(2, p.range - 1); p.speed = Math.max(1, p.speed - 1); } this.emit('spawn', p.id, p.x, p.y);
  }

  // ---- arena events ----
  warn(cells, secs, kind) { for (const [x, y] of cells) this.warns.push({ x, y, t: this.t + secs, k: kind }); this.emit('warn', kind, Math.round(secs * 1000), cells); }
  #world() {
    for (const z of this.timers) if (this.t >= z.t) { z.done = true; if (z.i != null && this.occ[z.i] === OCC.BARRIER) { this.occ[z.i] = 0; this.emit('fizz', z.i % this.W, Math.floor(z.i / this.W)); } if (z.loot) this.#scatter(z.x, z.y, z.loot); } this.timers = this.timers.filter(z => !z.done);
    for (const w of this.warns) if (this.t >= w.t) {
      w.done = true; const i = this.i(w.x, w.y);
      if (w.k === 'crate') { if (!this.occ[i] && !this.bombAt(w.x, w.y)) { this.occ[i] = OCC.CRATE; this.item[i] = 0; this.emit('slam', w.x, w.y, 0); for (const p of this.players) if (p.alive && p.air <= 0 && near(p, w, 0.62)) this.hurt(p, -1, 'crush'); if (this.players.some(p => p.alive && near(p, w, 0.62))) { this.occ[i] = 0; this.emit('crate', w.x, w.y, 0, 0); } } }
      if (w.k === 'slab') { this.occ[i] = OCC.SLAB; this.item[i] = 0; this.emit('slam', w.x, w.y, 1); const b = this.bombAt(w.x, w.y); if (b) b.gone = true; for (const p of this.players) if (p.alive && p.air <= 0 && near(p, w, 0.6)) { p.shield = 0; this.kill(p, -1, 'crush'); } this.bombs = this.bombs.filter(b => !b.gone); }
      if (w.k === 'fire' || w.k === 'laser') this.flames.push({ x: w.x, y: w.y, t0: this.t, t1: this.t + 0.4, o: -1, team: -1, k: 9, dx: 0, dy: 0 });
    }
    this.warns = this.warns.filter(w => !w.done);
    for (const y of this.lay.rails) { const r = this.train(y); if (r.b == null) continue; for (const p of this.players) if (p.alive && p.air <= 0 && Math.abs(p.y - y) < 0.72 && p.x > r.a - 0.3 && p.x < r.b + 0.3) this.hurt(p, -1, 'train', { dx: r.dir, dy: 0 }); for (const f of this.foes) if (f.type !== 'boss' && f.type !== 'wisp' && Math.abs(f.y - y) < 0.6 && f.x > r.a && f.x < r.b && f.inv <= this.t) { f.hp = 0; this.emit('foehit', f.id, f.type, f.x, f.y, 0, r.dir, 0); } }
    if (this.phase !== 'play') return; const regrow = this.md.respawn && !this.level, gap = this.lay.drops || (regrow ? 1.6 : 0); if (gap && (this.dropT -= DT) <= 0) { this.dropT = gap; let n = 0; for (const o of this.occ) n += o === OCC.CRATE; if (n < this.crates0 * (regrow ? 0.6 : 0.8)) this.#drop(); }
  }
  #randomFree(ok = () => true) { for (let k = 0; k < 40; k++) { const x = 1 + Math.floor(this.rand() * (this.W - 2)), y = 1 + Math.floor(this.rand() * (this.H - 2)), f = this.fl(x, y); if (this.freeFloor(x, y) && f !== FL.RAIL && f !== FL.PAD && f !== FL.JUMP && !(f === FL.GA || f === FL.GB) && !this.item[this.i(x, y)] && !this.warns.some(w => w.x === x && w.y === y) && ok(x, y)) return [x, y]; } return null; }
  #drop() { const c = this.#randomFree((x, y) => !this.lay.spawns.some(s => Math.abs(s[0] - x) + Math.abs(s[1] - y) < 2) && !(this.zone && Math.abs(x - this.zone.x) < 2 && Math.abs(y - this.zone.y) < 2)); if (c) this.warn([c], 1.3, 'crate'); }
  #scatter(x, y, loot) { const spots = []; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const c = x + a, d = y + b; if (this.at(c, d) === 0 && this.freeFloor(c, d) && !this.item[this.i(c, d)] && c > 0 && d > 0 && c < this.W - 1 && d < this.H - 1) spots.push([Math.hypot(a, b) + this.rand() * 1.5, this.i(c, d)]); } spots.sort((p, q) => p[0] - q[0]); loot.forEach((k, n) => { if (spots[n]) this.item[spots[n][1]] = k; }); if (loot.length) this.emit('loot', x, y); }

  // ---- objectives ----
  #end(winner) { this.winner = winner; this.phase = 'end'; this.phaseT = 10; this.emit('end', winner); }
  #rules() {
    const md = this.md, alive = this.players.filter(p => p.on && p.alive), mode = this.cfg.mode;
    if (this.level) return this.#campaign(alive);
    if (md.rounds) {
      const late = this.time - md.time; if (late > 0 && this.slab < this.spiral.length) { const due = Math.floor(late / 0.34); while (this.slab <= due && this.slab < this.spiral.length) { const [x, y] = this.spiral[this.slab++]; if (this.at(x, y) !== OCC.SOLID) this.warn([[x, y]], 1.4, 'slab'); } }
      const teams = new Set(alive.map(p => p.team)); if (teams.size > 1) { this.endT = 0; return; } if ((this.endT += DT) < 0.8) return; const w = teams.size ? [...teams][0] : -1; if (w >= 0) this.wins[w]++; this.emit('win', w); if (w >= 0 && this.wins[w] >= (this.cfg.rounds || 3)) return this.#end(w); this.winner = w; this.phase = 'over'; this.phaseT = 3.4; return;
    }
    if (mode === 'heist') { if ((this.chipT -= DT) <= 0) { this.chipT = 1.5; let n = 0; for (const i of this.item) n += i === IT.CHIP; if (n < 10) { const c = this.#randomFree(); if (c) { this.item[this.i(...c)] = IT.CHIP; this.emit('chip', ...c); } } } }
    if (mode === 'uplink') {
      if ((this.zoneT -= DT) <= 0) { this.zoneT = 24; const o = this.zones.filter(z => !this.zone || z[0] !== this.zone.x || z[1] !== this.zone.y), z = this.zone ? o[Math.floor(this.rand() * o.length)] : this.zones[0]; this.zone = { x: z[0], y: z[1], own: -1 }; this.emit('zone', z[0], z[1]); }
      const z = this.zone, inside = new Set(alive.filter(p => near(p, z, 2.5)).map(p => p.team)); z.own = inside.size === 1 ? [...inside][0] : inside.size ? 2 : -1; if (z.own === 0 || z.own === 1) this.score[z.own] = Math.min(md.target, this.score[z.own] + DT);
    }
    const n = md.teams ? 2 : 8; let best = 0, tie = false; for (let i = 1; i < n; i++) if (this.score[i] > this.score[best]) best = i; for (let i = 0; i < n; i++) if (i !== best && this.score[i] === this.score[best]) tie = true;
    if (this.score[best] >= md.target) return this.#end(best); if (this.time >= md.time && !tie) return this.#end(best); if (this.time >= md.time + 60) return this.#end(-1);
  }
  #campaign(alive) {
    const lv = this.level, x = this.exit; let done = false; if (!alive.length && !this.players.some(p => p.on && p.respawn > 0)) { if ((this.endT += DT) > 1) this.#end(-2); return; }
    if (lv.goal === 'clear') { done = !this.foes.length; this.need = 0; } if (lv.goal === 'shards' || lv.goal === 'nodes') done = this.left >= this.need; if (lv.goal === 'boss') { if (!this.foes.some(f => f.type === 'boss')) { if ((this.endT += DT) > 1.6) this.#end(0); return; } }
    if (lv.goal === 'survive') { done = this.time >= lv.n; if (!done && (this.waveT -= DT) <= 0 && this.foes.length < 9 + this.players.length) { this.waveT = Math.max(2.6, 5.5 - this.time * 0.035); const c = this.#randomFree((a, b) => alive.every(p => Math.hypot(p.x - a, p.y - b) > 5)); if (c) { const f = spawnFoe(this, lv.waves[Math.floor(this.rand() * lv.waves.length)], ...c); f.stun = 1; this.emit('foespawn', f.x, f.y); } } }
    if (done && !x.open) { x.open = true; this.emit('exit', x.x, x.y); if (this.at(x.x, x.y)) this.occ[this.i(x.x, x.y)] = 0; } if (x.open && alive.some(p => near(p, x, 0.45))) this.#end(0);
  }
  stars() { return this.winner === 0 ? 1 + (this.lostLife ? 0 : 1) + (this.time <= (this.level.goal === 'survive' ? this.level.n + 25 : this.level.par) ? 1 : 0) : 0; }
}

export const card = a => (Math.abs(Math.cos(a)) >= Math.abs(Math.sin(a)) ? [Math.sign(Math.cos(a)) || 1, 0] : [0, Math.sign(Math.sin(a)) || 1]);

// Tiles hit by a bomb at x,y: { x, y, d: delay in seconds, k: direction index (4 = centre), e: end of the arm }.
export function rays(w, x, y, range, pierce, nova) {
  const out = [{ x, y, d: 0, k: 4 }], stop = o => o === OCC.SOLID || o === OCC.SLAB;
  if (nova) { const seen = new Set([w.i(x, y)]); let q = [[x, y]]; for (let n = 1; n <= 3; n++) { const next = []; for (const [a, b] of q) DIRS.forEach(([dx, dy], k) => { const c = a + dx, d = b + dy, i = w.i(c, d), o = w.at(c, d); if (seen.has(i) || stop(o) || w.gateUp(w.fl(c, d))) return; seen.add(i); out.push({ x: c, y: d, d: n * 0.045, k, e: n === 3 || o !== 0 }); if (o === 0) next.push([c, d]); }); q = next; } return out; }
  DIRS.forEach(([dx, dy], k) => { for (let n = 1; n <= range; n++) { const a = x + dx * n, b = y + dy * n, o = w.at(a, b); if (stop(o) || w.gateUp(w.fl(a, b))) { const l = out[out.length - 1]; if (l.k === k) l.e = true; break; } out.push({ x: a, y: b, d: n * STEP, k, e: n === range || (o !== 0 && !(pierce && o === OCC.CRATE)) }); if (o !== 0 && !(pierce && o === OCC.CRATE)) break; } });
  return out;
}
function spiral(W, H) { const o = []; let a = 1, b = 1, c = W - 2, d = H - 2; while (d >= b && c >= a) { for (let x = a; x <= c; x++) o.push([x, b]); for (let y = b + 1; y <= d; y++) o.push([c, y]); if (d > b) for (let x = c - 1; x >= a; x--) o.push([x, d]); if (c > a) for (let y = d - 1; y > b; y--) o.push([a, y]); a++; b++; c--; d--; } return o; }

// ---- movement: shared by the host and by client prediction ----
export function move(w, p, inp, dt) {
  let mx = inp.mx, my = inp.my; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } const pressA = inp.a && !(p.held & 2); p.held = (inp.b ? 1 : 0) | (inp.a ? 2 : 0); p.cd = Math.max(0, p.cd - dt);
  if (p.ghost) { ghost(w, p, mx, my, dt); return; } if (!p.alive) return;
  if (p.air > 0) { p.air -= dt; p.x += p.jx * dt; p.y += p.jy * dt; if (p.air <= 0) { p.air = 0; p.x = Math.round(p.x); p.y = Math.round(p.y); p.vx = p.jx * 0.4; p.vy = p.jy * 0.4; } return; }
  if (p.frozen > 0) { p.frozen = Math.max(0, p.frozen - dt); mx = my = 0; } if (p.curse === 1) { mx = -mx; my = -my; }
  if (mx || my) p.face = Math.atan2(my, mx);
  if (pressA && p.run === 'vex' && p.cd <= 0 && p.frozen <= 0) { p.dash = 0.19; p.cd = RUNNERS.vex.cd; const [dx, dy] = card(p.face); p.jx = dx * 17; p.jy = dy * 17; }
  const x = Math.round(p.x), y = Math.round(p.y), f = w.fl(x, y), ice = f === FL.ICE, sp = speedOf(p); let dx, dy;
  if (p.dash > 0) { p.dash -= dt; dx = p.jx * dt; dy = p.jy * dt; p.vx = p.jx * 0.3; p.vy = p.jy * 0.3; if (p.dash <= 0) p.dash = 0; }
  else {
    const acc = (ice || p.frozen > 0 ? 7 : 48) * dt, tx = mx * sp - p.vx, ty = my * sp - p.vy, d = Math.hypot(tx, ty), k = d > acc ? acc / d : 1; p.vx += tx * k; p.vy += ty * k; let bx = 0, by = 0;
    if (f >= FL.U && f <= FL.L) { bx = DIRS[f - FL.U][0] * 1.7; by = DIRS[f - FL.U][1] * 1.7; }
    for (const b of w.bombs) if (b.k === 2 && b.f < 1.2 && b.air <= 0) { const gx = b.x - p.x, gy = b.y - p.y, g = Math.hypot(gx, gy); if (g < 3.6 && g > 0.35) { const s = 3.1 * (1.2 - g / 4.4); bx += (gx / g) * s; by += (gy / g) * s; } }
    p.kx *= Math.exp(-6 * dt); p.ky *= Math.exp(-6 * dt); if (Math.hypot(p.kx, p.ky) < 0.3) p.kx = p.ky = 0; dx = (p.vx + bx + p.kx) * dt; dy = (p.vy + by + p.ky) * dt;
  }
  const hitX = dx && slideAxis(w, p, dx, 0), hitY = dy && slideAxis(w, p, 0, dy);
  if (p.dash <= 0) { if (hitX) { p.vx = 0; p.kx = 0; if (Math.abs(mx) > Math.abs(my) * 1.5) assist(w, p, Math.sign(mx), 0, sp * dt); } if (hitY) { p.vy = 0; p.ky = 0; if (Math.abs(my) > Math.abs(mx) * 1.5) assist(w, p, 0, Math.sign(my), sp * dt); } } else if (hitX || hitY) p.dash = 0;
  const cx = Math.round(p.x), cy = Math.round(p.y), g = w.fl(cx, cy);
  if (g !== FL.PAD && g !== FL.JUMP) p.lock = 0; else if (!p.lock && Math.abs(p.x - cx) < 0.3 && Math.abs(p.y - cy) < 0.3) {
    if (g === FL.PAD) { const a = w.W - 1 - cx, b = w.H - 1 - cy; if (!w.blocked(a, b) && !w.bombAt(a, b) && w.roomy(a, b)) { p.x = a; p.y = b; p.lock = 1; } }
    else { const [ax, ay] = card(p.face); for (const n of [4, 3, 5, 2]) { const a = cx + ax * n, b = cy + ay * n; if (a < 1 || b < 1 || a > w.W - 2 || b > w.H - 2 || !w.freeFloor(a, b) || !w.roomy(a, b)) continue; p.air = 0.5; p.x = cx; p.y = cy; p.jx = (ax * n) / 0.5; p.jy = (ay * n) / 0.5; p.lock = 1; p.dash = 0; break; } }
  }
}
function ghost(w, p, mx, my, dt) {
  const s = 6 * dt, W = w.W - 1, H = w.H - 1, onY = p.y <= 0.001 || p.y >= H - 0.001, onX = p.x <= 0.001 || p.x >= W - 0.001; if (!onX && !onY) { p.y = 0; return; }
  if (onY && (Math.abs(mx) >= Math.abs(my) || !onX)) p.x = clamp(p.x + mx * s, 0, W); else if (onX) p.y = clamp(p.y + my * s, 0, H); p.vx = mx * 6; p.vy = my * 6;
  p.face = Math.atan2(p.y <= 0.001 ? 1 : p.y >= H - 0.001 ? -1 : 0, p.x <= 0.001 ? 1 : p.x >= W - 0.001 ? -1 : 0);
}
// 1 = wall, 2 = bomb. A tile the runner already stands in never blocks, so you can step off your own bomb.
function wall(w, p, x, y) { if (Math.round(p.x) === x && Math.round(p.y) === y) return 0; if (w.blocked(x, y)) return 1; if (p.dash <= 0 && w.bombAt(x, y)) return 2; return w.fl(x, y) === FL.PIT && p.dash <= 0 && Math.hypot(p.kx, p.ky) < 2 ? 1 : 0; }
function slideAxis(w, p, dx, dy) {
  const h = HW, a = dx ? 'x' : 'y', o = dx ? 'y' : 'x', d = dx || dy, s = Math.sign(d), to = p[a] + d, lead = Math.round(to + s * h), lo = Math.round(p[o] - h + 0.001), hi = Math.round(p[o] + h - 0.001); let hit = 0;
  if (lead === Math.round(p[a] + s * h) && lead === Math.round(p[a])) { p[a] = to; return 0; }
  for (let k = lo; k <= hi; k++) { const x = dx ? lead : k, y = dx ? k : lead, t = wall(w, p, x, y); if (!t) continue; hit = Math.max(hit, t); if (t === 2 && w.auth && p.kick && k === Math.round(p[o])) { const b = w.bombAt(x, y); if (b && w.kick(b, dx ? s : 0, dy ? s : 0)) { w.emit('kick', p.id, x, y); hit = 0; } } }
  if (!hit) { p[a] = to; return 0; } const edge = lead - s * (0.5 + h); if (s > 0 ? edge > p[a] : edge < p[a]) p[a] = edge; return hit; // never pushed back out, only stopped
}
// Pushing against a corner steers into the open lane next to it.
function assist(w, p, sx, sy, step) { const x = Math.round(p.x), y = Math.round(p.y); if (wall(w, p, x + sx, y + sy)) { const o = sx ? 'y' : 'x', d = p[o] - Math.round(p[o]); if (Math.abs(d) < 0.22) return; const s = Math.sign(d); if (sx ? wall(w, p, x + sx, y + s) || wall(w, p, x, y + s) : wall(w, p, x + s, y + sy) || wall(w, p, x + s, y)) return; sx ? slideAxis(w, p, 0, s * step) : slideAxis(w, p, s * step, 0); return; } if (sx) { const d = y - p.y; slideAxis(w, p, 0, clamp(d, -step, step)); } else { const d = x - p.x; slideAxis(w, p, clamp(d, -step, step), 0); } }
export { CAMPAIGN, ARENAS, RUNNER_KEYS, FOES };
