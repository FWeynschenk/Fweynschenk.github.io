import { rng } from './sim.js';
import { WORLDS, SIZE } from './worlds.js';
import budget from './budget.js';

export const COUNT = 60;                      // tuned levels; after these, 21-60 repeat with new drops
export const index = n => n <= COUNT ? n : 21 + ((n - COUNT - 1) % 40);
export const worldOf = n => Math.floor((index(n) - 1) / SIZE);
export const hardness = n => n % 10 === 0 ? 2 : n % 5 === 0 ? 1 : 0;

// Share of attempts the tuning bot should win on the first try.
export function target(n) {
  if (n <= 3) return 0.98;
  if (n <= 9) return n === 5 ? 0.8 : 0.92;
  return [0.8, 0.52, 0.36][hardness(n)] - Math.min(0.08, n / 700);
}

export function level(n) {
  const i = index(n), k = i % 5, rand = rng(i * 7919);
  let goals;
  if (i <= 5) goals = [[[3, 1]], [[4, 1]], [[4, 2]], [[5, 1]], [[5, 1], [4, 2]]][i - 1];
  else if (i <= 20) goals = [[[6, 1], [4, 2]], [[5, 1]], [[4, 3]], [[5, 2]], [[6, 1]]][k];
  else goals = [[[7, 1]], [[6, 1]], [[5, 3]], [[6, 1], [5, 1]], [[6, 2]]][k];
  const d = { n, goals, spawn: i < 3 ? 3 : i < 12 ? 4 : 5, pegs: [], ice: [], hard: hardness(i), drops: budget[i - 1] ?? 99 };
  const w = WORLDS[d.world = worldOf(n)];
  d.phys = w.phys;
  const at = (a, b) => a + rand() * (b - a);
  if (i >= 6 && i % 4 === 2) d.pegs.push([at(90, 130), at(330, 380), 13], [at(230, 270), at(330, 380), 13]);
  if (i >= 11 && i % 4 === 3) d.pegs.push([at(130, 230), at(400, 440), 20, { bounce: 260 }]);
  if (i >= 26 && i % 6 === 1) d.pegs.push([180, 340, 16, { sway: 95 }]);
  if (i >= 12 && i % 4 === 0) for (const x of [80, 180, 280]) d.ice.push([1 + Math.floor(rand() * 3), x + at(-15, 15), at(410, 450)]);
  if (w.mushrooms) for (const p of d.pegs) p[3] = { bounce: 230 };
  return d;
}

export const endless = { n: 0, goals: [], spawn: 5, pegs: [], ice: [], hard: 0, drops: Infinity };
