// The match. The host steps it at 60 Hz; clients hold a copy that snapshots write into.
import { B, CREEPS, T, UPS, price, statsOf } from './data.js';
import { getMap, groundBelow, onPath, sOfX, trace } from './maps.js';
import { DT, HH, HW, arrows, canAct, move } from './move.js';
import { KITS, attack } from './kits.js';
import { clamp, sign } from './util.js';
export { DT };

const r2 = v => Math.round(v * 100) / 100;
export function newHero(id, team, hero, mods = {}) {
  const p = { kind: 'hero', id, team, hero, next: hero, up: new Array(12).fill(0), coin: T.coin0, earned: T.coin0, kills: 0, deaths: 0, assists: 0, dealt: 0, healed: 0, streak: 0, alive: true, wait: 0, hpMul: team === 1 ? mods.foe || 1 : 1, r: HW, h: HH, hits: {}, hist: [] };
  p.s = statsOf(hero, p.up, p.hpMul); return Object.assign(p, fresh(p));
}
const fresh = p => ({ x: 0, y: 0, vx: 0, vy: 0, face: p.team ? -1 : 1, on: 1, jl: 0, jc: 0, jb: 0, co: 0, jn: 0, pd: 0, fuel: p.s.fuel, dt: 0, dk: 0, dvx: 0, dvy: 0, drop: 0, kn: 0, pb: 0, thr: 0, land: 0, cx: 1, cy: 0, stun: 0, slow: 0, slowK: 0, silence: 0, inv: 1.2, cloak: 0, over: 0, shield: 0, shieldT: 0, qcd: p.qcd > 0 ? p.qcd : 0, ecd: p.ecd > 0 ? p.ecd : 0, acd: 0, flash: 0, rec: 0, burn: 0, burnT: 0, burnBy: -1, hp: p.s.hp, max: p.s.hp, ax: 1, ay: 0, an: 0, quiet: 9, leap: 0, mag: p.s.aMag || 0, rl: 0, chg: 0, idle: 0, cb: 0, lk: null, lkT: 0, dgT: 0 });

export class Sim {
  // cfg: { map, seed, players: [{ team, hero }], mods }
  constructor(cfg, host = true) {
    this.cfg = cfg; this.host = host; const mods = (this.mods = cfg.mods || {}), m = (this.map = getMap(cfg.map)); this.grav = mods.grav || 1; this.t = 0; this.phase = 'ready'; this.phaseT = 4; this.winner = -1; this.events = []; this.nid = 1; this.wave = 0; this.waveT = T.firstWave;
    this.heroes = cfg.players.map((p, i) => newHero(i, p.team, p.hero, mods)); this.heroes.forEach(p => this.place(p)); this.creeps = []; this.shots = []; this.areas = []; this.walls = []; this.late = []; this.lead = 0;
    this.builds = m.turrets.map((t, i) => ({ kind: 'turret', id: i, team: t.team, lane: t.lane, inner: t.inner, x: t.x, y: t.y, r: T.turret.r, h: T.turret.h, hp: T.turret.hp * (t.inner ? 1 : T.outer), max: T.turret.hp * (t.inner ? 1 : T.outer), alive: true, cd: 0, ax: t.team ? -1 : 1, ay: 0, open: 0, tgt: -1 }));
    for (const team of [0, 1]) { const b = m.base[team], hp = Math.round(T.core.hp * (team && mods.boss ? 1.5 : 1)); this.builds.push({ kind: 'core', id: this.builds.length, team, lane: -1, x: b.x, y: b.y, r: T.core.r, h: T.core.h, hp, max: hp, alive: true, cd: 0, ax: team ? -1 : 1, ay: 0, open: 0, tgt: -1, pat: 0 }); }
    this.cores = this.builds.slice(-2); this.press = { at: T.press.first, on: false, own: -1, v: 0, x: m.press.x, y: m.press.y }; this.items = [...m.packs.map(p => ({ k: 'pack', ...p, t: 6 })), ...m.purses.map(p => ({ k: 'purse', ...p, t: 20 }))]; this.camps = m.camps.map(c => ({ ...c, t: 25, id: 0 }));
  }
  ev(k, o) { this.events.push(o ? { k, ...o } : { k }); }
  place(p) { const b = this.map.base[p.team]; p.x = b.spawn + (p.id % 3) * 0.9 * (p.team ? -1 : 1); p.y = b.y; p.px = p.x; p.py = p.y; }
  spawn(p) { if (p.next !== p.hero && !p.up.some(Boolean)) { p.hero = p.next; } p.s = statsOf(p.hero, p.up, p.hpMul); Object.assign(p, fresh(p)); p.alive = true; p.hits = {}; p.hist = []; this.place(p); this.ev('spawn', { i: p.id }); }
  inBase(p) { const b = this.map.base[p.team]; return p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y - 1; }
  canShop(p) { return this.phase !== 'end' && (!p.alive || this.inBase(p)); }
  buy(i, n) {
    const p = this.heroes[i], u = p && UPS[p.hero][n]; if (!u || !this.canShop(p) || p.up[n] >= u.max) return false; const c = price(u, p.up[n]); if (p.coin < c) return false;
    p.coin -= c; p.up[n]++; const was = p.max; p.s = statsOf(p.hero, p.up, p.hpMul); p.max = p.s.hp; if (p.alive) p.hp += p.max - was; this.ev('buy', { i, n }); return true;
  }
  pay(p, n) { n *= this.mods.coin && p.team === 0 ? this.mods.coin : 1; p.coin += n; p.earned += n; }
  later(t, f) { this.late.push({ t, f }); }
  minutes() { return this.t / 60; }

