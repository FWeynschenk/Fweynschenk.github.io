import { LIVES, SEASON, PASS, PIGGY, STARTER, SKINS } from './data.js';
const KEY = 'smooshpit';
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}`;
export const seasonEnd = () => { const d = new Date(); return +new Date(d.getFullYear(), d.getMonth() + 1, 1); };

const fresh = () => ({
  level: 1, coins: 300, lives: LIVES.max, lifeAt: 0, tools: { pop: 0, grow: 0, shake: 0 }, seen: {},
  streak: 0, fails: 0, piggy: 0, best: 0, stars: {}, miles: [], daily: { day: '', n: 0 }, free: { day: '', n: 0 },
  season: { key: monthKey(), goo: 0, paid: false, got: [], gotPaid: [] },
  starterEnds: 0, starterDone: false, noads: false, skins: ['classic'], skin: 'classic',
  cap: 0, spent: { key: monthKey(), sum: 0 }, receipts: [], sound: true, buzz: true,
});

export const S = fresh();
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) for (const k in S) if (k in o) S[k] = o[k]; } catch {}
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
export const wipe = () => { Object.assign(S, fresh()); save(); };

export function give(r) {
  for (const [k, v] of Object.entries(r)) {
    if (k === 'coins') S.coins += v;
    else if (k === 'skin') { if (!S.skins.includes(v)) S.skins.push(v); else S.coins += SKINS.find(s => s.id === v).coins / 2; }
    else S.tools[k] += v;
  }
}

export const steps = () => Math.min(SEASON.length, Math.floor(S.season.goo / PASS.step));
export function claimable() {
  const out = [];
  for (let i = 0; i < steps(); i++) {
    if (!S.season.got.includes(i)) out.push([i, 'free']);
    if (S.season.paid && !S.season.gotPaid.includes(i)) out.push([i, 'paid']);
  }
  return out;
}
export function claim(i, side) { S.season[side === 'paid' ? 'gotPaid' : 'got'].push(i); give(SEASON[i][side]); }

// Clocks: lives refill, a new month starts a new season. Earned rewards are paid out, never lost.
export function tick(now = Date.now()) {
  if (S.lives >= LIVES.max) S.lifeAt = 0;
  else {
    if (!S.lifeAt) S.lifeAt = now + LIVES.minutes * 6e4;
    while (S.lives < LIVES.max && now >= S.lifeAt) { S.lives++; S.lifeAt += LIVES.minutes * 6e4; }
  }
  const m = monthKey();
  if (S.season.key !== m) { for (const [i, s] of claimable()) claim(i, s); S.season = { key: m, goo: 0, paid: false, got: [], gotPaid: [] }; }
  if (S.spent.key !== m) S.spent = { key: m, sum: 0 };
  // The starter pack is offered once. When the 48 hours are up it is really gone.
  if (!S.starterEnds && S.level >= STARTER.level) S.starterEnds = now + STARTER.hours * 36e5;
}
export const starterOn = () => !S.starterDone && S.starterEnds > Date.now();
export const piggyOn = () => S.level >= PIGGY.level;
