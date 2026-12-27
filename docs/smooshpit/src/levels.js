import { rng, EGG, ROCK, BOSS } from './sim.js';
import { WORLDS, SIZE } from './worlds.js';
import budget from './budget.js';

export const COUNT = 100;                     // tuned levels; after these, 41-100 repeat with new drops
export const index = n => n <= COUNT ? n : 41 + ((n - COUNT - 1) % 60);
export const worldOf = n => Math.floor((index(n) - 1) / SIZE);
export const hardness = n => n % 10 === 0 ? 2 : n % 5 === 0 ? 1 : 0;

// make: smoosh certain jellies. wild: the same with star jellies in the queue. score: reach a number of points.
// free: open the shells. rock: smash rocks. egg: get eggs to the floor. rush: against the clock.
// mix: big jellies, with stars and bombs. duo: two goals at once (hard). boss: fight the world's pest.
const FIRST = ['make', 'make', 'make', 'make', 'make', 'score', 'egg', 'wild', 'rush', 'boss'];
const ORDER = ['make', 'rock', 'score', 'free', 'wild', 'egg', 'rush', 'mix'];
export function modeOf(n) {
  const i = index(n), p = (i - 1) % SIZE, w = worldOf(n);
  if (!w) return FIRST[p];
  if (p === 9) return 'boss';
  if (p === 4) return 'duo';
  return ORDER[((p > 4 ? p - 1 : p) + (w - 1) * 3) % 8];      // each world deals them in another order
}

// Share of attempts the tuning bot should win on the first try.
export function target(n) {
  if (n <= 3) return 0.98;
  if (n <= 9) return n === 5 ? 0.8 : 0.9;
  if (n === 10) return 0.6;
  return [0.8, 0.52, 0.38][hardness(n)] - Math.min(0.08, n / 1000);
}

export function level(n) {
  const i = index(n), world = worldOf(n), w = WORLDS[world], mode = modeOf(n), rand = rng(i * 7919);
  const at = (a, b) => a + rand() * (b - a), one = (...a) => a[(world + i) % a.length];
  const d = { n, world, mode, goals: [], phys: w.phys, spawn: i < 3 ? 3 : i < 12 ? 4 : 5, wild: 0, bomb: 0, pegs: [], ice: [], fill: [], bars: [], portals: [], hard: i === 10 ? 1 : hardness(i), drops: budget[i - 1] ?? 99 };
  // Goals are [what, how many]: a jelly size, or 'score', 'free', 'rock', 'egg', 'boss'.
  const make = i <= 5 ? [[[3, 1]], [[4, 1]], [[4, 2]], [[5, 1]], [[5, 1], [4, 2]]][i - 1]
    : i <= 20 ? one([[5, 2]], [[6, 1]], [[5, 1], [4, 2]]) : one([[6, 1]], [[5, 3]], [[6, 1], [5, 1]], [[6, 1], [4, 3]]);
  // A starting pile with no equal neighbours
  const pile = (count, top) => { for (let k = 0; k < count; k++) d.fill.push([(k * 2 + Math.floor(k / 5)) % (top + 1), 38 + (k % 5) * 71 + at(-8, 8), 490 - Math.floor(k / 5) * 62]); };
  const shells = k => { for (let j = 0; j < k; j++) d.ice.push([1 + Math.floor(rand() * 3), (j + 0.5) / k * 300 + 30 + at(-10, 10), j % 2 ? at(330, 370) : at(420, 460)]); d.goals.push(['free', k]); };
  const rocks = k => { for (let j = 0; j < k; j++) d.fill.push([ROCK, 40 + (j % 4) * 92 + at(-12, 12), 480 - Math.floor(j / 4) * 80]); d.goals.push(['rock', k]); };
  const eggs = k => { pile(i < 11 ? 10 : 15, 3); for (let j = 0; j < k; j++) d.fill.push([EGG, (j + 0.5) / k * 300 + 30, 240]); d.goals.push(['egg', k]); };
  const points = Math.round((900 + Math.min(i, 80) * 22) / 100) * 100;

  if (mode === 'make') d.goals = make;
  if (mode === 'wild') { d.goals = i < 11 ? [[5, 2]] : one([[6, 1], [4, 2]], [[5, 3]], [[6, 1], [5, 1]]); d.wild = 0.14; }
  if (mode === 'score') d.goals = [['score', points]];
  if (mode === 'free') { shells(i < 40 ? 4 : 5); d.goals.push([5, 1]); }
  if (mode === 'rock') { rocks(i < 40 ? 6 : 8); d.bomb = 0.06; }
  if (mode === 'egg') { eggs(i < 11 || w.phys.g < 1000 ? 2 : 3); if (i > 10) d.goals.push(w.phys.grip ? [6, 1] : one([5, 1], [4, 2])); }
  if (mode === 'rush') { d.goals = i < 11 ? [[5, 1]] : one([[5, 2]], [[6, 1]], [['score', points]]); d.wild = i < 11 ? 0 : 0.08; d.time = d.drops; d.drops = Infinity; }
  if (mode === 'mix') { d.goals = i < 40 ? [[6, 1], [5, 2]] : one([[7, 1]], [[6, 2]]); d.wild = 0.1; d.bomb = 0.06; }
  if (mode === 'duo') {
    const k = world % 4;
    if (k === 0) { shells(3); d.goals.push(['score', points]); }
    if (k === 1) { eggs(2); d.goals.push([5, 2]); }
    if (k === 2) { rocks(5); d.goals.push([6, 1]); }
    if (k === 3) { shells(4); d.goals.push([6, 1]); }
    d.wild = 0.07;
  }
  if (mode === 'boss') { d.goals = [['boss', i === 10 ? 16 : 18 + world - (w.bars ? 6 : 0)]]; d.bomb = 0.1; d.spit = i === 10 ? 0 : 9; }

  const clear = !d.fill.length && mode !== 'boss';
  if (clear && world < 7) {
    if (i >= 6 && i % 3 === 2) d.pegs.push([at(90, 130), at(330, 380), 13], [at(230, 270), at(330, 380), 13]);
    if (i >= 11 && i % 3 === 0) d.pegs.push([at(130, 230), at(400, 440), 20, { bounce: 260 }]);
    if (i >= 26 && i % 3 === 1) d.pegs.push([180, 340, 16, { sway: 95 }]);
    if (d.ice.length) d.pegs.length = 0;
  }
  if (w.mushrooms) for (const p of d.pegs) p[3] = { bounce: 230 };
  if (w.bars) d.bars = clear && !d.ice.length && i % 2 ? [[95, 330, 46, 1.1], [265, 330, 46, -1.1]] : [[180, clear ? 380 : 270, clear ? 80 : mode === 'boss' ? 34 : 52, i % 2 ? 0.9 : -0.9]];
  if (w.portals) d.portals = [i % 2 ? [48, 400, 300, 190] : [312, 400, 60, 190]];
  return d;
}

export const endless = { n: 0, mode: 'endless', goals: [], spawn: 5, wild: 0.04, bomb: 0.04, pegs: [], ice: [], fill: [], bars: [], portals: [], hard: 0, drops: Infinity };
