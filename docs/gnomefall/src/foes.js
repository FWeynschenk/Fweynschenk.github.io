// Gnome types, bosses and wave composition.
// res: multiplier per force. by: multiplier per card type. bits: props shown on the model.
import { clamp } from './util.js';
export const BIT = { barrel: 1, crown: 2, shield: 4, horn: 8, helmet: 16, spikes: 32, pack: 64, flame: 128, dome: 256, shards: 512, drill: 1024, hammer: 2048, pogo: 4096, broom: 8192, staff: 16384, rope: 32768, ghost: 65536 };
export const KINDS = {
  gnome: { name: 'Gnome', hat: 0xd8232a, mass: 1, speed: 2.9, scale: 1, pts: 10, dmg: 1, cost: 1, text: 'No special traits.' },
  runner: { name: 'Runner', hat: 0xf4b400, mass: 0.7, speed: 4.5, scale: 0.88, pts: 15, dmg: 1, cost: 1.3, nimble: true, res: { wind: 1.7 }, by: { trap: 0 }, text: 'Fast. Jumps over traps.' },
  powder: { name: 'Powder gnome', hat: 0x26262b, mass: 1.2, speed: 2.6, scale: 1.05, pts: 20, dmg: 1, cost: 1.4, bits: BIT.barrel, boom: true, res: { fire: 2 }, text: 'Explodes when it topples or burns.' },
  shield: { name: 'Guard', hat: 0x2f6fb0, mass: 1.25, speed: 2.6, scale: 1.06, pts: 20, dmg: 1, cost: 1.7, block: 1, res: { magnet: 1.6 }, text: 'Its shield absorbs the first push. Wind passes it, Magnet strips it.' },
  balloon: { name: 'Balloonist', hat: 0xf0567a, mass: 0.8, speed: 2.8, scale: 0.95, pts: 30, dmg: 1, cost: 2, balloon: 1, res: { wind: 1.4, blast: 1.5 }, text: 'Floats back to the road once. Blast pops the balloon.' },
  brute: { name: 'Brute', hat: 0x7a2a6e, mass: 4.5, speed: 2.3, scale: 1.6, pts: 50, dmg: 2, cost: 4.2, heavy: true, res: { wind: 0, magnet: 0, drop: 0, frost: 1.7 }, text: 'Heavy.' },
  cleat: { name: 'Climber', hat: 0x3f8f4a, mass: 1.3, speed: 2.7, scale: 1.05, pts: 25, dmg: 1, cost: 1.9, bits: BIT.spikes, grip: true, res: { wind: 0.25, launch: 1.9, impact: 0.7, frost: 0, drop: 1.5 }, text: 'Spiked boots.' },
  piper: { name: 'Piper', hat: 0xf07a1c, mass: 0.9, speed: 2.6, scale: 1, pts: 40, dmg: 1, cost: 2.4, bits: BIT.horn, res: { impact: 1.4 }, text: 'Nearby gnomes walk 40% faster and get up at once.' },
  iron: { name: 'Ironclad', hat: 0x8e9aa3, mass: 2.4, speed: 2.5, scale: 1.1, pts: 40, dmg: 2, cost: 3, bits: BIT.helmet, iron: true, res: { impact: 0.6, blast: 0.55, magnet: 3.2, wind: 0.6, spark: 2 }, text: 'Armoured. Passes on Spark.' },
  sapper: { name: 'Saboteur', hat: 0x5a4632, mass: 1, speed: 3.1, scale: 1, pts: 30, dmg: 1, cost: 2, bits: BIT.pack, saps: true, by: { trap: 1.6 }, text: 'Jams the first tower it passes for the whole wave.' },
  totem: { name: 'Totem', hat: 0xd8232a, mass: 2.2, speed: 2.5, scale: 1, pts: 10, dmg: 3, cost: 2.8, totem: true, res: { launch: 1.5 }, text: 'Three gnomes on one pair of legs. Splits when toppled.' },
  ember: { name: 'Ember', hat: 0xff6a1c, mass: 0.9, speed: 3.2, scale: 1, pts: 25, dmg: 1, cost: 1.6, bits: BIT.flame, el: 'fire', res: { fire: 0, frost: 0, blast: 0.6, water: 2 }, text: 'On fire. Blows up any Tar it walks into.' },
  diver: { name: 'Diver', hat: 0x1f9ec4, mass: 1.2, speed: 2.6, scale: 1.05, pts: 25, dmg: 1, cost: 1.7, bits: BIT.dome, el: 'water', res: { water: 0, fire: 0, tar: 0, frost: 2, spark: 1.8 }, text: 'Always wet. Freezes solid when chilled.' },
  icicle: { name: 'Icebeard', hat: 0x9fe4f5, mass: 1.6, speed: 2.4, scale: 1.12, pts: 30, dmg: 1, cost: 2.3, bits: BIT.shards, shell: 3, el: 'frost', res: { frost: 0, water: 0.5, wind: 0.6, fire: 2 }, text: 'Ice shell: pushes are 60% weaker until Fire melts it or three hits crack it.' },
  stone: { name: 'Stone gnome', hat: 0x8c8a84, coat: 0x9a968c, mass: 5, speed: 2, scale: 1.3, pts: 40, dmg: 2, cost: 3.4, heavy: true, stone: true, res: { wind: 0, magnet: 0, fire: 0, spark: 0, drop: 0, blast: 1.6 }, text: 'Very heavy. Blast cracks it down to an ordinary gnome.' },
  mole: { name: 'Mole', hat: 0xe0a63a, mass: 1.1, speed: 2.7, scale: 1, pts: 30, dmg: 1, cost: 2.1, bits: BIT.drill, dig: 1, res: { blast: 1.6, launch: 1.6 }, text: 'Walks underground for a third of the road. Blast and Launch dig it up.' },
  smith: { name: 'Smith', hat: 0x3a4148, mass: 1.5, speed: 2.4, scale: 1.08, pts: 40, dmg: 1, cost: 2.6, bits: BIT.hammer, forge: 3.2, res: { water: 1.6, spark: 1.5 }, text: 'Hands a shield to a gnome near it every 3 s.' },
  ghost: { name: 'Ghost', hat: 0xdfe8ff, coat: 0xcfd8f4, mass: 0.6, speed: 2.8, scale: 1, pts: 35, dmg: 1, cost: 2.3, bits: BIT.ghost, ghost: true, res: { impact: 0, launch: 0, drop: 0, magnet: 0, blast: 0.5, wind: 2, spark: 1.6 }, text: 'Solid things pass through it.' },
  pogo: { name: 'Pogo gnome', hat: 0x7ac043, mass: 0.85, speed: 3.1, scale: 0.95, pts: 30, dmg: 1, cost: 1.9, bits: BIT.pogo, pogo: 0.95, res: { frost: 0, tar: 0, launch: 1.8, wind: 1.6 }, text: 'Bounces, and passes over traps in the air.' },
  roped: { name: 'Rope team', hat: 0xc05a2a, mass: 1, speed: 2.7, scale: 0.96, pts: 15, dmg: 1, cost: 3.2, trio: true, bits: BIT.rope, res: { impact: 0.7, drop: 1.6 }, text: 'Three gnomes on one rope. The first to fall drags the others.' },
  janitor: { name: 'Janitor', hat: 0x5a72c4, mass: 1.05, speed: 2.9, scale: 1, pts: 30, dmg: 1, cost: 1.9, nimble: true, sweeps: true, bits: BIT.broom, by: { trap: 0, spell: 1.6 }, text: 'Sweeps away the first trap and every patch it reaches.' },
  wizard: { name: 'Wizard', hat: 0x5b2fa0, mass: 1, speed: 2.5, scale: 1.05, pts: 45, dmg: 1, cost: 2.6, bits: BIT.staff, ward: 4.6, by: { spell: 0.3, tower: 1.7 }, text: 'Spells are 60% weaker on gnomes near it.' },
  /* Bosses */
  king: { name: 'King', hat: 0xb3121d, mass: 8, speed: 1.9, scale: 2.3, pts: 400, dmg: 5, cost: 0, bits: BIT.crown, boss: true, heavy: true, stomp: 5.5, res: { wind: 0.4, magnet: 0.5, frost: 1.7, drop: 0 }, text: 'Stomps: jams nearby towers and makes gnomes run.' },
  baron: { name: 'Baron', hat: 0x2f6fb0, mass: 7, speed: 1.9, scale: 2.2, pts: 400, dmg: 5, cost: 0, bits: BIT.crown, boss: true, heavy: true, block: 2, reblock: 4.5, res: { wind: 0.6, magnet: 1.5, frost: 1.7, drop: 0 }, text: 'Raises a new shield every 4.5 s. Many small pushes wear it down.' },
  duke: { name: 'Duke', hat: 0xf0567a, mass: 5, speed: 2.1, scale: 2.1, pts: 400, dmg: 5, cost: 0, bits: BIT.crown, boss: true, balloon: 2, res: { wind: 0.7, magnet: 0.6, blast: 1.5 }, text: 'Floats back to the road twice.' },
  admiral: { name: 'Admiral', hat: 0x1f6f94, mass: 7, speed: 1.9, scale: 2.2, pts: 450, dmg: 5, cost: 0, bits: BIT.crown, boss: true, heavy: true, el: 'water', flood: 5.5, res: { water: 0, fire: 0, tar: 0, wind: 0.5, frost: 2, spark: 1.8, drop: 0 }, text: 'Every 5 s a wave washes Tar, Fire and Chill off every gnome.' },
  duchess: { name: 'Ice Duchess', hat: 0x9fe4f5, mass: 6.5, speed: 1.9, scale: 2.1, pts: 450, dmg: 5, cost: 0, bits: BIT.crown | BIT.shards, boss: true, heavy: true, shell: 4, reshell: 6.5, el: 'frost', res: { frost: 0, water: 0.5, wind: 0.5, fire: 2, drop: 0 }, text: 'Her ice shell grows back every 6 s.' },
  forge: { name: 'Forgemaster', hat: 0xff6a1c, mass: 8, speed: 1.85, scale: 2.2, pts: 500, dmg: 5, cost: 0, bits: BIT.crown | BIT.flame, boss: true, heavy: true, el: 'fire', scorch: 5, res: { fire: 0, frost: 0, blast: 0.7, wind: 0.5, magnet: 0.5, water: 2, drop: 0 }, text: 'Every 5 s sets the nearest tower on fire for 3.5 s.' },
  phantom: { name: 'Phantom', hat: 0xdfe8ff, coat: 0xcfd8f4, mass: 4.5, speed: 1.9, scale: 2.2, pts: 500, dmg: 5, cost: 0, bits: BIT.crown, boss: true, phase: 3, res: { wind: 1.7, magnet: 0.5, spark: 1.5, drop: 0 }, text: 'Turns into a ghost for 3 s, then solid for 3 s.' },
  tempest: { name: 'Tempest', hat: 0x5a72c4, mass: 7, speed: 1.95, scale: 2.2, pts: 500, dmg: 5, cost: 0, bits: BIT.crown | BIT.staff, boss: true, heavy: true, bolt: 4.2, res: { spark: 0, wind: 0.3, blast: 1.5, frost: 1.7, drop: 0 }, text: 'Lightning jams a tower for 4 s, every 4 s.' },
  digger: { name: 'Digger', hat: 0xe0a63a, mass: 6.5, speed: 2, scale: 2.1, pts: 500, dmg: 5, cost: 0, bits: BIT.crown | BIT.drill, boss: true, heavy: true, dig: 1, redig: 6, res: { wind: 0.4, magnet: 0.5, blast: 1.6, launch: 1.6, drop: 0 }, text: 'Digs in again and again. Blast and Launch dig it up.' },
  warden: { name: 'Warden', hat: 0x8e9aa3, mass: 9, speed: 1.8, scale: 2.2, pts: 500, dmg: 5, cost: 0, bits: BIT.helmet, boss: true, heavy: true, iron: true, res: { impact: 0.65, blast: 0.6, wind: 0.3, magnet: 2.2, spark: 1.6, frost: 1.7, drop: 0 }, text: 'Armoured.' },
  emperor: { name: 'Emperor', hat: 0xf4b400, mass: 9, speed: 1.65, scale: 2.7, pts: 1500, dmg: 10, cost: 0, bits: BIT.crown, boss: true, heavy: true, stomp: 6.5, block: 2, reblock: 7, calls: 4.5, res: { wind: 0.4, magnet: 0.6, frost: 1.7, drop: 0 }, text: 'Stomps, raises shields and calls more gnomes.' },
};
export const FORCE = { impact: 'Hit', blast: 'Blast', wind: 'Wind', magnet: 'Magnet', launch: 'Launch', fire: 'Fire', water: 'Water', frost: 'Chill', spark: 'Spark', tar: 'Tar', drop: 'Trapdoors', tower: 'Towers', trap: 'Traps', spell: 'Spells' };
const list = (k, f) => Object.entries({ ...KINDS[k].res, ...KINDS[k].by }).filter(([, v]) => f(v)).sort((a, b) => b[1] - a[1]).map(([q]) => FORCE[q]);
// [label, forces] rows for the interface.
export const traits = k => [['Weak to', list(k, v => v >= 1.4)], ['Resists', list(k, v => v > 0 && v <= 0.7)], ['Immune to', list(k, v => v === 0)]].filter(r => r[1].length);
// How well a card does against a gnome type: 1 is normal.
export function versus(d, k) { const K = KINDS[k]; if (!d.f) return 1; return Math.max(...d.f.map(f => K.res?.[f] ?? 1)) * (K.by?.[d.type] ?? 1); }
// Weighted over a wave: 1 good, -1 poor, 0 neither.
export function rate(d, wave) { if (!d.f || !wave?.length) return 0; let a = 0, b = 0; for (const { k } of wave) { const c = KINDS[k].cost || 7; a += c * Math.min(versus(d, k), 2); b += c; } return a / b >= 1.22 ? 1 : a / b <= 0.72 ? -1 : 0; }

