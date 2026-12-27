// Cards, keywords, kits, trinkets, roads and daily gimmicks. Data only.
// Text: {a|b} is base|upgraded, *Word* is a keyword with a definition in KEYWORDS.
export const TYPES = { tower: 'Tower', trap: 'Trap', spell: 'Spell', trick: 'Trick' };

export const KEYWORDS = {
  Tower: 'Stays on its pad until the level ends. The same tower on the same pad gains a level.',
  Trap: 'Placed on the road at any time. Stays until used up; patches last one wave.',
  Spell: 'Can only be cast while a wave is running.',
  Exhaust: 'Leaves the deck until the level ends.',
  Keep: 'Not discarded at the end of the wave.',
  Opener: 'Always in the first hand of a level.',
  Fleeting: 'Exhausts if it is still in your hand when the wave ends.',
  Echo: 'The first time you play it each wave, a free Fleeting copy goes to your hand.',
  Combo: '50% stronger if you already played a card this wave.',
  Quick: 'Draw a card when you play it.',
  Thrifty: 'Costs 1 less.',
  Unplayable: 'Cannot be played.',
  Chill: 'No grip. Slides when pushed and stays down longer.',
  Tar: 'Walks at half speed. Fire and Blast set it off for a second explosion.',
  Light: 'Weighs half as much until it falls.',
  Dizzy: 'Walks back the way it came.',
  Wobble: 'Every hit makes the next push stronger.',
  Blast: 'Throws gnomes outward, pops balloons, ignites Tar.',
  Wind: 'Steady push. Passes shields.',
  Magnet: 'Pulls. Strips shields.',
  Launch: 'Throws upward.',
  Hit: 'Fists, balls and other solid things.',
  Fire: 'Burning gnomes run and swerve. Melts Chill, ignites Tar and powder.',
  Water: 'Pushes and makes Wet. Puts out Fire, washes off Tar.',
  Wet: 'Freezes solid when Chilled. Passes on Spark.',
  Spark: 'Knocks a gnome down, then jumps to Wet or iron gnomes nearby.',
};
// Keywords that can be engraved on a card.
export const ENGRAVE = ['Keep', 'Opener', 'Echo', 'Combo', 'Quick', 'Thrifty'];

