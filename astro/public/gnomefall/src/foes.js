// Gnome types, bosses and wave composition.
// res: push multipliers per kind of force. bits: props shown on the model.
import { clamp } from './util.js';
export const BIT = { barrel: 1, crown: 2, shield: 4, horn: 8, helmet: 16, spikes: 32, pack: 64 };
export const KINDS = {
  gnome: { name: 'Gnome', hat: 0xd8232a, mass: 1, speed: 2.9, scale: 1, pts: 10, dmg: 1, cost: 1, text: 'No special traits.' },
  runner: { name: 'Runner', hat: 0xf4b400, mass: 0.7, speed: 4.5, scale: 0.88, pts: 15, dmg: 1, cost: 1.3, nimble: true, res: { wind: 1.7 }, text: 'Fast. Jumps over traps.', weak: 'Wind' },
  powder: { name: 'Powder gnome', hat: 0x26262b, mass: 1.2, speed: 2.6, scale: 1.05, pts: 20, dmg: 1, cost: 1.4, bits: BIT.barrel, boom: true, text: 'Explodes when it topples.', weak: 'Its own neighbours' },
  shield: { name: 'Guard', hat: 0x2f6fb0, mass: 1.25, speed: 2.6, scale: 1.06, pts: 20, dmg: 1, cost: 1.7, block: 1, res: { magnet: 1.6 }, text: 'Its shield absorbs the first hit.', weak: 'Magnet, Wind' },
  balloon: { name: 'Balloonist', hat: 0xf0567a, mass: 0.8, speed: 2.8, scale: 0.95, pts: 30, dmg: 1, cost: 2, balloon: 1, res: { wind: 1.4 }, text: 'Floats back to the road once.', weak: 'Blast' },
  brute: { name: 'Brute', hat: 0x7a2a6e, mass: 4.5, speed: 2.3, scale: 1.6, pts: 50, dmg: 2, cost: 4.2, heavy: true, res: { wind: 0, magnet: 0 }, text: 'Heavy. Immune to Wind and Magnet.', weak: 'Chill' },
  cleat: { name: 'Climber', hat: 0x3f8f4a, mass: 1.3, speed: 2.7, scale: 1.05, pts: 25, dmg: 1, cost: 1.9, bits: BIT.spikes, grip: true, res: { wind: 0.25, launch: 1.9, impact: 0.75 }, text: 'Spiked boots. Immune to Chill, resists Wind.', weak: 'Launch, trapdoors' },
  piper: { name: 'Piper', hat: 0xf07a1c, mass: 0.9, speed: 2.6, scale: 1, pts: 40, dmg: 1, cost: 2.4, bits: BIT.horn, res: { impact: 1.4 }, text: 'Nearby gnomes walk 40% faster and get up at once.', weak: 'Shove, Poke' },
  iron: { name: 'Ironclad', hat: 0x8e9aa3, mass: 2.4, speed: 2.5, scale: 1.1, pts: 40, dmg: 2, cost: 3, bits: BIT.helmet, iron: true, res: { impact: 0.6, blast: 0.55, magnet: 3.2, wind: 0.6 }, text: 'Armour halves hits and blasts.', weak: 'Magnet' },
  sapper: { name: 'Saboteur', hat: 0x5a4632, mass: 1, speed: 3.1, scale: 1, pts: 30, dmg: 1, cost: 2, bits: BIT.pack, saps: true, res: { impact: 1.2 }, text: 'Jams the first tower it passes for the whole wave.', weak: 'Traps before the towers' },
  totem: { name: 'Totem', hat: 0xd8232a, mass: 2.2, speed: 2.5, scale: 1, pts: 10, dmg: 3, cost: 2.8, totem: true, text: 'Three gnomes on one pair of legs. Splits when toppled.', weak: 'Hard hits near an edge' },
  /* Bosses */
  king: { name: 'King', hat: 0xb3121d, mass: 8, speed: 1.9, scale: 2.3, pts: 400, dmg: 5, cost: 0, bits: BIT.crown, boss: true, heavy: true, stomp: 5.5, res: { wind: 0.4, magnet: 0.5 }, text: 'Stomps: jams nearby towers and makes gnomes run.', weak: 'Chill' },
  baron: { name: 'Baron', hat: 0x2f6fb0, mass: 7, speed: 1.9, scale: 2.2, pts: 400, dmg: 5, cost: 0, bits: BIT.crown, boss: true, heavy: true, block: 2, reblock: 4.5, res: { wind: 0.6, magnet: 0.9 }, text: 'Raises a new shield every 4.5 s.', weak: 'Magnet, many small hits' },
  duke: { name: 'Duke', hat: 0xf0567a, mass: 5, speed: 2.1, scale: 2.1, pts: 400, dmg: 5, cost: 0, bits: BIT.crown, boss: true, balloon: 2, res: { wind: 0.7, magnet: 0.6 }, text: 'Floats back to the road twice.', weak: 'Blast' },
  warden: { name: 'Warden', hat: 0x8e9aa3, mass: 9, speed: 1.8, scale: 2.2, pts: 500, dmg: 5, cost: 0, bits: BIT.helmet, boss: true, heavy: true, iron: true, res: { impact: 0.65, blast: 0.6, wind: 0.3, magnet: 2.2 }, text: 'Armour halves hits and blasts.', weak: 'Magnet, Chill' },
  emperor: { name: 'Emperor', hat: 0xf4b400, mass: 9, speed: 1.65, scale: 2.7, pts: 1500, dmg: 10, cost: 0, bits: BIT.crown, boss: true, heavy: true, stomp: 6.5, block: 2, reblock: 7, calls: 4.5, res: { wind: 0.4, magnet: 0.6 }, text: 'Stomps, raises shields and calls more gnomes.', weak: 'Chill' },
};
const TIERS = [['runner', 'powder', 'shield', 'balloon'], ['brute', 'cleat', 'piper'], ['iron', 'sapper', 'totem']];
export const BOSSES = ['king', 'baron', 'duke', 'warden'];