const TIERS = [['runner', 'powder', 'shield', 'balloon', 'ember', 'diver', 'janitor'], ['brute', 'cleat', 'piper', 'icicle', 'mole', 'ghost', 'roped', 'pogo', 'wizard'], ['iron', 'sapper', 'totem', 'stone', 'smith']];
export const BOSSES = ['king', 'baron', 'duke', 'warden', 'admiral', 'duchess', 'forge', 'phantom', 'tempest', 'digger'];

export function pickFoes(L, r, last = []) {
  const pool = TIERS.slice(0, Math.min(L + 1, 3)).flat().filter(k => !last.includes(k) || r() < 0.3), n = L ? 3 : 2, out = [];
  if (L) { const hi = TIERS[Math.min(L, 2)]; out.push(hi[Math.floor(r() * hi.length)]); }
  while (out.length < n) { const k = pool[Math.floor(r() * pool.length)]; if (!out.includes(k)) out.push(k); }
  return out;
}
// L difficulty, w wave index, n waves in the level. boss may be null.
export function makeWave(L, w, n, foes, boss, r, count = 1) {
  const last = w === n - 1 && boss; let budget = (4.4 + L * 3.5 + L * L * 0.5 + w * (0.95 + L * 0.65)) * count; if (last) budget *= 0.62; if (!w) budget *= 1 - Math.min(L, 5) * 0.06;
  const a = foes[w % foes.length], b = foes[(w + 1 + Math.floor(r() * (foes.length - 1))) % foes.length], list = [];
  const share = w === 0 ? 0.25 : 0.35 + r() * 0.25, put = (k, amt) => { for (let c = clamp(Math.round(amt / KINDS[k].cost), 1, 5 + Math.floor(L)); c > 0; c--) { list.push(k); budget -= KINDS[k].cost; } };
  if (foes.length) { put(a, budget * share); if ((w > 1 || L > 0.3) && b !== a) put(b, budget * 0.35); } while (budget > 0.5) { list.push('gnome'); budget--; }
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  // Formation: two or three groups with a pause in between.
  const m = list.length, groups = m < 6 ? 2 : r() < 0.3 ? 2 : 3, span = Math.min(5.5 + m * 0.14, 9.5), out = list.map((k, i) => { const q = Math.min(Math.floor(i / m * groups), groups - 1), n = Math.ceil(m / groups); return { k, t: 0.3 + q * span / (groups - 1) + (i - q * m / groups) * Math.min(0.32, 2.4 / n) }; });
  if (last) out.push({ k: boss, t: 1.4 });
  return out.sort((x, y) => x.t - y.t);
}
export const tally = wave => { const m = new Map(); for (const g of wave) m.set(g.k, (m.get(g.k) || 0) + 1); return [...m].sort((a, b) => (KINDS[b[0]].boss ? 9 : 0) + b[1] - (KINDS[a[0]].boss ? 9 : 0) - a[1]); };

// Levels: waves per level, time of day.
export const RUN = { random: { waves: [5, 6, 6, 7, 8], biomes: [['meadow', 'autumn'], ['bog', 'coast', 'canyon', 'autumn'], ['snow', 'canyon', 'coast', 'bog'], ['volcano', 'haunt', 'snow', 'storm'], ['crown']] }, daily: { waves: [5, 6, 7], tier: [0, 2, 3.4] } };