const T = 'tower', R = 'trap', S = 'spell', K = 'trick';
export const CARDS = {
  /* Towers */
  glove: { name: 'Boxing glove', type: T, f: ['impact'], cost: 1, rar: 0, text: 'Punches a gnome across the road every {2.6|1.9} s.' },
  fan: { name: 'Fan', type: T, f: ['wind'], cost: 1, rar: 0, text: '*Wind* blows across the road{| 40% harder}.' },
  frost: { name: 'Froster', type: T, f: ['frost'], cost: 1, rar: 0, text: '*Chill*s gnomes on {a|a wide} stretch of road.' },
  pump: { name: 'Tar pump', type: T, f: ['tar'], cost: 1, rar: 0, text: 'Covers {a|a wide} stretch of road in *Tar*.' },
  spinner: { name: 'Sweeper', type: T, f: ['impact'], cost: 2, rar: 1, text: 'A rotating arm sweeps the road{| faster}.' },
  cannon: { name: 'Cannon', type: T, f: ['impact'], cost: 2, rar: 1, text: 'Fires {iron|heavy iron} balls at the gnome in front.' },
  magnet: { name: 'Magnet', type: T, f: ['magnet'], cost: 2, rar: 1, text: '*Magnet* pulls gnomes to its edge{| 40% harder}.' },
  sign: { name: 'Signpost', type: T, cost: 1, rar: 1, text: 'Draw {1|2} more each wave.' },
  wheel: { name: 'Windmill', type: T, cost: 2, up: { cost: 1 }, rar: 2, text: '1 more energy each wave.' },
  wrecker: { name: 'Wrecking ball', type: T, f: ['impact'], cost: 3, up: { cost: 2 }, rar: 2, text: 'A heavy ball swings across the road.' },
  hose: { name: 'Fire hose', type: T, f: ['water'], cost: 1, rar: 0, text: 'A jet of *Water* across the road{|, 40% harder}.' },
  torch: { name: 'Flamethrower', type: T, f: ['fire'], cost: 1, rar: 0, text: 'Sets gnomes in front of it on *Fire* for {2.5|4} s.' },
  hammer: { name: 'Pile driver', type: T, f: ['launch'], cost: 2, rar: 0, text: '*Launch*es gnomes in front of it every {3.4|2.6} s.' },
  hive: { name: 'Beehive', type: T, cost: 1, rar: 1, text: 'Makes a gnome *Dizzy* for {2|3} s, every 3 s. Not the same gnome twice in 8 s.' },
  tesla: { name: 'Tesla coil', type: T, f: ['spark'], cost: 2, rar: 1, text: '*Spark* every 2.4 s. Jumps {3|5} times.' },
  harpoon: { name: 'Harpoon', type: T, f: ['impact'], cost: 2, rar: 1, text: 'Pulls the gnome in front off the road every {3.6|2.8} s. Long reach.' },
  catapult: { name: 'Catapult', type: T, f: ['blast'], cost: 2, rar: 1, text: 'Throws a *Blast* at the biggest crowd anywhere, every {5|4} s.' },
  metro: { name: 'Metronome', type: T, cost: 2, up: { cost: 1 }, rar: 2, text: 'Towers near it work 40% faster.' },
  /* Traps */
  banana: { name: 'Banana peel', type: R, f: ['impact'], cost: 0, rar: 0, aim: 'spot', len: 0.9, text: 'Topples {2|4} gnomes and makes them *Dizzy*.' },
  mine: { name: 'Mine', type: R, f: ['blast'], cost: 1, rar: 0, aim: 'circle', len: 3.1, text: '{*Blast*|Big *Blast*} when a gnome steps on it.' },
  ice: { name: 'Black ice', type: R, f: ['frost'], cost: 1, rar: 0, aim: 'circle', len: 3.4, text: '*Chill*s gnomes on it, this wave.', up: { kw: ['Quick'] } },
  tar: { name: 'Tar patch', type: R, f: ['tar'], cost: 0, rar: 0, aim: 'circle', len: 3.2, text: 'Covers gnomes in *Tar*, this wave.', up: { kw: ['Quick'] } },
  spring: { name: 'Trampoline', type: R, f: ['launch'], cost: 1, rar: 0, aim: 'side', len: 2.4, text: '*Launch*es {4|7} gnomes off one side.' },
  wall: { name: 'Barricade', type: R, cost: 1, rar: 1, aim: 'wall', len: 0.6, text: 'Holds the crowd for {4|6} s after they reach it.' },
  domino: { name: 'Dominoes', type: R, f: ['impact'], cost: 1, rar: 1, aim: 'up', len: 7.5, text: '{6|8} slabs topple onto the first gnomes to arrive.' },
  door: { name: 'Trapdoor', type: R, f: ['drop'], cost: 2, rar: 1, aim: 'spot', len: 1, text: 'Drops {3|5} gnomes through the road.' },
  puddle: { name: 'Puddle', type: R, f: ['water'], cost: 0, rar: 0, aim: 'circle', len: 3.2, text: 'Makes gnomes *Wet*, this wave.', up: { kw: ['Quick'] } },
  coals: { name: 'Hot coals', type: R, f: ['fire'], cost: 1, rar: 0, aim: 'circle', len: 2.8, text: 'Sets gnomes on *Fire*, this wave.', up: { kw: ['Quick'] } },
  bumper: { name: 'Bumper', type: R, f: ['impact'], cost: 1, rar: 1, aim: 'spot', len: 1, text: 'Bounces {6|10} gnomes away from it.' },
  geyser: { name: 'Geyser', type: R, f: ['launch', 'water'], cost: 2, rar: 2, aim: 'circle', len: 1.9, kw: ['Exhaust'], text: '*Launch*es gnomes and makes them *Wet* every {5|3.5} s, all level.' },
  /* Spells */
  shove: { name: 'Shove', type: S, f: ['impact'], cost: 1, rar: -1, aim: 'side', len: 3.6, text: 'A giant hand sweeps gnomes off one side{|, 40% harder}.' },
  poke: { name: 'Poke', type: S, f: ['impact'], cost: 0, rar: 0, aim: 'spot', len: 1.2, text: 'Punches one gnome{| very hard} away from you.' },
  cracker: { name: 'Firecracker', type: S, f: ['blast'], cost: 1, rar: 0, aim: 'circle', len: 2.7, text: 'Small *Blast*{| with 40% more force}.' },
  gust: { name: 'Gust', type: S, f: ['wind'], cost: 1, rar: 0, aim: 'side', len: 9, kw: ['Echo'], text: '*Wind* across a long stretch of road{|, 40% harder}.' },
  dizzy: { name: 'Pinwheel', type: S, cost: 1, rar: 0, aim: 'circle', len: 3.6, text: 'Makes gnomes *Dizzy* for {3|5} s.' },
  feather: { name: 'Feather dust', type: S, cost: 0, rar: 0, aim: 'circle', len: 3.8, kw: ['Keep'], text: 'Makes gnomes *Light*.', up: { kw: ['Keep', 'Quick'] } },
  match: { name: 'Match', type: S, f: ['fire'], cost: 0, rar: 0, aim: 'all', kw: ['Keep'], text: 'Ignites everyone in *Tar*.', up: { kw: ['Keep', 'Quick'] } },
  bomb: { name: 'Bomb', type: S, f: ['blast'], cost: 2, rar: 1, aim: 'circle', len: 4.1, text: 'Large *Blast*{| with 40% more force}.' },
  boulder: { name: 'Boulder', type: S, f: ['impact'], cost: 2, rar: 1, aim: 'up', len: 14, text: 'Rolls down the road to the burrow{|. Heavier}.' },
  blizzard: { name: 'Blizzard', type: S, f: ['frost'], cost: 1, rar: 1, aim: 'all', text: '*Chill*s every gnome for {4|7} s.' },
  moon: { name: 'Low gravity', type: S, cost: 1, rar: 1, aim: 'all', text: 'Everything flies further for {5|8} s.' },
  twister: { name: 'Twister', type: S, cost: 2, rar: 1, aim: 'up', len: 12, text: 'Travels down the road for {4|5} s, throwing gnomes.' },
  tilt: { name: 'Tilt', type: S, cost: 2, rar: 2, aim: 'all', kw: ['Exhaust'], text: 'Tips the whole world sideways for {2.4|3.2} s.' },
  duck: { name: 'Giant duck', type: S, f: ['impact'], cost: 3, rar: 2, aim: 'circle', len: 4.6, text: 'Lands hard, then bounces down the road{|. Heavier}.' },
  hole: { name: 'Black hole', type: S, cost: 3, up: { cost: 2 }, rar: 2, aim: 'circle', len: 7, kw: ['Exhaust'], text: 'Drags gnomes in, then hurls them out.' },
  splash: { name: 'Water balloon', type: S, f: ['water'], cost: 1, rar: 0, aim: 'circle', len: 3.4, text: '*Water* throws gnomes outward{|, 40% harder}.' },
  flame: { name: 'Flare', type: S, f: ['fire'], cost: 1, rar: 0, aim: 'circle', len: 3.4, text: 'Sets gnomes on *Fire* for {3|5} s.' },
  anvil: { name: 'Anvil', type: S, f: ['impact', 'launch'], cost: 1, rar: 1, aim: 'spot', len: 1.4, text: 'Hits one gnome very hard and *Launch*es the ones around it{|, 40% harder}.' },
  lightning: { name: 'Lightning', type: S, f: ['spark'], cost: 2, rar: 1, aim: 'spot', len: 1.8, text: 'Strong *Spark*. Jumps {4|7} times, also to dry gnomes.' },
  flood: { name: 'Flood', type: S, f: ['water'], cost: 2, rar: 1, aim: 'up', len: 14, text: 'A wave of *Water* sweeps gnomes back down the road{|, 40% harder}.' },
  meteor: { name: 'Meteor', type: S, f: ['blast', 'fire'], cost: 3, up: { cost: 2 }, rar: 2, aim: 'circle', len: 4.6, text: 'Huge *Blast*. Sets everyone near it on *Fire*.' },
  /* Tricks */
  battery: { name: 'Battery', type: K, cost: 0, rar: 0, kw: ['Exhaust'], text: 'Gain {2|3} energy.' },
  plan: { name: 'Blueprints', type: K, cost: 1, rar: 0, text: 'Draw {3|4} cards.' },
  swap: { name: 'Second thoughts', type: K, cost: 0, rar: 0, text: 'Discard your hand, then draw as many{| plus 1}.' },
  over: { name: 'Overtime', type: K, cost: 1, rar: 1, text: 'Towers work {2|3} times as fast this wave.' },
  drums: { name: 'War drums', type: K, cost: 1, rar: 1, text: 'Each card you play this wave makes pushes {12|18}% stronger.' },
  permit: { name: 'Permit', type: K, cost: 0, rar: 1, text: 'The next tower costs nothing.', kw: ['Exhaust'], up: { kw: [] } },
  twice: { name: 'Double take', type: K, cost: 1, up: { cost: 0 }, rar: 2, text: 'The next spell is cast twice.' },
  tools: { name: 'Toolbox', type: K, cost: 1, up: { cost: 0 }, rar: 2, kw: ['Exhaust'], text: 'Upgrades your hand until the level ends.' },
  crank: { name: 'Crank', type: K, cost: 1, up: { cost: 0 }, rar: 1, text: 'Every tower with a timer strikes at once.' },
  prism: { name: 'Prism', type: K, cost: 1, up: { cost: 0 }, rar: 1, text: 'Gnomes have no resistances or immunities this wave.' },
  /* Junk */
  rust: { name: 'Rust', type: K, cost: 0, rar: -2, kw: ['Unplayable'], text: 'Takes up space.' },
};
// Which cards a keyword can be engraved on.
export const canEngrave = (c, k) => !has(c, k) && CARDS[c.id].rar > -2 && (k === 'Combo' || k === 'Echo' ? CARDS[c.id].type === 'spell' : k !== 'Thrifty' || baseCost(c) > 0);
export const PRICE = { card: [28, 42, 65], trinket: 85, upgrade: 35, remove: 35, engrave: 45, lives: 30 };
export const POWER = [1, 1.4, 1.85];

