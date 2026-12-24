// Training flight: a solo match with one practice ship, split into steps. No DOM here; main.js draws the panel.
import { PART, WELL_R } from './sim.js';
import { GUNS } from './data.js';
import { add, clamp, cross, dist, dot, scale, sub, v3, wrap, yawOf } from './util.js';

const DEG = Math.PI / 180, FAR = 430;
export const TUTORIAL_PLAY = { mode: 'wells', map: 'reach', size: 1, level: 0, train: true };
export const TUTORIAL_FIT = { kind: 'corsair', loadout: ['cannon', 'gatling', 'gatling', 'scatter'] };

// Tasks stay ticked once done. ok(c) decides, bar(c) is optional progress from 0 to 1.
// foe: 'target' (repairs itself), 'soft' (can be destroyed), 'duel' (a bot that fights back).
const STEPS = [
  { name: 'Look around', tasks: [
    { key: 'Mouse', text: 'Look around', bar: c => c.m.look / 2 },
    { key: 'Right button', text: 'Zoom in', ok: c => c.cam.zoom > 0.7 }],
    tick: c => { c.m.look += Math.abs(wrap(c.cam.yaw - c.m.cy)) + Math.abs(c.cam.pitch - c.m.cp); c.m.cy = c.cam.yaw; c.m.cp = c.cam.pitch; },
    enter: c => { c.m.look = 0; c.m.cy = c.cam.yaw; c.m.cp = c.cam.pitch; } },
  { name: 'Speed and steering', note: 'The throttle stays where you leave it. S slows down and reverses.', tasks: [
    { key: 'W', text: 'Full throttle', bar: c => c.me.thr },
    { key: 'A', text: 'Turn left', bar: c => c.m.l / (40 * DEG) },
    { key: 'D', text: 'Turn right', bar: c => c.m.r / (40 * DEG) }],
    enter: c => { c.m.l = c.m.r = 0; c.m.y = yawOf(c.me.q); },
    tick: c => { const y = yawOf(c.me.q), d = wrap(y - c.m.y); c.m.y = y; if (Math.abs(d) > 0.3) return; if (d > 0 && c.me.turn > 0) c.m.l += d; if (d < 0 && c.me.turn < 0) c.m.r -= d; } },
  { name: 'Height', note: 'Stay above altitude 0. The storm below destroys ships.', tasks: [
    { key: 'Space', text: 'Climb 15 m', bar: c => (c.me.p.y - c.m.lo) / 15 },
    { key: 'C', text: 'Descend 15 m', bar: c => (c.m.hi - c.me.p.y) / 15 }],
    enter: c => { c.m.lo = c.m.hi = c.me.p.y; },
    tick: c => { c.m.lo = Math.min(c.m.lo, c.me.p.y); c.m.hi = Math.max(c.m.hi, c.me.p.y); } },
  { name: 'Boost and special', note: 'Boost needs forward throttle and uses steam, which refills. Each ship type has its own special.', tasks: [
    { key: 'Shift', text: 'Boost for 2 seconds', bar: c => c.m.b / 2 },
    { key: 'Q', text: 'Use Overburn', ok: c => c.saw(e => e[0] === 'special' && e[1] === c.me.id) }],
    enter: c => { c.m.b = 0; }, tick: c => { if (c.me.boosting) c.m.b += c.dt; } },
  { name: 'Bow gun', foe: 'target', note: 'Aim at the yellow circle by the target. It shows where the shell will meet the ship. Hold S to slow down so you do not fly past.', tasks: [
    { key: 'Left button', text: 'Hit the target with the field cannon', ok: c => c.hit('cannon') }] },
  { name: 'Side guns', foe: 'target', note: 'There is no key to switch guns. Every gun that can reach your aim point fires, and the list at the bottom right shows which. Turn the ship to bring the side and stern guns round.', tasks: [
    { key: 'Left button', text: 'Hit the target with a gatling', ok: c => c.hit('gatling') },
    { key: 'R', text: 'Reload', ok: c => c.keys.has('KeyR') && c.me.guns.some(g => g.reload > 0) }] },
  { name: 'Damage', foe: 'soft', note: 'The hull only takes damage once the armour is broken. Gatlings are best against armour, the field cannon works on both.', tasks: [
    { text: 'Break the armour', ok: c => c.saw(e => e[0] === 'break' && e[1] === c.foe.id && e[2] === PART.ARMOUR) || c.foe.dead },
    { text: 'Destroy the target', bar: c => (c.foe.dead ? 1 : clamp(1 - c.foe.hull / c.foe.spec.hull, 0, 0.99)) }] },
  { name: 'Repairs', note: 'Your deckhand repairs one part at a time. Keys 1 to 5 choose what goes first, the same key again clears it. Stopping inside your dock repairs everything, including the hull.', tasks: [
    { key: '1', text: 'Order armour repair', ok: c => c.me.order === 1 },
    { text: 'Armour repaired', bar: c => (c.me.broken & 1 ? Math.min(c.me.work === PART.ARMOUR ? c.me.workT : 0, 0.99) : 1) }],
    enter: c => { c.me.order = 0; c.me.protect = 0; c.sim.harm(c.me, PART.ARMOUR, 1e5, null, -1); } },
  { name: 'Aether wells', wells: true, note: 'Held wells score points. The other modes are bringing crates to your dock and destroying enemy ships.', tasks: [
    { text: 'Fly into the ring at any well', ok: c => c.sim.wells.some(w => w.own === 0 || (Math.hypot(w.p.x - c.me.p.x, w.p.z - c.me.p.z) < WELL_R && Math.abs(w.p.y - c.me.p.y) < 42)) },
    { text: 'Stay until it is captured', bar: c => Math.max(...c.sim.wells.map(w => (w.own === 0 ? 1 : Math.min(-w.cap, 0.99)))) }] },
  { name: 'Duel', foe: 'duel', note: 'This ship shoots back. If yours is destroyed, you return at your dock.', tasks: [
    { text: 'Destroy the enemy ship', bar: c => (c.foe.dead ? 1 : clamp(1 - c.foe.hull / c.foe.spec.hull, 0, 0.99)) }] },
];