  // ---- queries ----
  *foes(team) { for (const p of this.heroes) if (p.alive && p.team !== team) yield p; for (const c of this.creeps) if (c.alive && c.team !== team) yield c; for (const b of this.builds) if (b.alive && b.team !== team) yield b; }
  sees(team, p) { return p.kind !== 'hero' || p.cloak <= 0; }
  clear(x0, y0, x1, y1, team) { if (trace(this.map, x0, y0, x1, y1) < 1) return false; for (const g of this.walls) if (g.team !== team && (x0 - g.x) * (x1 - g.x) < 0) { const y = y0 + ((g.x - x0) / (x1 - x0)) * (y1 - y0); if (y > g.y && y < g.y + g.h) return false; } return true; }
  // Attacks go in one of eight directions; a target close to that direction is aimed at exactly.
  aim(p, d, rng, wide = 0.86) {
    const ox = p.x, oy = p.y + 1; let best = null, bs = -1; for (const t of this.foes(p.team)) {
      if (!this.sees(p.team, t)) continue; const cy = clamp(oy, t.y + 0.3, t.y + t.h * 0.75), cx = t.x, l = Math.hypot(cx - ox, cy - oy); if (l - t.r > rng) continue; const dot = l < 0.6 ? 1 : ((cx - ox) * d.x + (cy - oy) * d.y) / l; if (dot < wide) continue;
      const sc = dot * 2 + (t.kind === 'hero' ? 0.5 : 0) - l / rng; if (sc > bs && this.clear(ox, oy, cx, cy, p.team)) { bs = sc; best = { x: (cx - ox) / (l || 1), y: (cy - oy) / (l || 1), t, l }; if (l < 0.6) { best.x = d.x; best.y = d.y; } }
    } return best || { ...d, t: null, l: rng };
  }
  // The ring of a turret or core: enemies in it get shot, friends in it are safer.
  covers(b, x, y, more = 0) { return b.alive && Math.hypot(x - b.x, y + 0.9 - b.y - b.h * 0.6) <= T[b.kind].rng + more && this.clear(b.x, b.y + b.h * 0.86, x, y + 1, b.team); }
  guard(team, x, y) { for (const b of this.builds) if (b.team === team && b.alive && this.covers(b, x, y)) return b; return null; }
  escorted(b) { for (const c of this.creeps) if (c.alive && c.team === 1 - b.team && Math.abs(c.x - b.x) < 10 && Math.abs(c.y - b.y) < 6) return true; return false; }
  coreOpen(team) { for (let l = 0; l < this.map.lanes; l++) if (!this.builds.some(b => b.kind === 'turret' && b.team === team && b.lane === l && b.alive)) return true; return false; }
  // A turret only opens up once the one in front of it has fallen.
  vulnerable(b) { return b.kind === 'core' ? this.coreOpen(b.team) : !b.inner || !this.builds.some(o => o.kind === 'turret' && o.team === b.team && o.lane === b.lane && !o.inner && o.alive); }