export const KITS = {
  brawler: { name: 'Brawler', text: 'Every third spell in a wave gives 1 energy.', deck: ['shove', 'shove', 'shove', 'shove', 'poke', 'poke', 'cracker', 'glove', 'wall'], art: 'glove' },
  tinker: { name: 'Tinkerer', text: 'The first tower each wave costs 1 less.', deck: ['shove', 'shove', 'shove', 'glove', 'fan', 'fan', 'cracker', 'spring', 'plan'], art: 'cannon' },
  frost: { name: 'Frostkeeper', text: 'Pushes are 50% stronger on *Chill*ed gnomes.', deck: ['shove', 'shove', 'shove', 'gust', 'gust', 'ice', 'ice', 'frost', 'banana'], art: 'frost' },
  pyro: { name: 'Pyrotechnician', text: '*Blast*s reach 25% further.', deck: ['shove', 'shove', 'shove', 'cracker', 'cracker', 'mine', 'mine', 'tar', 'match'], art: 'bomb' },
  storm: { name: 'Rainmaker', text: 'Pushes are 40% stronger on *Wet* gnomes.', deck: ['shove', 'shove', 'shove', 'splash', 'splash', 'puddle', 'hose', 'cracker', 'poke'], art: 'splash' },
};

export const TRINKETS = {
  gloves: { name: 'Heavy gloves', text: 'Pushes are 15% stronger.', sim: 'force' },
  wax: { name: 'Floor wax', text: 'Gnomes have 25% less grip.', sim: 'grip' },
  lunch: { name: 'Small lunch', text: 'Gnomes weigh 12% less.', sim: 'light' },
  oil: { name: 'Machine oil', text: 'Towers work 20% faster.', sim: 'drill' },
  bells: { name: 'Ear plugs', text: 'Toppled gnomes stay down 40% longer.', sim: 'daze' },
  tile: { name: 'Spare parts', text: 'Peels, trampolines and trapdoors work 2 more times.', sim: 'parts' },
  fuse: { name: 'Spare fuse', text: '2 more energy in the first wave of a level.' },
  watch: { name: 'Pocket watch', text: 'Draw 1 more each wave.' },
  bell: { name: 'Brass bell', text: 'First chain of 6 in a wave: 1 energy and draw 1.' },
  acorn: { name: 'Acorn', text: 'Gain 3 more lives after each level.' },
  purse: { name: 'Purse', text: '40% more gold.' },
  umbrella: { name: 'Umbrella', text: 'The first gnome to get through each level costs no lives.' },
  lantern: { name: 'Lantern', text: 'Draw 1 when a card exhausts.' },
  map: { name: 'Old map', text: 'One more road to choose from.' },
  anvil: { name: 'Anvil', text: 'The first tower each level comes upgraded.' },
  lens: { name: 'Lens', text: 'One more card in every card choice.' },
  bucket: { name: 'Bucket', text: '*Wet* lasts twice as long.', sim: 'wet' },
  flint: { name: 'Flint', text: '*Fire* burns 60% longer.', sim: 'flint' },
  copper: { name: 'Copper wire', text: '*Spark* jumps 2 more times.', sim: 'wire' },
  duckling: { name: 'Duckling', text: 'A giant duck joins every boss wave.' },
};