export class Tutorial {
  // ctx: { cam, keys }. on: { step(), tick(), done() }
  constructor(ctx, on) { this.ctx = ctx; this.on = on; this.i = -1; this.events = []; this.live = false; }
  get step() { return STEPS[this.i]; }
  get count() { return STEPS.length; }
  event(e) { this.events.push(e); }
  skip() { if (this.step) this.#go(this.i + 1); }

  // Called every frame after the match has moved on.
  update(dt, sim, me) {
    const c = this.c ??= { ...this.ctx, sim, foe: sim.ships.find(s => s.team !== me.team), m: {}, saw: f => this.events.some(f), hit: k => this.events.some(e => e[0] === 'hit' && e[7] === c.me.id && e[5] === c.foe.id && e[8] === GUNS[k].i) };
    c.me = me; c.dt = dt; if (sim.phase !== 'play' || this.over) return; if (this.i < 0) this.#go(0); if (this.over) return;
    const s = this.step; if (!s.wells) for (const w of sim.wells) { w.cap = 0; w.own = -1; }
    if (!me.dead) {
      this.#foe(s, c); s.tick?.(c);
      s.tasks.forEach((t, k) => { const v = this.state[k]; if (v.done) return; v.bar = t.bar ? clamp(t.bar(c)) : 0; if (t.ok ? t.ok(c) : v.bar >= 0.999) { v.done = true; v.bar = 1; this.on.tick(); } });
    }
    this.events.length = 0;
    if (this.state.every(v => v.done) && (this.wait += dt) > 1.1) this.#go(this.i + 1);
  }
  #go(i) {
    const c = this.c; this.i = i; this.wait = 0; this.events.length = 0; c.m = {}; const s = this.step;
    if (!s) { this.over = true; this.live = false; c.sim.park(c.foe); return this.on.done(); }
    this.state = s.tasks.map(() => ({ done: false, bar: 0 })); this.live = s.foe === 'duel';
    if (!s.foe) c.sim.park(c.foe); else if (this.live) { c.sim.mode = 'kills'; c.foe.name = 'Enemy'; this.#place(c, 230); } else c.foe.name = 'Target';
    if (c.me.dead) this.late = s.enter; else s.enter?.(c); this.on.step();
  }
  // Keeps the practice ship present and near the player.
  #foe(s, c) {
    if (this.late) { this.late(c); this.late = null; } if (!s.foe) return; const f = c.foe, done = this.state.every(v => v.done);
    if (f.dead) { if (!done && !(s.foe !== 'target' && c.saw(e => e[0] === 'die' && e[1] === f.id))) this.#place(c, this.live ? 230 : 150); return; }
    f.walk = 9; f.lastHit = c.sim.t; // its deckhand never reaches the damage and its dock ignores it: no repairs
    if (!this.live && dist(f.p, c.me.p) > FAR) this.#place(c, 150);
    if (s.foe === 'target') { f.armour = f.spec.armour; f.hull = f.spec.hull; f.balloon = f.spec.balloon; f.broken = 0; f.fire = 0; }
  }
  // An open spot ahead of the player with a free line of sight, broadside on.
  #place(c, d) {
    const { sim, me } = c, T = sim.terrain, yaw = yawOf(me.q); let best = null, bs = -1e9;
    for (const a of [0, 0.25, -0.25, 0.5, -0.5, 0.9, -0.9, 1.4, -1.4, 2.2, -2.2, 3.1]) for (const k of [1, 0.8, 1.25]) for (const h of [0, 18, -18]) {
      const r = d * k, p = v3(me.p.x - Math.sin(yaw + a) * r, clamp(me.p.y + h, 45, 130), me.p.z - Math.cos(yaw + a) * r); if (Math.hypot(p.x, p.z) > 430) continue;
      const room = T.dist(p.x, p.y, p.z), n = scale(sub(p, me.p), 1 / dist(p, me.p)); let free = 40; for (let t = 12; t < r; t += 8) { const q = add(me.p, n, t); free = Math.min(free, T.dist(q.x, q.y + 4, q.z)); }
      for (const [x, y, z, R] of sim.def.clouds) for (const f of [1, -1]) { const o = sub(v3(x * f, y, z * f), me.p), l = clamp(dot(o, n), 0, r), q = add(me.p, n, l); if (Math.hypot(q.x - x * f, (q.y - y) * 1.9, q.z - z * f) < R) free = -5; }
      const v = Math.min(room, 34) * 2 + Math.min(free, 14) * 3 - Math.abs(a) * 14 - Math.abs(h) * 0.2 - Math.abs(k - 1) * 10; if (v > bs) { bs = v; best = p; }
    }
    const to = sub(me.p, best = best || v3(0, 100, 0)), side = cross(to, v3(0, 1, 0)); sim.place(c.foe, TUTORIAL_FIT, best, Math.atan2(-side.x, -side.z)); c.foe.protect = 0;
  }
  // Marker for the practice ship while it is off screen.
  get mark() { const f = this.c?.foe; return this.step?.foe && f && !f.dead ? f.p : null; }
}
