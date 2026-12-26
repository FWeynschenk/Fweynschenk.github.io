// One attempt at a level: queue, goals, drops, win and loss. Shared by the game and the bot.
import { Sim, R, W, LINE, SPAWN, rng } from './sim.js';
const ODDS = [5, 4, 3, 2, 1];

export class Run {
  constructor(def, seed, extra = 0) {
    this.def = def;
    this.rand = rng(seed);
    this.sim = new Sim(def.phys);
    for (const p of def.pegs) this.sim.peg(...p);
    for (const [t, x, y] of def.ice) this.sim.add(t, x, y, { ice: true });
    this.goals = def.goals.map(([t, n]) => ({ t, n, got: 0 }));
    this.left = def.drops + extra;
    this.used = 0;
    this.cool = 0;
    this.quiet = 0;
    this.combo = 0;
    this.score = 0;
    this.status = 'play';
    this.now = this.pick();
    this.next = this.pick();
  }

  // Plain weighted draw. It never looks at the board, so it cannot be tilted against the player.
  pick() {
    const n = this.def.spawn, sum = ODDS.slice(0, n).reduce((a, b) => a + b);
    let x = this.rand() * sum, t = 0;
    while (t < n - 1 && (x -= ODDS[t]) > 0) t++;
    return t;
  }

  get iced() { return this.sim.bodies.filter(b => b.ice).length; }
  get ready() { return this.status === 'play' && this.cool <= 0 && this.left > 0; }
  clampX(x, t = this.now) { return Math.max(R[t] + 1, Math.min(W - R[t] - 1, x)); }

  drop(x) {
    if (!this.ready) return null;
    const b = this.sim.add(this.now, this.clampX(x), SPAWN, { vy: 120 });
    this.now = this.next; this.next = this.pick();
    this.left--; this.used++;
    this.cool = 0.45; this.quiet = 0; this.combo = 0;
    return b;
  }

  update(dt) {
    const s = this.sim;
    s.step(dt);
    this.cool -= dt; this.quiet += dt;
    const ev = s.events; s.events = [];
    for (const e of ev) if (e.e === 'merge') {
      this.quiet = 0; this.combo++;
      e.combo = this.combo;
      this.score += (e.pts = (e.t + 1) * (e.t + 2) * 5 * this.combo);
      for (const g of this.goals) if (g.t === e.t && g.got < g.n) { g.got++; e.goal = true; }
    }
    if (this.status !== 'play') return ev;
    let danger = 0;
    for (const b of s.bodies) {
      b.over = b.age > 1 && b.y - b.r < LINE && Math.abs(b.vy) < 90 ? b.over + dt : 0;
      danger = Math.max(danger, b.over);
    }
    this.danger = danger;
    if (this.goals.length && this.goals.every(g => g.got >= g.n) && !this.iced) this.status = 'won';
    else if (danger > 2.2) this.status = 'over';
    else if (this.left <= 0 && this.quiet > 2.6) this.status = 'out';
    return ev;
  }

  // Carry on after running out: more drops, and anything over the line is removed.
  resume(drops) {
    this.sim.bodies = this.sim.bodies.filter(b => b.ice || b.y - b.r > LINE + 40);
    this.left += drops; this.quiet = 0; this.status = 'play';
  }

  remove(b) { this.sim.bodies = this.sim.bodies.filter(o => o !== b); this.quiet = 0; }
  grow(b) { b.t++; b.R = R[b.t]; b.age = 0.1; this.quiet = 0; this.count(b.t); }
  count(t) { for (const g of this.goals) if (g.t === t && g.got < g.n) g.got++; }
}

// A casual player: aims for an exposed match, otherwise the lowest spot, with shaky hands and some careless drops.
export function bot(run, rand) {
  const { sim, now } = run, r = R[now];
  if (rand() < 0.12) return rand() * W;
  let best = null, score = -1e9;
  for (const b of sim.bodies) if (b.t === now && !b.ice && sim.land(run.clampX(b.x), r).on === b && -b.y > score) { score = -b.y; best = b.x; }
  if (best === null) for (let x = r; x <= W - r; x += 14) {
    const l = sim.land(x, r), s = l.y - (l.on?.t < now ? 60 : 0) + (l.on?.t === now + 1 ? 35 : 0) + rand() * 25;
    if (s > score) { score = s; best = x; }
  }
  return best + (rand() + rand() - 1) * 16;
}

export function play(def, seed, cap = Infinity) {
  const run = new Run({ ...def, drops: cap }, seed), rand = rng(seed ^ 0x5bd1);
  let wait = 0;
  while (run.status === 'play' && run.used < 140) {
    wait -= 1 / 60;
    if (run.ready && wait <= 0) { run.drop(bot(run, rand)); wait = 0.75; }
    run.update(1 / 60);
  }
  return run;
}