// Road conditions offered before each level. hard: better reward.
export const ROADS = {
  quiet: { name: 'Quiet', text: 'No changes.' },
  narrow: { name: 'Narrow', text: 'The edges are closer. 5 tower pads.', half: 1.6, pads: 5 },
  crowd: { name: 'Crowded', text: '35% more gnomes.', hard: 1, count: 1.35 },
  wide: { name: 'Wide', text: 'The edges are further away.', hard: 1, half: 2.45 },
  vets: { name: 'Veterans', text: 'Gnomes weigh 30% more.', hard: 1, mass: 1.3 },
  steep: { name: 'Downhill', text: 'Gnomes walk 25% faster.', hard: 1, speed: 1.25 },
  bare: { name: 'Bare', text: '3 tower pads.', hard: 1, pads: 3 },
  guard: { name: 'Guarded', text: 'Every third gnome carries a shield.', hard: 1, shields: 3 },
  rusty: { name: 'Rusty', text: 'Two Rust cards in your deck.', hard: 1, rust: 2 },
};

// Daily only. One per day, in rotation.
export const GIMMICKS = [
  { id: 'quake', name: 'Earthquake', text: 'The road rocks from side to side.', mood: 'gold', count: 1.25 },
  { id: 'duck', name: 'Duck day', text: 'A giant duck lands somewhere every wave.', mood: 'day', count: 1.3 },
  { id: 'moon', name: 'On the moon', text: 'A third of the gravity.', mood: 'night', count: 1.3 },
  { id: 'powder', name: 'Powder keg', text: 'Every gnome explodes when it topples.', mood: 'dusk', count: 1.35 },
  { id: 'giant', name: 'Giants', text: 'Half as many gnomes, much bigger.', mood: 'storm', count: 0.55 },
  { id: 'wild', name: 'Wild prices', text: 'Every card you draw costs 0 to 3 at random.', mood: 'dusk', count: 1 },
  { id: 'swarm', name: 'Swarm', text: 'Twice as many gnomes, half the size.', mood: 'gold', count: 2 },
  { id: 'ice', name: 'Ice age', text: 'The whole road is frozen.', mood: 'cold', count: 1.75 },
];

