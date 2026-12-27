// One attempt at a level: queue, goals, drops, win and loss. Shared by the game and the bot.
import { Sim, R, W, H, LINE, SPAWN, EGG, ROCK, BOSS, WILD, BOMB, rad, rng } from './sim.js';
const ODDS = [5, 4, 3, 2, 1];
export const RUSH = 3;                        // seconds a drop is worth in a rush level

export class Run {
  constructor(def, seed, extra = 0) {
    this.def = def;
    this.rand = rng(seed);
    const s = this.sim = new Sim(def.phys);
    for (const p of def.pegs) s.peg(...p);
    for (const [x, y, len, speed] of def.bars) s.bars.push({ x, y, len, speed, a: 0 });
    s.portals = def.portals;
    for (const [t, x, y] of def.ice) s.add(t, x, y, { ice: true });
    for (const [t, x, y] of def.fill) s.add(t, x, y);
    this.goals = def.goals.map(([t, n]) => ({ t, n, got: 0 }));
    if (def.mode === 'boss') s.add(BOSS, W / 2, H - 60, { hp: def.goals[0][1], hop: 2 });
    if (def.fill.length) { for (let i = 0; i < 100; i++) s.step(1 / 60); s.events = []; }
    // Shells or rocks the settling pile already opened do not count for or against anyone.
    for (const g of this.goals) if (g.t === 'free') g.n = this.iced; else if (g.t === 'rock') g.n = s.bodies.filter(b => b.t === ROCK).length;
    this.left = def.drops + extra;
    this.clock = def.time ? def.time + extra * RUSH : 0;
    this.used = this.cool = this.quiet = this.combo = this.score = this.secs = 0;
    this.status = 'play';
    this.now = this.pick();
    this.next = this.pick();
  }

  // Plain weighted draw. It never looks at the board, so it cannot be tilted against the player.
  pick() {
    const { spawn: n, wild, bomb } = this.def, s = this.rand();
    if (s < wild) return WILD;
    if (s < wild + bomb) return BOMB;
    const sum = ODDS.slice(0, n).reduce((a, b) => a + b);
    let x = this.rand() * sum, t = 0;
    while (t < n - 1 && (x -= ODDS[t]) > 0) t++;
    return t;
  }

  get iced() { return this.sim.bodies.filter(b => b.ice).length; }
  get ready() { return this.status === 'play' && this.cool <= 0 && this.left > 0 && !(this.def.time && this.clock <= 0); }
  // Drops left, or seconds in a rush, and the share of the allowance that is still there
  get spare() { return this.def.time ? Math.max(0, Math.ceil(this.clock)) : this.left; }
  get share() { return this.spare / (this.def.time || this.def.drops); }
  clampX(x, t = this.now) { return Math.max(rad(t) + 1, Math.min(W - rad(t) - 1, x)); }

  drop(x) {
    if (!this.ready) return null;
    const b = this.sim.add(this.now, this.clampX(x), SPAWN, { vy: 120 });
    this.now = this.next; this.next = this.pick();
    this.left--; this.used++;
    this.cool = 0.45; this.quiet = 0; this.combo = 0;
    if (this.def.spit && this.used % this.def.spit === 0) this.spit();
    return b;
  }

  // The pest coughs up a rock every few drops.
  spit() {
    const b = this.sim.bodies.find(b => b.t === BOSS);
    if (!b || this.sim.bodies.filter(b => b.t === ROCK).length > 4) return;
    this.sim.add(ROCK, b.x, b.y - b.r - 8, { vx: b.x > W / 2 ? -160 : 160, vy: -330 });
    this.sim.events.push({ e: 'spit', x: b.x, y: b.y - b.r });
  }

