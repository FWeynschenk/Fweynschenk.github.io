// Bot runners for arena modes.
import { DIRS, FL, OCC } from './maps.js';
import { FLAME, STEP, TRAIN, card, neutral, rays, speedOf } from './sim.js';
import { IT } from './data.js';

export const BOT_NAMES = ['Kilo', 'Juno', 'Ratchet', 'Oda', 'Sable', 'Pixel', 'Moss', 'Tanager', 'Doc', 'Ferro', 'Lark', 'Bishop', 'Nines', 'Cairo', 'Wren', 'Volt'];
const SKILL = [ // think: seconds between decisions, blind: chance to miss a danger, hunt: interest in runners, trap: aims at escape routes
  { think: 0.3, blind: 0.2, hunt: 0.4, bomb: 0.35, abil: 0.15 }, { think: 0.17, blind: 0.05, hunt: 0.9, bomb: 0.7, abil: 0.5 }, { think: 0.1, blind: 0.008, hunt: 1.5, bomb: 0.92, abil: 0.8 }, { think: 0.06, blind: 0, hunt: 2, bomb: 1, abil: 1 }];

export class Bots {
  constructor(sim) { this.w = sim; this.st = new Map(); this.cache = -1; }
  // Per tile: seconds until fire arrives (Infinity = never) and until it is gone again.
  danger(extra = null) {
    const w = this.w, n = w.W * w.H, a = new Float32Array(n).fill(Infinity), z = new Float32Array(n).fill(-1), hit = (x, y, s, e) => { const i = w.i(x, y); if (s < a[i]) a[i] = s; if (e > z[i]) z[i] = e; };
    const list = w.bombs.filter(b => !b.gone).map(b => ({ x: b.air > 0 ? b.tx : Math.round(b.spd ? b.tx : b.x), y: b.air > 0 ? b.ty : Math.round(b.spd ? b.ty : b.y), f: Math.max(b.f, b.air), r: b.r, p: b.p, k: b.k })); if (extra) list.push(extra); for (const b of list) { b.c = rays(w, b.x, b.y, b.r, b.p, b.k === 1); let x = b.x, y = b.y; for (let n = Math.ceil(b.f * 1.7); n > 0; n--) { const f = w.fl(x, y); if (f < FL.U || f > FL.L) break; const [dx, dy] = DIRS[f - FL.U]; if (w.blocked(x + dx, y + dy)) break; x += dx; y += dy; if (n < 3) b.c = b.c.concat(rays(w, x, y, b.r, b.p, b.k === 1)); } } // conveyors carry bombs along
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) if (w.occ[w.i(x, y)] === OCC.BARREL) list.push({ x, y, f: 99, barrel: true, c: rays(w, x, y, 2, 0) });
    for (let k = 0, ch = true; k < 6 && ch; k++) { ch = false; for (const b of list) if (b.f < 90) for (const o of list) if (o !== b && o.f > b.f + 0.05 && b.c.some(c => c.x === o.x && c.y === o.y)) { o.f = b.f + 0.05; ch = true; } }
    for (const b of list) if (b.f < 90) for (const c of b.c) hit(c.x, c.y, b.f + c.d, b.f + c.d + FLAME);
    for (const f of w.flames) hit(f.x, f.y, Math.max(0, f.t0 - w.t), f.t1 - w.t); for (const k of w.warns) hit(k.x, k.y, k.t - w.t, k.k === 'slab' ? 99 : k.t - w.t + 0.4);
    if (w.md.rounds && w.time > w.md.time - 3) for (let i = w.slab; i < Math.min(w.slab + 14, w.spiral.length); i++) { const [x, y] = w.spiral[i]; hit(x, y, Math.max(0.2, w.md.time - w.time + i * 0.34 + 1.4), 99); }
    for (const y of w.lay.rails) { const t = w.train(y); if (t.until < 5) for (let x = 1; x < w.W - 1; x++) hit(x, y, t.b == null ? t.until : 0, (t.until || 0) + 1.4); }
    for (const f of w.foes) { // machines hurt on touch
      if (f.type === 'boss') { const r = f.st === 0 ? 1.9 : 2.3; for (let y = Math.floor(f.y - r); y <= f.y + r; y++) for (let x = Math.floor(f.x - r); x <= f.x + r; x++) if (w.at(x, y) !== OCC.SOLID && Math.hypot(x - f.x, y - f.y) <= r) hit(x, y, 0.15, 0.8); if (f.move === 'charge' && f.st > 0) { const [dx, dy] = DIRS[f.dir]; for (let k = 1; k < 20; k++) for (let q = -1; q <= 1; q++) { const x = Math.round(f.x) + dx * k + (dy ? q : 0), y = Math.round(f.y) + dy * k + (dx ? q : 0); if (x > 0 && y > 0 && x < w.W - 1 && y < w.H - 1) hit(x, y, 0.3, 2.2); } } continue; }
      hit(Math.round(f.x), Math.round(f.y), 0, 0.9); if (f.type === 'turret') { hit(f.tx, f.ty, 0, 99); continue; } if (f.stun > 0.5) continue; hit(f.tx, f.ty, 0.1, 0.9); const [dx, dy] = DIRS[f.dir]; for (let k = 1; k <= (f.type === 'hound' ? 3 : 1); k++) if (!w.at(f.tx + dx * k, f.ty + dy * k)) hit(f.tx + dx * k, f.ty + dy * k, 0.25 + k * 0.2, 1.2);
    }
    return { a, z };
  }
  reach(p, D, slack = 0.14) {
    const w = this.w, sp = speedOf(p), n = w.W * w.H, dist = new Int16Array(n).fill(-1), from = new Int16Array(n).fill(-1), sx = Math.round(p.x), sy = Math.round(p.y), s = w.i(sx, sy), q = [s]; dist[s] = 0;
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % w.W, y = (i / w.W) | 0, d = dist[i] + 1, t = d / sp; for (const [dx, dy] of DIRS) { const a = x + dx, b = y + dy, j = w.i(a, b); if (dist[j] >= 0 || w.blocked(a, b) || w.fl(a, b) === FL.PIT || w.bombAt(a, b)) continue; if (D.a[j] - slack < t + 0.55 / sp && D.z[j] + slack > t - 0.5 / sp) continue; const f = w.fl(a, b); if ((f === FL.GA || f === FL.GB) && w.gateUp(f, w.time + t)) continue; dist[j] = d; from[j] = i; if (f === FL.PAD) { const m = n - 1 - j, c = m % w.W, e = (m / w.W) | 0; if (!w.blocked(c, e) && !w.bombAt(c, e) && w.roomy(c, e)) { if (dist[m] < 0 && D.a[m] === Infinity) { dist[m] = d; from[m] = j; q.push(m); } continue; } } q.push(j); } } // stepping on a teleporter leads to its twin
    return { dist, from, q };
  }
  path(R, i) { const o = []; while (R.dist[i] > 0) { o.push(i); i = R.from[i]; } return o.reverse(); }
  safe(R, D) { let best = -1, bs = -1; const w = this.w; for (const i of R.q) if (D.a[i] === Infinity) { let s = 30 - R.dist[i]; const x = i % w.W, y = (i / w.W) | 0; for (const [dx, dy] of DIRS) if (!w.blocked(x + dx, y + dy) && !w.bombAt(x + dx, y + dy)) s += 0.6; const f = w.fl(x, y); if (f === FL.RAIL || f === FL.PAD) s -= 2; if (f >= FL.U && f <= FL.L) s -= 9; if (f === FL.ICE) s -= 0.7; if (s > bs) { bs = s; best = i; } } return best; }

  input(p, dt) {
    const w = this.w, S = SKILL[p.lvl ?? w.cfg.level ?? 1]; let s = this.st.get(p.id); if (!s) this.st.set(p.id, (s = { t: Math.random() * 0.2, path: [], mood: 0.7 + Math.random() * 0.6, hold: false })); const out = neutral(); if (w.phase !== 'play') return out;
    if (p.ghost) { s.t -= dt; if (s.t <= 0 || s.gx == null) { s.t = 0.8 + Math.random(); s.gx = Math.random() - 0.5; s.gy = Math.random() - 0.5; } out.mx = Math.sign(s.gx); out.my = Math.sign(s.gy); out.b = p.cd <= 0 && Math.random() < 0.02 * S.bomb ? 1 : 0; return out; }
    if (!p.alive || p.air > 0) { s.path = []; return out; }
    if (this.cache !== w.t) { this.cache = w.t; this.D = null; } s.t -= dt; const here = w.i(Math.round(p.x), Math.round(p.y));
    if (s.t <= 0) { s.t = S.think * (0.8 + Math.random() * 0.4); s.act = null; this.think(p, s, S, here); }
    if (s.act) { if (!s.hold) { out[s.act] = 1; s.hold = true; s.act = null; } } else s.hold = false;
    // walk along the path, lining up with each tile first
    while (s.path.length && s.path[0] === here && Math.abs(p.x - (here % w.W)) + Math.abs(p.y - ((here / w.W) | 0)) < (s.path.length > 1 ? 0.3 : 0.1)) s.path.shift();
    if (s.path.length) { const i = s.path[0], x = i % w.W, y = (i / w.W) | 0, dx = x - p.x, dy = y - p.y; if (Math.abs(dx) > 1.6 || Math.abs(dy) > 1.6) { s.path = []; return out; } if (w.bombAt(x, y) && i !== here && !p.kick) { s.path = []; s.t = 0; return out; } if (this.D && this.D.a[i] < 0.12 + 0.5 / speedOf(p) && !(this.D.a[here] < Infinity) && i !== here) return out; const ax = Math.abs(dx) > 0.05, ay = Math.abs(dy) > 0.05; if (ax && ay) { const horiz = Math.abs(dx) > Math.abs(dy); out.mx = horiz ? Math.sign(dx) : Math.sign(dx) * Math.min(1, Math.abs(dx) * 6); out.my = horiz ? Math.sign(dy) * Math.min(1, Math.abs(dy) * 6) : Math.sign(dy); } else { out.mx = ax ? Math.sign(dx) * Math.min(1, Math.abs(dx) * 9) : 0; out.my = ay ? Math.sign(dy) * Math.min(1, Math.abs(dy) * 9) : 0; } if (w.fl(Math.round(p.x), Math.round(p.y)) === FL.ICE) { const sp = speedOf(p), go = d => Math.max(-1, Math.min(1, (Math.sign(d) * Math.sqrt(9 * Math.max(0, Math.abs(d) - 0.03 + (s.path.length > 1 ? 0.4 : 0)))) / sp)); const l = Math.abs(dx) > Math.abs(dy); out.mx = l || Math.abs(dx) > 0.12 ? go(dx) : -p.vx * 0.3; out.my = !l || Math.abs(dy) > 0.12 ? go(dy) : -p.vy * 0.3; } if (p.curse === 1) { out.mx *= -1; out.my *= -1; } }
    else { const f = w.fl(Math.round(p.x), Math.round(p.y)), cx = Math.round(p.x) - p.x, cy = Math.round(p.y) - p.y; if (Math.abs(cx) > 0.08) out.mx = Math.max(-1, Math.min(1, cx * 6)) * (p.curse === 1 ? -1 : 1); if (Math.abs(cy) > 0.08) out.my = Math.max(-1, Math.min(1, cy * 6)) * (p.curse === 1 ? -1 : 1); if (f >= FL.U && f <= FL.L) { const [dx, dy] = DIRS[f - FL.U]; out.mx = -dx * 0.5; out.my = -dy * 0.5; } }
    return out;
  }
  think(p, s, S, here) {
    const w = this.w, D = (this.D ??= this.danger()), hx = here % w.W, hy = (here / w.W) | 0;
    if (D.a[here] < Infinity) { // get out (a goal elsewhere stays the goal while crossing rails)
      if (Math.random() < S.blind && D.a[here] > 0.9) return; let R = this.reach(p, D); if (w.fl(hx, hy) === FL.RAIL && s.goal != null && R.dist[s.goal] > 0 && D.a[s.goal] === Infinity) { s.path = this.path(R, s.goal); return; } // carry on across the rails while there is time
      let i = this.safe(R, D); if (i < 0) { R = this.reach(p, D, 0.02); i = this.safe(R, D); }
      if (i >= 0) { s.path = this.path(R, i); s.goal = null; return; }
      if (Math.random() < S.abil && p.cd <= 0 && D.a[here] < 1.2) { if (p.run === 'rook') s.act = 'a'; if (p.run === 'mako') { const b = w.bombs.find(b => (Math.round(b.x) === hx) !== (Math.round(b.y) === hy)); if (b) { p.face = Math.atan2(b.y - p.y, b.x - p.x); s.act = 'a'; } } if (p.run === 'vex') s.act = 'a'; }
      let b = here; for (const j of R.q) if (D.a[j] > D.a[b]) b = j; s.path = this.path(R, b); return;
    }
    const R = this.reach(p, D); // standing about for long: go somewhere else for a moment
    if (s.ax == null || Math.hypot(p.x - s.ax, p.y - s.ay) > 1.6 || w.zone) { s.ax = p.x; s.ay = p.y; s.idle = w.t; } else if (w.t - s.idle > 6 && !w.held(p)) { const far = R.q.filter(i => R.dist[i] > 2 && D.a[i] === Infinity); if (far.length) { s.idle = w.t; s.roam = w.t + 2.5; s.goal = far[Math.floor(Math.random() * far.length)]; s.path = this.path(R, s.goal); return; } }
    if (s.roam > w.t && s.path.length) { if (R.dist[s.goal] > 0) s.path = this.path(R, s.goal); return; }
    const foes = w.level ? w.foes : w.players.filter(q => q.alive && q.team !== p.team && q.cloak <= 0), held = w.held(p), can = held < p.bombs && p.curse !== 4; let best = null, bv = 0; const mode = w.cfg.mode;
    const core = mode === 'breach' ? w.cores[1 - p.team] : null, spotCache = new Map(), spot = i => { // worth of bombing from tile i
      if (spotCache.has(i)) return spotCache.get(i); if (s.bad?.get(i) > w.t) return 0; const x = i % w.W, y = (i / w.W) | 0; let v = 0; const g = w.fl(x, y); if (g !== FL.PIT && !(g >= FL.U && g <= FL.L)) for (const c of rays(w, x, y, p.range, p.pierce, p.special === IT.NOVA)) { const o = w.at(c.x, c.y); if (o === OCC.CRATE && D.a[w.i(c.x, c.y)] === Infinity) v += 1.1; if (o === OCC.NODE) v += 6; if (o === OCC.CORE && core && c.x === core.x && c.y === core.y) v += 7; for (const q of foes) if (q.type === 'boss' ? Math.abs(q.x - c.x) < 1.6 && Math.abs(q.y - c.y) < 1.6 : Math.round(q.x) === c.x && Math.round(q.y) === c.y) v += (q.type === 'boss' ? 0.8 : q.type ? 2.6 : 1.7) * S.hunt * s.mood * (q.frozen > 0 ? 2.5 : 1); } spotCache.set(i, v); return v; };
    for (const i of R.q) {
      if (D.a[i] < Infinity) continue; const d = R.dist[i], x = i % w.W, y = (i / w.W) | 0, it = w.item[i]; let v = 0;
      if (it) v += it === IT.VIRUS ? -3 : it === IT.CHIP || it === IT.SHARD ? 6 : it === IT.BOMB || it === IT.RANGE ? 3.2 : 2.6; if (can || held > 0) v += spot(i) * (can ? 1 : 0.5);
      if (w.exit?.open && x === w.exit.x && y === w.exit.y) v += 40; if (w.zone && Math.abs(x - w.zone.x) <= 2 && Math.abs(y - w.zone.y) <= 2) v += 7; if (core) v += Math.max(0, 4 - 0.25 * (Math.abs(x - core.x) + Math.abs(y - core.y)));
      if (foes.length) { let m = 99; for (const q of foes) m = Math.min(m, Math.abs(q.x - x) + Math.abs(q.y - y)); v += (S.hunt * s.mood * 5) / ((w.level ? Math.max(m, 3) : m) + 3); } if (w.fl(x, y) === FL.RAIL) v -= 1; if (w.fl(x, y) === FL.PAD || w.fl(x, y) === FL.JUMP) v -= 1.5;
      if (s.goal === i) v *= 1.25; v = v / (d + 4); if (v > bv) { bv = v; best = i; }
    }
    if (best != null) { s.goal = best; s.path = this.path(R, best); }
    // bomb from here?
    const sv = spot(here); if (can && sv > 0.9 && !w.bombAt(hx, hy) && Math.abs(p.x - hx) < 0.35 && Math.abs(p.y - hy) < 0.35 && (best === here || sv > 3 || (best != null && sv >= spot(best) * 0.8)) && Math.random() < S.bomb) {
      const D2 = this.danger({ x: hx, y: hy, f: 2.35, r: p.range, p: p.pierce, k: p.special === IT.NOVA ? 1 : 0 }), R2 = this.reach(p, D2, 0.3), i = this.safe(R2, D2), mates = w.md.teams && w.players.some(q => q !== p && q.team === p.team && q.alive && Math.abs(q.x - hx) + Math.abs(q.y - hy) < 1.5);
      if (i >= 0 && R2.dist[i] < 9 && !mates) { s.act = 'b'; this.D = D2; s.path = this.path(R2, i); s.goal = null; return; }
      (s.bad ??= new Map()).set(here, w.t + 1 + Math.random() * 2); s.goal = null; s.path = []; s.t = 0.02; return; // no way out, or a team mate in the way
    }
    if (p.cd <= 0 && Math.random() < S.abil * 0.35 && !s.act) { // situational abilities
      const [dx, dy] = card(p.face), q = foes.find(q => Math.hypot(q.x - p.x, q.y - p.y) < 5);
      if (p.run === 'hex' && held && w.bombs.some(b => b.o === p.id && rays(w, Math.round(b.x), Math.round(b.y), b.r, b.p).some(c => foes.some(q => Math.round(q.x) === c.x && Math.round(q.y) === c.y)))) s.act = 'a';
      if (p.run === 'iris' && q) s.act = 'a'; if (p.run === 'vex' && s.path.length > 4) { const free = [1, 2, 3, 4].every(n => { const i = w.i(hx + dx * n, hy + dy * n); return s.path.includes(i) && D.a[i] === Infinity; }); if (free) s.act = 'a'; } if (p.run === 'rook' && q && Math.hypot(q.x - p.x, q.y - p.y) < 2.4 && w.bombs.some(b => Math.hypot(b.x - q.x, b.y - q.y) < 3)) s.act = 'a';
      if (p.run === 'kite' && can && foes.some(q => Math.abs(q.x - (hx + dx * 3)) < 1.6 && Math.abs(q.y - (hy + dy * 3)) < 1.6)) s.act = 'a';
      if (p.run === 'mako' && q && Math.sign(q.x - p.x) === dx && Math.sign(q.y - p.y) === dy) s.act = 'a';
    }
  }
}
export { STEP, TRAIN };