/* ---------- Card instances: { id, up, eng: [] } ---------- */
export const mk = (id, up = false, eng = []) => ({ id, up, eng });
export const def = c => CARDS[c.id];
export const words = c => { const d = def(c), k = (c.up && d.up?.kw) || d.kw || []; return [...new Set([...k, ...c.eng, ...(c.copy ? ['Fleeting'] : [])])]; };
export const has = (c, k) => words(c).includes(k);
export const baseCost = c => Math.max(0, ((c.up ? d_(c).up?.cost : undefined) ?? d_(c).cost) - (has(c, 'Thrifty') ? 1 : 0));
const d_ = c => CARDS[c.id];
export const textOf = c => def(c).text.replace(/\{([^|}]*)\|([^}]*)\}/g, (_, a, b) => (c.up ? b : a));
export const val = (c, a, b) => (c.up ? b : a);

export function offerCards(r, n, L, from = Object.keys(CARDS)) {
  const out = []; let guard = 0;
  while (out.length < n && guard++ < 200) { const q = r(), rar = q < 0.09 + L * 0.03 ? 2 : q < 0.42 + L * 0.04 ? 1 : 0, pool = from.filter(k => CARDS[k].rar === rar && !out.some(c => c.id === k)); if (pool.length) out.push(mk(pool[Math.floor(r() * pool.length)], r() < L * 0.08)); }
  return out;
}