  // ---- damage ----
  // o: kx, ky (knock), stun, slow [factor, time], silence, burn, by (kind of the source), quiet (no number)
  hurt(t, d, src = -1, o = {}) {
    if (!t.alive || this.phase === 'end') return 0; const p = src >= 0 ? this.heroes[src] : null;
    if (t.kind === 'hero') {
      if (t.inv > 0) return 0; if (src >= 0 && this.guard(t.team, t.x, t.y)) d *= T.cover; if (t.shield > 0) { const a = Math.min(t.shield, d); t.shield -= a; d -= a; if (a > 0) this.ev('block', { i: t.id }); if (t.shield <= 0) t.shieldT = Math.min(t.shieldT, 0.01); } if (!o.dot) { t.rec = 0; if (t.cloak > 0 && !o.keep) t.cloak = Math.min(t.cloak, 0.4); } t.quiet = 0;
      if (o.stun) t.stun = Math.max(t.stun, o.stun); if (o.silence) t.silence = Math.max(t.silence, o.silence); if (o.slow) { t.slowK = t.slow > 0 ? Math.max(t.slowK, o.slow[0]) : o.slow[0]; t.slow = Math.max(t.slow, o.slow[1]); } if (o.kx || o.ky) { t.vx += o.kx || 0; if (o.ky) { t.vy = Math.max(t.vy, o.ky); t.on = 0; t.jc = 0; } t.kn = 0.28; if (t.dk) { t.dk = t.dt = 0; } } if (o.burn && p) { t.burn = Math.max(t.burnT > 0 ? t.burn : 0, o.burn); t.burnT = 2.5; t.burnBy = src; }
      if (src >= 0) t.hits[src] = this.t;
    } else if (t.kind === 'turret' || t.kind === 'core') { if (!this.vulnerable(t)) { this.ev('ping', { x: r2(t.x), y: r2(t.y + 2), b: t.id }); return 0; } if (this.t < T.sudden && !this.escorted(t)) d *= T.armour; if (o.by === 'creep') d *= o.vsBuild || 1; } else { if (o.kx) t.push = clamp((t.push || 0) + o.kx * 0.35, -6, 6) / (t.type === 'titan' ? 6 : t.type === 'siege' ? 2.5 : 1); if (o.ky > 6 && t.type !== 'titan') t.hopV = 7; if (o.stun) t.stun = Math.max(t.stun || 0, o.stun); if (o.slow) t.slow = Math.max(t.slow || 0, o.slow[1]); if (o.burn && p) { t.burn = o.burn; t.burnT = 2.5; t.burnBy = src; } if (src >= 0) t.mad = src; }
    if (d <= 0) return 0; const real = Math.min(d, t.hp); t.hp -= d; t.flash = 0.1; if (p) p.dealt += real; this.ev('hit', { x: r2(t.x), y: r2(t.y + t.h * 0.6), d: Math.round(d), s: src, t: t.kind === 'hero' ? t.id : -1, q: t.kind[0], n: t.id, c: o.dot ? 1 : 0, ...(o.crit ? { k2: 1 } : {}) });
    if (p && o.steal && t.kind !== 'turret' && t.kind !== 'core') this.heal(p, real * o.steal, src); if (t.hp <= 0) this.die(t, src, o); return real;
  }
  heal(t, n, src = -1) { if (!t.alive || t.hp >= t.max) return 0; const g = Math.min(n, t.max - t.hp); t.hp += g; t.hb = (t.hb || 0) + g; if (src >= 0 && src !== t.id) this.heroes[src].healed += g; if (t.hb >= 8) { this.ev('heal', { x: r2(t.x), y: r2(t.y + 1.6), d: Math.round(t.hb), i: t.kind === 'hero' ? t.id : -1 }); t.hb = 0; } return g; }
  // Damage in a circle around a point.
  blast(x, y, r, d, src, team, o = {}) {
    for (const t of [...this.foes(team)]) { const cx = clamp(x, t.x - t.r, t.x + t.r), cy = clamp(y, t.y, t.y + t.h), l = Math.hypot(cx - x, cy - y); if (l > r) continue; if (o.los !== false && !this.clear(x, y + 0.15, t.x, t.y + t.h * 0.5, team)) continue; const k = o.flat ? 1 : 1 - 0.4 * (l / r), a = Math.atan2(t.y + t.h / 2 - y, t.x - x), kn = o.knock || 0; this.hurt(t, d * k, src, { ...o, kx: kn ? Math.cos(a) * kn : 0, ky: kn ? Math.max(4, Math.sin(a) * kn * 0.8) : 0 }); }
  }
  die(t, src, o = {}) {
    t.hp = 0; t.alive = false; const p = src >= 0 ? this.heroes[src] : null, at = { x: r2(t.x), y: r2(t.y) };
    if (t.kind === 'hero') {
      t.deaths++; const by = p || this.heroes[Object.entries(t.hits).filter(e => this.t - e[1] < 8).sort((a, b) => b[1] - a[1])[0]?.[0]] || null, worth = T.kill + Math.min(60, t.streak * 15) + clamp((t.earned - 400) * 0.03, 0, 50); t.streak = 0; t.wait = Math.min(T.respawnMax, T.respawn0 + this.minutes() * T.respawnGrow); t.rec = 0; const help = [];
      if (by) { by.kills++; by.streak++; this.pay(by, worth); if (by.hero === 'needle') by.qcd *= 1 - by.s.qReset; for (const k in t.hits) if (+k !== by.id && this.t - t.hits[k] < 8) { this.heroes[k].assists++; this.pay(this.heroes[k], worth * 0.5); help.push(+k); } } this.ev('kill', { ...at, i: t.id, s: by ? by.id : -1, h: help, by: o.by || '', n: by ? by.streak : 0 });
    } else if (t.kind === 'creep') { const c = CREEPS[t.type]; if (t.type === 'camp') { const k = this.camps.find(q => q.id === t.id); if (k) { k.id = 0; k.t = 42; } if (p) { this.pay(p, c.coin); this.heal(p, c.heal, src); } } else for (const q of this.heroes) if (q.team !== t.team && q.alive) { if (q === p) this.pay(q, c.coin); else if (Math.abs(q.x - t.x) < T.near && Math.abs(q.y - t.y) < 9) this.pay(q, c.coin * 0.4); } this.ev('pop', { ...at, c: t.type, team: t.team, s: src, id: t.id, coin: p ? c.coin : 0 }); }
    else { for (const q of this.heroes) if (q.team !== t.team) this.pay(q, T.turretCoin); this.ev('fall', { ...at, b: t.id }); if (t.kind === 'core') this.finish(1 - t.team); }
  }
  finish(team) { if (this.phase === 'end') return; this.winner = team; this.phase = 'end'; this.phaseT = 9; this.ev('end', { team }); }

