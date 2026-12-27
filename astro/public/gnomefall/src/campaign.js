// Campaign: 120 levels in 10 biomes, rewards, progress and decks. No drawing here.
import { BIOMES, HAZARDS } from './biomes.js';
import { KINDS, makeWave, versus } from './foes.js';
import { CARDS, KITS, TRINKETS, ROADS, mk, baseCost } from './cards.js';
import { clamp, hash, rng, shuffle, store } from './util.js';
import { roadShape } from './world.js';

export const PER = 12, LIVES = 10, DECK_MIN = 10, DECK_MAX = 16, UP_PRICE = [180, 280, 420], COINS = { clear: 30, star: 15 };
export const STARTER = ['shove', 'poke', 'glove', 'fan', 'cracker', 'banana', 'wall', 'spring'];
// Cards in the order they unlock, one row per biome. A counter comes just before the gnome that needs it.
const CARDROWS = [
  ['cannon', 'plan', 'mine', 'gust', 'battery', 'bomb'],
  ['hammer', 'dizzy', 'hose', 'spinner', 'splash', 'sign'],
  ['match', 'tar', 'puddle', 'magnet', 'swap', 'boulder'],
  ['ice', 'frost', 'feather', 'catapult', 'domino'],
  ['door', 'torch', 'harpoon', 'coals', 'anvil'],
  ['flame', 'hive', 'drums', 'wheel', 'twister'],
  ['pump', 'tesla', 'bumper', 'lightning', 'over'],
  ['blizzard', 'crank', 'wrecker', 'flood', 'permit'],
  ['moon', 'metro', 'twice', 'meteor', 'prism'],
  ['tilt', 'geyser', 'duck', 'hole', 'tools'],
];
const KITROW = ['tinker', 'storm', 'pyro', 'frost'], NOT = ['map', 'acorn'];
const TRK = ['wax', 'fuse', 'gloves', 'oil', 'umbrella', 'tile', 'copper', 'watch', 'bells', 'bucket', 'flint', 'purse', 'lunch', 'lens', 'bell', 'lantern', 'anvil', 'duckling'];
const COND = ['narrow', 'crowd', 'wide', 'vets', 'steep', 'bare', 'guard', 'rusty'];
export const GOALS = {
  clean: { text: () => 'Lose no lives', ok: g => g.lost === 0 }, chain: { text: n => `Chain of ${n}`, ok: (g, n) => g.best >= n },
  towers: { text: n => `Play at most ${n} towers`, ok: (g, n) => g.built <= n }, spells: { text: n => `Play at most ${n} spells`, ok: (g, n) => g.cast <= n },
};
// Levels that tested harder than their neighbours.
const EASE = { 35: 0.3, 77: 0.7, 78: 0.8, 80: 0.3, 89: 0.9, 96: 1.1, 102: 0.5, 110: 0.5, 111: 0.7, 117: 0.5 };
function build() {
  const out = [], known = [], trk = TRK.slice(); let shape = '';
  BIOMES.forEach((B, b) => {
    const cards = CARDROWS[b].slice(), own = []; let kit = KITROW[b];
    for (let i = 0; i < PER; i++) {
      const n = b * PER + i, r = rng(hash('camp' + n)), last = i === PER - 1, mid = i === 5 && B.mini, intro = B.foes.find(f => f[0] === i)?.[1]; if (intro) { own.push(intro); known.push(intro); }
      let seed = hash('road' + n); while (roadShape(seed).name === shape) seed = hash('road' + seed); shape = roadShape(seed).name;
      // Gnomes: the newest one, one from this biome, then older ones.
      const foes = [], add = k => k && !foes.includes(k) && foes.push(k), old = shuffle(known.slice(), r); add(intro); if (!intro && own.length) add(own[Math.floor(r() * own.length)]); const want = !known.length ? 0 : b ? (n % 3 === 0 && b > 2 ? 4 : 3) : i > 6 ? 2 : 1; while (foes.length < want && old.length) add(old.pop());
      const cond = b && !intro && !last && !mid && r() < 0.62 ? (q => (i ? q : 'quiet'))(COND[Math.floor(r() * COND.length)]) : 'quiet', haz = B.haz === 'any' ? Object.keys(HAZARDS)[Math.floor(r() * 5)] : B.haz && (i > 0 || b > 4) ? B.haz : null;
      const waves = last ? 7 : mid ? 6 : 5, tier = 0.05 + 4.3 * (n / 119) ** 0.82 + (i / PER) * 0.45 - 0.2 - (i === 0 && b ? 0.25 : 0) - (B.ease || 0) - (EASE[n] || 0);
      const gt = ['clean', 'chain', 'towers', 'spells'][(i + b) % 4], goal = { t: gt, n: gt === 'chain' ? 4 + b + (last ? 1 : 0) : gt === 'towers' ? (waves > 5 ? 4 : 3) + (b > 4 ? 1 : 0) : gt === 'spells' ? waves : 0 };
      const reward = last ? { trinket: trk.shift() } : i === 5 ? (kit ? { kit } : { trinket: trk.shift() }) : [0, 1, 3, 4, 7, 9].includes(i) && cards.length ? { card: cards.shift() } : i === 8 && b >= 8 && trk.length ? { trinket: trk.shift() } : { coins: 60 + b * 10 };
      out.push({ n, b, i, seed, waves, tier, cond, haz, foes, boss: last ? B.boss : mid || null, goal, reward, intro });
    }
  });
  return out;
}
export const LEVELS = build();
export const waveOf = (l, w) => (w < l.waves ? makeWave(l.tier, w, l.waves, l.foes, l.boss, rng(hash(`${l.seed}|wave|0|${w}`)), (ROADS[l.cond].count || 1) * (1 - help(l.n))) : null);
export const allWaves = l => Array.from({ length: l.waves }, (_, w) => waveOf(l, w)).flat();