  update(dt) {
    const s = this.sim;
    s.step(dt);
    this.cool -= dt; this.quiet += dt;
    if (this.used) { this.secs += dt; if (this.def.time && this.status === 'play') this.clock -= dt; }   // the clock starts with the first drop
    for (const b of s.bodies) if (b.t === EGG) {
      b.home = b.y > H - b.r - 12 ? (b.home || 0) + dt : 0;
      if (b.home > 0.25) { b.dead = true; s.events.push({ e: 'egg', x: b.x, y: b.y }); }
    }
    s.bodies = s.bodies.filter(b => !b.dead);
    const ev = s.events; s.events = [];
    for (const e of ev) {
      if (e.e === 'merge') {
        this.quiet = 0; this.combo++;
        e.combo = this.combo;
        this.score += (e.pts = (e.t + 1) * (e.t + 2) * 5 * this.combo);
        e.goal = this.count(e.t);
      } else if (e.e === 'thaw') this.count('free');
      else if (e.e === 'crack') this.count('rock');
      else if (e.e === 'egg') this.count('egg');
      else if (e.e === 'hit') this.count('boss', e.n);
      else if (e.e === 'boom') this.quiet = 0;
    }
    for (const g of this.goals) if (g.t === 'score') g.got = Math.min(g.n, this.score);
    if (this.status !== 'play') return ev;
    let danger = 0;
    for (const b of s.bodies) {
      b.over = b.age > 1 && b.y - b.r < LINE && Math.abs(b.vy) < 90 ? b.over + dt : 0;
      danger = Math.max(danger, b.over);
    }
    this.danger = danger;
    if (this.goals.length && this.goals.every(g => g.got >= g.n)) this.status = 'won';
    else if (danger > 2.2) this.status = 'over';
    else if (this.def.time ? this.clock <= 0 && this.quiet > 0.8 : this.left <= 0 && this.quiet > 2.6) this.status = 'out';
    return ev;
  }

  // Carry on after running out: more drops or seconds, and any jelly near the line is removed.
  resume(drops) {
    this.sim.bodies = this.sim.bodies.filter(b => b.ice || b.t === EGG || b.t === BOSS || b.y - b.r > LINE + 40);
    for (const b of this.sim.bodies) b.over = 0;
    this.left += drops; if (this.def.time) this.clock = Math.max(0, this.clock) + drops * RUSH;
    this.quiet = 0; this.status = 'play';
  }

  canPop(b) { return !b.ice && b.t !== EGG && b.t !== BOSS; }
  canGrow(b) { return !b.ice && b.t >= 0 && b.t < R.length - 1; }
  remove(b) { this.sim.bodies = this.sim.bodies.filter(o => o !== b); this.quiet = 0; if (b.t === ROCK) this.count('rock'); }
  grow(b) { b.t++; b.R = R[b.t]; b.age = 0.1; this.quiet = 0; this.count(b.t); }
  count(t, n = 1) { let hit = false; for (const g of this.goals) if (g.t === t && g.got < g.n) { g.got = Math.min(g.n, g.got + n); hit = true; } return hit; }
}

// A casual player: aims for an exposed match, otherwise the lowest spot, with shaky hands and some careless drops.
export function bot(run, rand) {
  const { sim, now } = run, r = rad(now);
  if (rand() < 0.12) return rand() * W;
  let best = null, score = -1e9;
  const top = b => sim.land(run.clampX(b.x), r).on === b;
  if (now < 0) {      // stars go on the biggest jelly in reach, bombs on the pest or a rock
    for (const b of sim.bodies) { const v = now === WILD ? b.t : b.t === BOSS ? 9 : b.t === ROCK ? 5 : -b.t; if (!b.ice && (now === BOMB || b.t >= 0) && v > score && top(b)) { score = v; best = b.x; } }
  } else for (const b of sim.bodies) if (b.t === now && !b.ice && top(b) && -b.y > score) { score = -b.y; best = b.x; }
  if (best === null) for (let x = r; x <= W - r; x += 14) {
    const l = sim.land(x, r), s = l.y - (l.on?.t < now ? 60 : 0) + (l.on?.t === now + 1 ? 35 : 0) + rand() * 25;
    if (s > score) { score = s; best = x; }
  }
  return best + (rand() + rand() - 1) * 16;
}

// Plays to the end. free lifts the drop limit or the clock, to see how much a win takes.
export function play(def, seed, free = false) {
  const run = new Run(free ? { ...def, drops: Infinity, time: def.time && 1e6 } : def, seed), rand = rng(seed ^ 0x5bd1);
  let wait = 0;
  while (run.status === 'play' && run.used < 95) {
    wait -= 1 / 60;
    if (run.ready && wait <= 0) { run.drop(bot(run, rand)); wait = def.time ? 1 : 0.75; }
    run.update(1 / 60);
  }
  return run;
}