export function pickFoes(L, r, last = []) {
  const pool = TIERS.slice(0, Math.min(L + 1, 3)).flat().filter(k => !last.includes(k) || r() < 0.3), n = L ? 3 : 2, out = [];
  if (L) { const hi = TIERS[Math.min(L, 2)]; out.push(hi[Math.floor(r() * hi.length)]); }
  while (out.length < n) { const k = pool[Math.floor(r() * pool.length)]; if (!out.includes(k)) out.push(k); }
  return out;
}
// L level, w wave index, n waves in the level.
export function makeWave(L, w, n, foes, boss, r, count = 1) {
  const last = w === n - 1; let budget = (4.4 + L * 3.5 + L * L * 0.5 + w * (0.95 + L * 0.65)) * count; if (last) budget *= 0.62;
  const a = foes[w % foes.length], b = foes[(w + 1 + Math.floor(r() * (foes.length - 1))) % foes.length], list = [];
  const share = w === 0 ? 0.25 : 0.35 + r() * 0.25, put = (k, amt) => { for (let c = clamp(Math.round(amt / KINDS[k].cost), 1, 5 + Math.floor(L)); c > 0; c--) { list.push(k); budget -= KINDS[k].cost; } };
  put(a, budget * share); if (w > 1 || L > 0) put(b, budget * 0.35); while (budget > 0.5) { list.push('gnome'); budget--; }
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  // Formation: two or three groups with a pause in between.
  const m = list.length, groups = m < 6 ? 2 : r() < 0.3 ? 2 : 3, span = Math.min(5.5 + m * 0.14, 9.5), out = list.map((k, i) => { const q = Math.min(Math.floor(i / m * groups), groups - 1), n = Math.ceil(m / groups); return { k, t: 0.3 + q * span / (groups - 1) + (i - q * m / groups) * Math.min(0.32, 2.4 / n) }; });
  if (last) out.push({ k: boss, t: 1.4 });
  return out.sort((x, y) => x.t - y.t);
}
export const tally = wave => { const m = new Map(); for (const g of wave) m.set(g.k, (m.get(g.k) || 0) + 1); return [...m].sort((a, b) => (KINDS[b[0]].boss ? 9 : 0) + b[1] - (KINDS[a[0]].boss ? 9 : 0) - a[1]); };

// Levels: waves per level, time of day.
export const RUN = { random: { waves: [5, 6, 6, 7, 8], moods: ['day', 'gold', 'dusk', 'storm', 'night'] }, daily: { waves: [5, 6, 7], tier: [0, 2, 3.4] } };