/* ---------- Progress ---------- */
export const fresh = () => ({ top: 0, st: {}, deck: ['shove', 'shove', 'shove', 'poke', 'poke', 'glove', 'glove', 'fan', 'cracker', 'cracker', 'banana', 'spring'], kit: 'brawler', trk: [], up: [], coins: 0, seen: [], fail: {} });
export let camp = { ...fresh(), ...store.get('camp', {}) };
export const setCamp = c => { camp = c; };
// After three losses on a level it sends fewer gnomes: 10% per loss, at most 30%.
export const help = n => clamp(((camp.fail || {})[n] || 0) - 2, 0, 3) * 0.1;
export const saveCamp = () => store.set('camp', camp);
const got = key => LEVELS.slice(0, camp.top).map(l => l.reward[key]).filter(Boolean);
export const cards = () => [...STARTER, ...got('card')], kits = () => ['brawler', ...got('kit')], trinkets = () => got('trinket');
export const levelFor = (key, id) => LEVELS.find(l => l.reward[key] === id)?.n ?? -1;
export const slots = () => (camp.top >= 84 ? 3 : camp.top >= 48 ? 2 : camp.top >= 12 ? 1 : 0);
export const maxOf = id => (CARDS[id].rar === 2 ? 1 : 3);
export const isUp = id => camp.up.includes(id);
export const starsOf = n => { const m = camp.st[n] || 0; return (m & 1) + (m >> 1 & 1) + (m >> 2 & 1); };
export const totalStars = (b = -1) => Object.keys(camp.st).reduce((a, n) => a + (b < 0 || Math.floor(n / PER) === b ? starsOf(n) : 0), 0);
// Result of a level: stars, coins and what it unlocked.
export function complete(l, g, won) {
  const first = won && l.n === camp.top, before = starsOf(l.n), mask = won ? 1 | (g.lost <= 3 ? 2 : 0) | (GOALS[l.goal.t].ok(g, l.goal.n) ? 4 : 0) : 0; let coins = g.gold; camp.fail ??= {}; if (won) delete camp.fail[l.n]; else camp.fail[l.n] = (camp.fail[l.n] || 0) + 1;
  if (won) camp.st[l.n] = (camp.st[l.n] || 0) | mask; coins += (starsOf(l.n) - before) * COINS.star; if (first) { camp.top = Math.min(l.n + 1, LEVELS.length); coins += COINS.clear + (l.reward.coins || 0); }
  camp.coins += coins; saveCamp(); return { mask, coins, first, reward: first ? l.reward : null, slot: first && [12, 48, 84].includes(camp.top) };
}
// How well a card suits a level, from 0 (useless) to 2.
export function suits(id, wave) { const d = CARDS[id]; if (!d.f || !wave.length) return 1; let a = 0, b = 0; for (const { k } of wave) { const c = KINDS[k].cost || 7; a += c * Math.min(versus(d, k), 2); b += c; } return a / b; }
const BASE = { shove: 1.0, poke: 0.75, glove: 1.25, fan: 1.0, cracker: 1.0, banana: 0.8, wall: 0.55, spring: 0.95, cannon: 1.3, spinner: 1.3, wrecker: 1.5, hammer: 1.3, harpoon: 1.35, tesla: 1.3, catapult: 1.25, hose: 1.1, torch: 0.9, magnet: 1.0, hive: 0.8, frost: 0.9, pump: 0.8, sign: 0.9, wheel: 0.9, metro: 0.8, mine: 1.0, domino: 1.15, door: 1.0, bumper: 1.1, geyser: 1.2, ice: 0.8, tar: 0.7, puddle: 0.55, coals: 0.7, gust: 0.95, bomb: 1.2, boulder: 1.25, dizzy: 0.7, feather: 0.6, match: 0.45, blizzard: 0.9, moon: 0.7, twister: 1.3, tilt: 1.3, duck: 1.35, hole: 1.4, splash: 1.05, flame: 0.75, anvil: 1.05, lightning: 1.2, flood: 1.15, meteor: 1.35, battery: 0.95, plan: 0.9, swap: 0.4, over: 0.6, drums: 0.5, permit: 0.8, twice: 0.6, tools: 0.6, crank: 0.6, prism: 0.4 };
export function autoDeck(l) {
  const wave = allWaves(l), v = id => (BASE[id] || 0.7) * clamp(suits(id, wave), 0.15, 1.7) * (isUp(id) ? 1.25 : 1) * [1.12, 1.12, 0.94, 0.78][baseCost(mk(id, isUp(id)))], by = t => cards().filter(id => CARDS[id].type === t).sort((a, b) => v(b) - v(a)), deck = [], put = (list, n, each) => { for (const id of list) for (let i = 0; i < Math.min(each, maxOf(id)) && n > 0; i++, n--) deck.push(id); };
  put(by('tower'), 5, 2); put(by('trap'), 2, 1); put(by('spell'), 5, 2); put(by('trick').filter(id => v(id) > 0.75), 2, 1); while (deck.length < DECK_MIN) deck.push('shove'); return deck;
}
export const deckCards = () => camp.deck.map(id => mk(id, isUp(id)));
export const avgCost = () => camp.deck.reduce((a, id) => a + baseCost(mk(id, isUp(id))), 0) / Math.max(1, camp.deck.length);
export { KITS, TRINKETS, NOT };