  shoot(o) { o.id = this.nid = (this.nid % 65000) + 1; o.life ??= 4; o.hit = new Set(); this.shots.push(o); return o; }

  // ---- one tick ----
  step(inp) {
    const dt = DT, w = this; if (w.phase === 'ready') { w.phaseT -= dt; if (w.phaseT <= 0) { w.phase = 'play'; w.ev('go'); } for (const p of w.heroes) { const b = w.map.base[p.team], ox = p.x; move(w, p, (inp[p.id] || 0) & ~(B.Q | B.E), dt); if (p.x < b.x0 || p.x > b.x1) { p.x = ox; p.vx = 0; } p.ecd = p.qcd = 0; } return; }
    if (w.phase === 'end') { w.phaseT -= dt; for (const p of w.heroes) move(w, p, 0, dt); return; }
    w.t += dt; for (const l of w.late) l.t -= dt; for (const l of w.late.filter(l => l.t <= 0)) l.f(); w.late = w.late.filter(l => l.t > 0);
    for (const p of w.heroes) this.#hero(p, inp[p.id] || 0, dt); this.#waves(dt); for (const c of w.creeps) if (c.alive) this.#creep(c, dt); for (const b of w.builds) if (b.alive) this.#build(b, dt); this.#shots(dt); this.#areas(dt); this.#extras(dt);
    if (w.creeps.some(c => !c.alive)) w.creeps = w.creeps.filter(c => c.alive); if (w.walls.length) w.walls = w.walls.filter(g => (g.t -= dt) > 0);
    if (w.mods.hold && w.t >= w.mods.hold) w.finish(0);
  }
  #hero(p, b, dt) {
    if (p.flash > 0) p.flash -= 0; this.pay(p, T.coinRate * dt); if (!p.alive) { p.wait -= dt; if (p.wait <= 0) this.spawn(p); return; } const s = p.s; p.quiet += dt;
    if (p.burnT > 0) { p.burnT -= dt; p.bt = (p.bt || 0) + dt; if (p.bt > 0.5) { p.bt -= 0.5; this.hurt(p, p.burn * 0.5, p.burnBy, { dot: 1, by: 'burn' }); if (!p.alive) return; } } this.heal(p, s.regen * dt); if (this.inBase(p)) this.heal(p, p.max * 0.22 * dt); else if (p.quiet > 2.5 && this.guard(p.team, p.x, p.y)) this.heal(p, p.max * T.rest * dt);
    if (p.hero === 'kino') { p.ht = (p.ht || 0) + dt; if (p.ht >= 0.1) { p.ht = 0; p.hist.push({ x: p.x, y: p.y, hp: p.hp }); if (p.hist.length > 30) p.hist.shift(); } }
    p.idle += dt; const air = !p.on, had = p.shield > 0, over = p.leap, cast = move(this, p, b, dt), kit = KITS[p.hero]; if (had && p.shield <= 0) kit.unshield?.(this, p);
    if (s.land && air && p.on && p.land > 15 && !over) { this.blast(p.x, p.y + 0.3, 2.2, s.land * Math.min(1.5, p.land / 19), p.id, p.team, { by: 'a', knock: 5, flat: 1 }); this.ev('thud', { i: p.id, x: r2(p.x), y: r2(p.y) }); } if (air && p.on) p.land = 0;
    if (p.dk === 3) p.leap = 1; if (over && p.dk !== 3) { p.leap = 0; p.dk = p.dt = 0; kit.slam?.(this, p); } if (cast & 3) p.rams = new Set(); if (p.dt > 0 && p.dk < 3 && p.dk > 0) kit.ram?.(this, p);
    if (cast & 1) { this.ev('cast', { i: p.id, a: 1, x: r2(p.x), y: r2(p.y), dx: r2(p.cx), dy: r2(p.cy) }); kit.q?.(this, p); } if (cast & 2) { this.ev('cast', { i: p.id, a: 2, x: r2(p.x), y: r2(p.y), dx: r2(p.cx), dy: r2(p.cy) }); kit.e?.(this, p); }
    const d = arrows(b); if (d) { p.ax = d.x; p.ay = d.y; if (d.x && p.dt <= 0) p.face = sign(d.x); if (!s.aChg && canAct(p) && p.acd <= 0 && p.rl <= 0) { if (p.idle > 1.5) p.cb = 0; attack(this, p, d); p.cb++; p.acd = s.aRate / (1 + s.aHaste + (p.over > 0 ? s.eHaste || 0 : 0)); p.an = (p.an + 1) & 255; p.rec = 0; p.idle = 0; if (s.aMag && p.over <= 0 && --p.mag <= 0) { p.rl = s.aReload; this.ev('reload', { i: p.id }); } } }
    if (s.aMag && ((p.mag <= 0 && p.rl <= 0) || (p.idle > 1.2 && p.mag < s.aMag) || p.over > 0)) { p.mag = s.aMag; p.rl = 0; } if (!d) { p.lkT = 0; p.lk = null; }
    if (s.aChg) this.#charge(p, d, dt);
    if (p.rec >= T.recall) { p.rec = 0; this.ev('recall', { i: p.id, x: r2(p.x), y: r2(p.y) }); this.place(p); p.vx = p.vy = 0; p.on = 1; this.ev('spawn', { i: p.id }); }
  }

  // Hold to charge, release to fire. Letting go of a diagonal one key at a time still fires diagonally.
  #charge(p, d, dt) {
    const s = p.s; p.dgT -= dt; if (d) { if (d.x && d.y) { p.dg = d; p.dgT = 0.09; } p.idle = 0; if (!canAct(p)) p.chg = 0; else if (p.acd <= 0) { const was = p.chg; p.chg = Math.min(1, p.chg + dt / s.aChg); p.rec = 0; if (p.chg === 1 && was < 1) this.ev('full', { i: p.id }); } return; }
    if (p.chg > 0 && canAct(p)) { const q = p.dgT > 0 ? p.dg : { x: p.ax, y: p.ay }; p.ax = q.x; p.ay = q.y; attack(this, p, q); p.acd = s.aRate; p.an = (p.an + 1) & 255; } p.chg = 0;
  }
  addCreep(type, team, lane, s, off = 0) {
    const c = CREEPS[type], k = type === 'camp' ? 1 + this.minutes() * 0.05 : (1 + this.minutes() * T.grow) * (this.t > T.sudden ? 1 + (this.t - T.sudden) / 55 : 1) * (team === 1 ? this.mods.unit || 1 : 1), hp = Math.round(c.hp * k); this.nid = (this.nid % 65000) + 1;
    const o = { kind: 'creep', id: this.nid, type, team, lane, s, off, dir: team ? -1 : 1, r: c.r, h: c.h, hp, max: hp, dmg: c.dmg * k, alive: true, cd: Math.random() * 0.5, stun: 0, slow: 0, burnT: 0, hop: 0, hopV: 0, push: 0, at: 0, mad: -1, face: team ? -1 : 1, x: 0, y: 0 }; if (lane >= 0) { const q = onPath(this.map.paths[lane], s); o.x = q.x; o.y = q.y; } this.creeps.push(o); return o;
  }
  #waves(dt) {
    if ((this.waveT -= dt) > 0) return; this.waveT = T.wave; this.wave++; const n = this.wave, heavy = this.mods.heavy || this.t > T.sudden, kinds = ['grunt', 'grunt', 'grunt', 'gunner']; if (n % 3 === 0 || heavy) kinds.push('siege'); if (n > 12) kinds.unshift('grunt');
    for (const team of [0, 1]) { const list = [...kinds]; if (this.mods.hold && team === 1) list.unshift('grunt', ...(n > 6 ? ['siege'] : [])); for (let lane = 0; lane < this.map.lanes; lane++) { const len = this.map.paths[lane].len; list.forEach((k, i) => { const s = 5 - i * 1.5; this.addCreep(k, team, lane, team ? len - s : s, i); }); } } this.ev('wave', { n });
  }
  // Nearest enemy a unit or building may shoot at. Units first, then heroes, then buildings.
  near(e, rng, first = 'creep') {
    let best = null, bs = 1e9; for (const t of this.foes(e.team)) { if (t.kind === 'hero' && (t.cloak > 0 || t.inv > 0)) continue; if (t.type === 'camp') continue; if ((t.kind === 'turret' || t.kind === 'core') && !this.vulnerable(t)) continue; const l = Math.max(0, Math.abs(t.x - e.x) - t.r) + Math.max(0, Math.abs(t.y + t.h / 2 - e.y - e.h / 2) - t.h / 2) * 0.8; if (l > rng) continue; const sc = l + (t.kind === first ? 0 : t.kind === 'hero' ? (e.mad === t.id ? -20 : 6) : 12); if (sc < bs && this.clear(e.x, e.y + e.h * 0.8, t.x, t.y + t.h * 0.6, e.team)) { bs = sc; best = t; } } return best;
  }
  #creep(c, dt) {
    const k = CREEPS[c.type]; c.cd -= dt; if (c.flash > 0) c.flash -= dt; if (c.at > 0) c.at -= dt; if (c.hopV || c.hop > 0) { c.hop += c.hopV * dt; c.hopV -= 30 * dt; if (c.hop <= 0) c.hop = c.hopV = 0; } if (c.burnT > 0) { c.burnT -= dt; c.bt = (c.bt || 0) + dt; if (c.bt > 0.5) { c.bt -= 0.5; this.hurt(c, c.burn * 0.5, c.burnBy, { dot: 1 }); if (!c.alive) return; } } if (c.slow > 0) c.slow -= dt; if (c.stun > 0) { c.stun -= dt; }
    if (c.type === 'camp') { if (c.stun > 0) return; let t = null, bl = k.rng + 1; for (const p of this.heroes) { const l = Math.hypot(p.x - c.x, p.y - c.y); if (p.alive && p.cloak <= 0 && l < bl) { bl = l; t = p; } } if (t && c.mad >= 0) { c.face = sign(t.x - c.x); if (c.cd <= 0) { c.cd = k.rate; c.at = 0.3; this.hurt(t, c.dmg, -1, { by: 'camp' }); } } else if (c.mad < 0 || !t) { c.hp = Math.min(c.max, c.hp + 25 * dt); if (c.hp >= c.max) c.mad = -1; } return; }
    const path = this.map.paths[c.lane]; if (c.push) { c.s += c.push * dt * 3; c.push *= Math.exp(-8 * dt); if (Math.abs(c.push) < 0.05) c.push = 0; }
    c.scan = (c.scan || 0) - dt; if (c.scan <= 0 || (c.tg && !c.tg.alive)) { c.scan = 0.18; c.tg = this.near(c, k.rng); if (this.t % 6 < 0.2) c.mad = -1; } const t = c.tg; let go = c.stun <= 0 && c.hop <= 0;
    if (t && go) { go = false; c.face = sign(t.x - c.x); if (c.cd <= 0) { c.cd = k.rate; c.at = 0.3; const o = { by: 'creep', vsBuild: k.vsBuild || 1 }; if (k.shot) { const dx = t.x - c.x, dy = t.y + t.h * 0.5 - c.y - c.h * 0.7, l = Math.hypot(dx, dy) || 1, v = c.type === 'siege' ? 13 : 16; this.shoot({ k: c.type === 'siege' ? 'shell' : 'pellet', team: c.team, own: -1, x: c.x, y: c.y + c.h * 0.7, vx: (dx / l) * v, vy: (dy / l) * v, r: 0.2, dmg: c.dmg, rng: k.rng + 3, o }); } else if (c.type === 'titan') { this.blast(c.x + c.face * 2, c.y + 1, 2.6, c.dmg, -1, c.team, { ...o, knock: 8 }); this.ev('stomp', { x: r2(c.x + c.face * 2), y: r2(c.y) }); } else this.hurt(t, c.dmg, -1, o); } }
    if (go) { let block = false; for (const o of this.creeps) if (o !== c && o.alive && o.team === c.team && o.lane === c.lane && (o.s - c.s) * c.dir > 0 && (o.s - c.s) * c.dir < (o.r + c.r) * 0.8 && o.tg) { block = true; break; } for (const g of this.walls) if (g.team !== c.team && (g.x - c.x) * c.dir > 0 && Math.abs(g.x - c.x) < 0.9 && c.y < g.y + g.h && c.y + c.h > g.y) block = true; c.go = !block; if (!block) { c.s += c.dir * k.spd * (c.slow > 0 ? 0.6 : 1) * dt; c.face = c.dir; } } else c.go = false;
    c.s = clamp(c.s, 0, path.len); const q = onPath(path, c.s); c.x = q.x; c.y = q.y + c.hop;
  }
  #build(b, dt) {
    const k = T[b.kind]; b.cd -= dt; b.mad = Math.max(0, (b.mad || 0) - dt); if (b.flash > 0) b.flash -= dt; b.scan = (b.scan || 0) - dt; b.open = this.vulnerable(b) ? (this.t > T.sudden || this.escorted(b) ? 2 : 1) : 0;
    if (b.scan <= 0) { b.scan = 0.15; const old = b.tg; b.tg = old && old.alive && old.kind !== 'hero' && Math.abs(old.x - b.x) < k.rng ? old : this.near(b, k.rng); // a hero who hits another hero under the turret becomes the target
      const at = p => p.alive && p.team !== b.team && p.cloak <= 0 && p.inv <= 0 && this.covers(b, p.x, p.y); if (b.tg?.kind === 'hero') b.tg = null; if (old?.kind === 'hero' && at(old) && (!b.tg || b.mad > 0)) b.tg = old; if (!b.tg) { let bd = 1e9; for (const p of this.heroes) if (at(p)) { const l = Math.abs(p.x - b.x); if (l < bd) { bd = l; b.tg = p; } } }
      if (b.tg?.kind !== 'hero' || b.mad <= 0) for (const p of this.heroes) if (at(p)) for (const q of this.heroes) if (q.team === b.team && q.hits[p.id] > this.t - 1) { b.tg = p; b.mad = 2.5; } if (b.tg !== old) { b.heat = 0; if (b.tg?.kind === 'hero') { b.cd = Math.max(b.cd, T.warn); this.ev('lock', { b: b.id, i: b.tg.id }); } } b.tgt = b.tg?.kind === 'hero' ? b.tg.id : -1; }
    const t = b.tg, x = b.x, y = b.y + b.h * 0.86; if (t && t.alive) { const dx = t.x - x, dy = t.y + t.h * 0.5 - y, l = Math.hypot(dx, dy) || 1; b.ax = dx / l; b.ay = dy / l; if (b.cd <= 0) { b.cd = k.rate; b.at = 0.25; const man = t.kind === 'hero', dmg = man ? k.dmg * (1 + this.minutes() * 0.05) * (1 + T.heat * Math.min(T.hot, b.heat || 0)) : k.unit * (1 + this.minutes() * T.grow); if (man) b.heat = (b.heat || 0) + 1; this.shoot({ k: 'bolt', team: b.team, own: -1, x: x + b.ax, y: y + b.ay, vx: b.ax * 25, vy: b.ay * 25, r: 0.25, dmg, rng: k.rng + 5, o: { by: b.kind }, home: t }); this.ev('zap', { b: b.id }); } }
    // Monument: the enemy core fires patterns at anyone who comes near.
    if (b.kind === 'core' && b.team === 1 && this.mods.boss) { b.pat += dt; let near = false; for (const p of this.heroes) if (p.team === 0 && p.alive && Math.abs(p.x - b.x) < 26) near = true; if (near && b.pat > 2.6 - 1.1 * (1 - b.hp / b.max)) { b.pat = 0; const n = 14, a0 = Math.random(), mode = Math.floor(this.t / 9) % 3; for (let i = 0; i < n; i++) { const f = mode === 1 ? i * 0.06 : 0; this.later(f, () => { if (!b.alive) return; const a = mode === 2 ? Math.PI - 0.55 + (i / (n - 1)) * 1.1 : a0 + (i / n) * Math.PI * 2 * (mode === 1 ? 1.5 : 1), v = mode === 2 ? 13 : 8.5; this.shoot({ k: 'orb', team: 1, own: -1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 0.4, dmg: 34, rng: 24, o: { by: 'core' } }); }); } } }
  }
  #shots(dt) {
    for (const s of this.shots) {
      if (s.g) s.vy -= s.g * dt; if (s.home?.alive) { const dx = s.home.x - s.x, dy = s.home.y + s.home.h * 0.5 - s.y, l = Math.hypot(dx, dy) || 1, v = Math.hypot(s.vx, s.vy); s.vx += ((dx / l) * v - s.vx) * 5 * dt; s.vy += ((dy / l) * v - s.vy) * 5 * dt; } s.life -= dt;
      if (s.stuck) { if (s.on) { if (!s.on.alive) s.on = null; else { s.x = s.on.x; s.y = s.on.y + s.on.h * 0.5; } } if (s.life <= 0) { s.dead = 1; s.end?.(this, s); } continue; }
      const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt, l = Math.hypot(nx - s.x, ny - s.y); let t = trace(this.map, s.x, s.y, nx, ny); for (const g of this.walls) if (g.team !== s.team && (s.x - g.x) * (nx - g.x) <= 0 && ny > g.y && ny < g.y + g.h) { t = 0; this.ev('ping', { x: r2(g.x), y: r2(ny), b: -1 }); }
      const n = Math.max(1, Math.ceil((l * t) / 0.45)); for (let i = 1; i <= n && !s.dead && !s.stuck; i++) { const x = s.x + (nx - s.x) * t * (i / n), y = s.y + (ny - s.y) * t * (i / n); this.#touch(s, x, y); }
      if (s.dead || s.stuck) continue; s.rng -= l; if (t < 1) { s.x += (nx - s.x) * t; s.y += (ny - s.y) * t; if (s.sticky) { s.stuck = 1; s.life = s.sticky; s.vx = s.vy = 0; } else { s.dead = 1; s.end ? s.end(this, s) : this.ev('miss', { x: r2(s.x), y: r2(s.y), c: s.k }); } continue; } s.x = nx; s.y = ny; if (s.rng <= 0 || s.life <= 0) { s.dead = 1; s.end?.(this, s); }
    } if (this.shots.some(s => s.dead)) this.shots = this.shots.filter(s => !s.dead);
  }
  #touch(s, x, y) {
    if (s.heal) for (const p of this.heroes) if (p.team === s.team && p.id !== s.own && p.alive && !s.hit.has(p) && Math.abs(p.x - x) < p.r + s.r && y > p.y - s.r && y < p.y + p.h + s.r) { s.hit.add(p); this.heal(p, s.heal, s.own); }
    for (const t of this.foes(s.team)) { if (s.hit.has(t) || (s.only && t.kind !== s.only)) continue; if (Math.abs(t.x - x) > t.r + s.r || y < t.y - s.r || y > t.y + t.h + s.r) continue; s.hit.add(t); s.x = x; s.y = y; if (s.sticky) { s.stuck = 1; s.life = s.sticky; s.on = t; s.vx = s.vy = 0; return; } if (s.touch) { s.touch(this, s, t); if (s.dead) return; continue; } if (s.end && s.splash) { s.dead = 1; s.end(this, s); return; }
      const v = Math.hypot(s.vx, s.vy) || 1, kn = s.kn || 0; this.hurt(t, s.dmg, s.own, { ...s.o, kx: (s.vx / v) * kn }); if (t.kind === 'turret' || t.kind === 'core' || !s.pierce) { s.dead = 1; return; } s.pierce--; }
  }
  addArea(o) { o.id = this.nid = (this.nid % 65000) + 1; this.areas.push(o); return o; }
  #areas(dt) {
    for (const a of this.areas) { a.t -= dt; a.tick = (a.tick || 0) - dt; if (a.tick > 0) continue; a.tick = 0.25; const p = this.heroes[a.own]; if (a.k === 'mast') { for (const q of this.heroes) if (q.team === a.team && q.alive && Math.hypot(q.x - a.x, q.y + 0.8 - a.y - 1) < a.r) this.heal(q, a.v * 0.25, a.own); } if (a.k === 'spill' || a.k === 'pool') for (const t of [...this.foes(a.team)]) if (Math.abs(t.x - a.x) < a.r + t.r && t.y > a.y - 1.2 && t.y < a.y + 1.2) this.hurt(t, a.v * 0.25, a.own, { slow: a.k === 'spill' ? [p.s.qSlow, 0.5] : 0, burn: p.s.aBurn * 0.6, dot: 1, by: 'q' }); }
    if (this.areas.some(a => a.t <= 0)) this.areas = this.areas.filter(a => a.t > 0);
  }
  #extras(dt) {
    for (const i of this.items) { if (i.t > 0) { i.t -= dt; continue; } for (const p of this.heroes) if (p.alive && Math.abs(p.x - i.x) < 1 && p.y > i.y - 1 && p.y < i.y + 1.8 && (i.k === 'purse' || p.hp < p.max)) { if (i.k === 'pack') { i.t = T.pack.every; this.heal(p, p.max * T.pack.heal, p.id); } else { i.t = T.purse.every; this.pay(p, T.purse.coin); } this.ev('take', { i: p.id, c: i.k, x: r2(i.x), y: r2(i.y) }); break; } }
    for (const c of this.camps) if (!c.id && (c.t -= dt) <= 0) { const o = this.addCreep('camp', 2, -1, 0); o.x = c.x; o.y = c.y; o.face = c.x < this.map.w / 2 ? 1 : -1; c.id = o.id; }
    const q = this.press; if (!q.on) { if (this.t >= q.at) { q.on = true; q.v = 0; q.own = -1; this.ev('press'); } } else { let n = [0, 0]; for (const p of this.heroes) if (p.alive && Math.abs(p.x - q.x) < T.press.r && Math.abs(p.y - q.y) < 2.2) n[p.team]++; const own = n[0] > n[1] ? 0 : n[1] > n[0] ? 1 : -1; if (own >= 0 && !(n[0] && n[1])) { const d = own ? 1 : -1; q.v = clamp(q.v + (d * dt * (1 + 0.35 * (n[own] - 1))) / T.press.hold, -1, 1); } else if (!n[0] && !n[1]) q.v -= sign(q.v) * Math.min(Math.abs(q.v), dt * 0.05); q.own = own;
      if (Math.abs(q.v) >= 1) { const team = q.v > 0 ? 1 : 0; q.on = false; q.at = this.t + T.press.every; q.v = 0; let lane = 0, bs = -1; for (let l = 0; l < this.map.lanes; l++) { const n = this.builds.filter(b => b.team === 1 - team && b.kind === 'turret' && b.lane === l && b.alive).length, sc = 3 - n + Math.random() * 0.5; if (sc > bs) { bs = sc; lane = l; } } const path = this.map.paths[lane]; this.addCreep('titan', team, lane, clamp(sOfX(path, q.x) - (team ? -10 : 10), 0, path.len)); for (const p of this.heroes) if (p.team === team) this.pay(p, 30); this.ev('titan', { team, lane }); } }
    let l = 0; for (const b of this.builds) if (b.kind === 'turret') l += (b.team ? 1 : -1) * (1 - b.hp / b.max); for (const c of this.creeps) if (c.lane >= 0) l += ((c.x - this.map.w / 2) / this.map.w) * 0.06; this.lead = clamp(l / this.map.lanes / 1.6, -1, 1);
  }
}
