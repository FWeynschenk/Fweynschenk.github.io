// Balance lives here: heroes, upgrades, units, economy, missions.

// Controls travel as one 16-bit mask.
export const B = { L: 1, R: 2, J: 4, D: 8, AL: 16, AR: 32, AU: 64, AD: 128, Q: 256, E: 512, REC: 1024 };

// How stats are named in the shop: [label, unit, multiplier for display]
export const STATS = {
  aMag: ['Magazine'], aReload: ['Reload time', 's'], aChg: ['Charge time', 's'], aThird: ['Third hit', '%', 100], land: ['Landing damage'], aBack: ['Damage from behind', '%', 100], aLock: ['Locked beam', '%', 100], aTip: ['Damage at full reach', '%', 100], aHigh: ['Damage to targets below', '%', 100], aPool: ['Puddle time', 's'], airSpd: ['Air speed'],
  hp: ['Health'], regen: ['Repair', '/s'], spd: ['Move speed'], fuel: ['Flight time', 's'],
  aDmg: ['Damage'], aHaste: ['Attack speed', '%', 100], aRng: ['Range'], aPierce: ['Targets pierced'], aSplash: ['Blast radius'], aBurn: ['Burn', '/s'], aSteal: ['Life steal', '%', 100], aHeal: ['Healing per hit'], aFar: ['Far damage', '%', 100], aSlow: ['Slow', '%', 100], aKnock: ['Knockback'],
  qCd: ['Cooldown', 's'], qDmg: ['Damage'], qR: ['Radius'], qRng: ['Range'], qT: ['Duration', 's'], qStun: ['Stun', 's'], qHeal: ['Healing', '/s'], qSlow: ['Slow', '%', 100], qN: ['Bombs'], qReset: ['Cooldown back on kill', '%', 100], qShield: ['Casing on pull'],
  eCd: ['Cooldown', 's'], eDmg: ['Damage'], eR: ['Radius'], eT: ['Duration', 's'], eHaste: ['Attack speed', '%', 100], eSteal: ['Life steal', '%', 100], eShield: ['Casing'], eHeal: ['Damage undone', '%', 100], eSilence: ['Silence', 's'], eKnock: ['Knockback'], eBoom: ['Blast at the end'], eStun: ['Stun', 's'], eH: ['Height'], eCombo: ['Damage to burning'], eSpd: ['Move speed', '%', 100], eRng: ['Range'],
};

// a = attack, q / e = abilities, pas = what only this hero has. Upgrade: [name, {stat: change}, cost, levels]. own = the hero's own body upgrade
export const HEROES = {
  rivet: {
    name: 'Rivet', role: 'Gunner', move: 'Double jump', pas: ['Recoil', 'Firing down in the air keeps you up'], a: ['Rivet gun', 'shot', 'Fast, with a magazine'], q: ['Charge', 'Explosive that also throws you'], e: ['Overdrive', 'Faster fire without reloading'],
    s: { hp: 355, spd: 8.6, jump: 16.6, jump2: 15, jumps: 2, lift: 46, aDmg: 9.3, aRate: 0.15, aRng: 9.5, aSpd: 29, aR: 0.16, aMag: 16, aReload: 1.15, qCd: 8, qDmg: 85, qR: 3, eCd: 14, eT: 3.5, eHaste: 0.35, eSpd: 0.15 },
    up: { a: [['Heavy rivets', { aDmg: 2 }, 110, 3], ['Drum magazine', { aMag: 7 }, 110, 2], ['Steel core', { aPierce: 1, aRng: 1 }, 140, 1]], q: [['Dynamite', { qDmg: 28 }, 90, 2], ['Wide blast', { qR: 0.7 }, 90, 1], ['Short fuse', { qCd: -1.4 }, 100, 2]], e: [['Flywheel', { eT: 1.2 }, 90, 2], ['Oil return', { eSteal: 0.22 }, 140, 1], ['Cooling', { eCd: -2.5 }, 100, 1]] }, own: ['Quick loader', { aReload: -0.25 }, 90, 2],
  },
  kino: {
    name: 'Kino', role: 'Sniper', move: 'Double jump, glide', pas: ['Exposure', 'Hold to charge, release to fire'], a: ['Long lens', 'ray', 'Charged shot, three times the damage'], q: ['Flash', 'Stuns and slows in a cone'], e: ['Rewind', 'Back to where you were 3 s ago'],
    s: { hp: 230, spd: 7.8, airSpd: 8.8, jump: 16.6, jump2: 14.5, jumps: 2, glide: 1, aDmg: 24, aRate: 0.35, aRng: 17, aSpd: 80, aR: 0.14, aChg: 1.05, qCd: 11, qDmg: 30, qRng: 6.5, qStun: 0.55, qSlow: 0.4, eCd: 16, eHeal: 0.6 },
    up: { a: [['Fine grain', { aDmg: 6 }, 120, 3], ['Quick crank', { aChg: -0.18 }, 120, 2], ['Telephoto', { aRng: 3, aPierce: 1 }, 130, 1]], q: [['Magnesium', { qDmg: 34 }, 90, 2], ['Long exposure', { qStun: 0.3 }, 130, 1], ['Spare bulbs', { qCd: -1.8 }, 100, 2]], e: [['Restored print', { eHeal: 0.2 }, 100, 2], ['Second reel', { eCd: -2.5 }, 100, 2], ['Afterimage', { eBoom: 70 }, 120, 1]] }, own: ['Light frame', { airSpd: 1.2 }, 90, 2],
  },
  molot: {
    name: 'Molot', role: 'Bruiser', move: 'One heavy jump, landing hurts', pas: ['Third blow', 'Every third hit is a slam'], a: ['Hammer', 'melee', 'Slow, short reach'], q: ['Leap', 'Jump and slam the ground'], e: ['Casing', 'Shield that absorbs damage'],
    s: { hp: 490, spd: 7.3, jump: 21.8, jump2: 15, jumps: 1, heavy: 1.35, land: 20, aDmg: 26, aRate: 0.6, aRng: 2.6, aKnock: 4, aThird: 0.9, qCd: 9, qDmg: 70, qR: 3.2, qSlow: 0.35, eCd: 14, eT: 4, eShield: 150 },
    up: { a: [['Heavier head', { aDmg: 7 }, 110, 3], ['Overhead swing', { aThird: 0.5 }, 110, 2], ['Blood iron', { aSteal: 0.16 }, 140, 1]], q: [['Impact', { qDmg: 30 }, 90, 2], ['Shock wave', { qR: 0.8 }, 90, 1], ['Springs', { qCd: -1.5 }, 100, 2]], e: [['Thick plate', { eShield: 60 }, 100, 2], ['Pressure vessel', { eBoom: 80 }, 140, 1], ['Spare casing', { eCd: -2.5 }, 100, 1]] }, own: ['Dead weight', { land: 16 }, 90, 2],
  },
  needle: {
    name: 'Needle', role: 'Assassin', move: 'Triple jump, fastest runner', pas: ['Backstitch', 'More damage from behind'], a: ['Blades', 'melee', 'Very fast, very short reach'], q: ['Thread', 'Dash through enemies'], e: ['Blackout', 'Invisible, next hit is stronger'],
    s: { hp: 430, spd: 10.8, jump: 16, jump2: 14, jumps: 3, aDmg: 17, aRate: 0.2, aRng: 2.2, aKnock: 0.6, aBack: 0.7, qCd: 6, qDmg: 60, qReset: 0.5, eCd: 13, eT: 3.5, eDmg: 50, eSpd: 0.2 },
    up: { a: [['Whetstone', { aDmg: 3 }, 110, 3], ['Seam ripper', { aBack: 0.3 }, 120, 2], ['Red thread', { aSteal: 0.18 }, 140, 1]], q: [['Sharp eye', { qDmg: 24 }, 100, 2], ['Clean cut', { qReset: 0.5 }, 130, 1], ['Fast loom', { qCd: -1 }, 110, 2]], e: [['Hidden pin', { eDmg: 35 }, 100, 2], ['Black cloth', { eT: 1.2 }, 90, 1], ['Second bolt', { eCd: -2 }, 100, 2]] }, own: ['Soft soles', { spd: 0.8 }, 90, 2],
  },
  radio: {
    name: 'Radio', role: 'Support', move: 'Jump, hover', pas: ['Lock', 'Beam grows stronger on the same enemy'], a: ['Signal', 'beam', 'Beam that heals allies or damages enemies'], q: ['Transmitter', 'Heals allies around it'], e: ['Interference', 'Pushes back and silences'],
    s: { hp: 390, spd: 8.2, jump: 17.6, jump2: 15, jumps: 2, hover: 1, fuel: 1.6, aDmg: 8, aRate: 0.2, aRng: 8.5, aHeal: 5.5, aLock: 1, qCd: 14, qR: 4.6, qT: 6, qHeal: 20, eCd: 11, eDmg: 45, eR: 6.5, eSilence: 1.5, eKnock: 17 },
    up: { a: [['Amplifier', { aLock: 0.35 }, 110, 3], ['Care wave', { aHeal: 2 }, 90, 2], ['Long wave', { aRng: 1.8 }, 110, 1]], q: [['Clear signal', { qHeal: 8 }, 100, 2], ['Tall mast', { qR: 1.2 }, 90, 1], ['Relay', { qCd: -2 }, 100, 2]], e: [['Jammer', { eSilence: 0.6 }, 100, 2], ['Loudspeaker', { eDmg: 35 }, 100, 2], ['Fresh tubes', { eCd: -2.5 }, 100, 1]] }, own: ['Battery', { fuel: 0.7 }, 80, 2],
  },
  crane: {
    name: 'Crane', role: 'Controller', move: 'Low double jump, grapple', pas: ['Counterweight', 'Hits hardest at full reach and pulls'], a: ['Wrecking ball', 'melee', 'Very slow, long reach'], q: ['Hook', 'Pulls an enemy to you, or you to a wall'], e: ['Girder', 'Wall that only blocks enemies'],
    s: { hp: 540, spd: 7, jump: 15.6, jump2: 15.2, jumps: 2, aDmg: 38, aRate: 0.95, aRng: 4.5, aKnock: -7, aTip: 0.6, qCd: 8.5, qDmg: 55, qRng: 10.5, qStun: 0.4, eCd: 13, eT: 3.5, eH: 4.2 },
    up: { a: [['Cast ball', { aDmg: 9 }, 110, 3], ['Long boom', { aRng: 0.8 }, 110, 1], ['Rust', { aSlow: 0.3 }, 120, 1]], q: [['Long cable', { qRng: 2 }, 100, 2], ['Barbs', { qDmg: 40 }, 90, 1], ['Second hook', { qCd: -1.4 }, 100, 2]], e: [['Bolted', { eT: 1.2 }, 90, 1], ['Falling steel', { eDmg: 60, eStun: 0.4 }, 130, 1], ['Prefabrication', { eCd: -2 }, 100, 2]] }, own: ['Full swing', { aTip: 0.25 }, 100, 2],
  },
  avia: {
    name: 'Avia', role: 'Flyer', move: 'Flight, slow on the ground', pas: ['Altitude', 'More damage to targets below'], a: ['Twin guns', 'shot', 'Fast and light'], q: ['Bombs', 'Drops a row of bombs'], e: ['Dive', 'Ram in any direction'],
    s: { hp: 385, spd: 6.8, airSpd: 10.4, jump: 14, jump2: 12, jumps: 1, fly: 1, fuel: 2.6, aDmg: 7.2, aRate: 0.13, aRng: 9, aSpd: 27, aR: 0.15, aHigh: 0.35, qCd: 8.5, qDmg: 44, qR: 2.1, qN: 3, eCd: 9, eDmg: 52, eKnock: 11 },
    up: { a: [['Larger calibre', { aDmg: 1.5 }, 110, 3], ['Bomb sight', { aHigh: 0.25 }, 110, 2], ['Tracer', { aBurn: 9 }, 130, 1]], q: [['Bomb rack', { qN: 1 }, 120, 2], ['Heavy load', { qDmg: 14 }, 100, 2], ['Ground crew', { qCd: -1.5 }, 100, 1]], e: [['Ram plate', { eDmg: 32 }, 100, 2], ['Full throttle', { eCd: -1.5 }, 100, 2], ['Interceptor', { eKnock: 6 }, 80, 1]] }, own: ['Larger tank', { fuel: 0.8 }, 90, 2],
  },
  kolba: {
    name: 'Kolba', role: 'Chemist', move: 'Double jump', pas: ['Residue', 'Flasks leave burning puddles'], a: ['Flasks', 'lob', 'Arcs onto the target'], q: ['Spill', 'Large slowing puddle'], e: ['Reaction', 'Blows up all your puddles'],
    s: { hp: 310, spd: 8.1, jump: 16.6, jump2: 14.5, jumps: 2, aDmg: 16, aRate: 0.72, aRng: 9, aSpd: 15, aR: 0.25, aSplash: 1.5, aBurn: 5, aPool: 2.4, qCd: 9.5, qDmg: 28, qR: 2.6, qT: 4.5, qSlow: 0.3, eCd: 9, eDmg: 55, eR: 2.4, eKnock: 11 },
    up: { a: [['Concentrate', { aDmg: 6 }, 110, 3], ['Slow evaporation', { aPool: 0.9 }, 110, 2], ['Thin glass', { aSplash: 0.5 }, 110, 1]], q: [['Acid', { qDmg: 14 }, 100, 2], ['Large vessel', { qR: 0.8 }, 90, 1], ['Second batch', { qCd: -1.5 }, 100, 2]], e: [['Catalyst', { eDmg: 22 }, 110, 2], ['Yield', { eR: 0.6 }, 90, 1], ['Fast kinetics', { eCd: -1.5 }, 100, 2]] }, own: ['Rubber soles', { spd: 0.7 }, 90, 2],
  },
};
export const HERO_KEYS = Object.keys(HEROES);
const BODY = [['Plating', { hp: 70 }, 90, 3], ['Repair kit', { regen: 4 }, 80, 1]];
export const ROWS = ['a', 'q', 'e', 'b'];
// Twelve upgrades per hero, three per row, in a fixed order.
export const UPS = Object.fromEntries(HERO_KEYS.map(k => [k, ROWS.flatMap(r => (r === 'b' ? [BODY[0], HEROES[k].own, BODY[1]] : HEROES[k].up[r]).map(([name, s, cost, max]) => ({ row: r, name, s, cost, max })))]));
export const price = (u, lv) => Math.round((u.cost * (1 + lv * 0.4)) / 5) * 5;
export function statsOf(hero, up, hpMul = 1) {
  const s = { regen: 1.5, aHaste: 0, aPierce: 0, aSteal: 0, aBurn: 0, aHeal: 0, aFar: 0, aSlow: 0, aKnock: 0, aSplash: 0, fuel: 0, eSteal: 0, eBoom: 0, eDmg: 0, eStun: 0, ...HEROES[hero].s };
  UPS[hero].forEach((u, i) => { if (up[i]) for (const k in u.s) s[k] = (s[k] || 0) + u.s[k] * up[i]; }); s.hp = Math.round(s.hp * hpMul); return s;
}
export const describe = u => Object.entries(u.s).map(([k, v]) => { const [n, unit = '', m = 1] = STATS[k]; return `${n} ${v > 0 ? '+' : '−'}${+Math.abs(v * m).toFixed(1)}${unit === '%' ? '%' : unit ? ' ' + unit : ''}`; }).join(', ');

// Units that walk the lanes. h = height, r = half width.
export const CREEPS = {
  grunt: { hp: 72, dmg: 7, rate: 0.8, rng: 1.5, spd: 3.9, r: 0.42, h: 1.1, coin: 5 },
  gunner: { hp: 48, dmg: 8, rate: 1.15, rng: 6, spd: 3.9, r: 0.38, h: 1.2, coin: 6, shot: 1 },
  siege: { hp: 190, dmg: 22, rate: 1.7, rng: 7, spd: 3.3, r: 0.75, h: 1.6, coin: 14, shot: 1, vsBuild: 3 },
  titan: { hp: 1000, dmg: 42, rate: 1.2, rng: 3, spd: 3.1, r: 1.15, h: 3.4, coin: 45, vsBuild: 3.6 },
  camp: { hp: 220, dmg: 12, rate: 1, rng: 2.4, spd: 0, r: 0.8, h: 1.5, coin: 20, heal: 90 },
};
export const CREEP_KEYS = Object.keys(CREEPS);

export const T = {
  // dmg = against heroes, unit = against units. Every further hit on the same hero adds `heat`, up to `hot` times.
  turret: { hp: 780, dmg: 78, unit: 40, rate: 0.8, rng: 9.8, r: 0.9, h: 3.6 }, core: { hp: 1150, dmg: 70, unit: 40, rate: 0.8, rng: 10, r: 1.6, h: 4.6 }, heat: 0.5, hot: 4, warn: 0.4,
  cover: 0.6, rest: 0.045, // inside the ring of their own turret heroes take this share of damage from heroes, and repair this share of health per second out of combat
  armour: 0.12, // share of damage a building takes while no enemy unit stands near it
  wave: 20, firstWave: 3, grow: 0.045, // unit health and damage per minute
  coin0: 110, coinRate: 0.75, kill: 40, turretCoin: 50, near: 13,
  respawn0: 5, respawnGrow: 1.8, respawnMax: 20, recall: 2.2,
  press: { first: 60, every: 65, hold: 5, r: 5.2 }, pack: { every: 32, heal: 0.35 }, purse: { every: 45, coin: 18 },
  outer: 0.75, // health of the front turrets, as a share
  sudden: 210, // seconds after which buildings lose their armour and units grow quickly
};

export const LEVELS = ['Easy', 'Normal', 'Hard', 'Expert'];
export const TEAMS = [{ name: 'Wedge' }, { name: 'Ring' }];

// Solo missions. mods: grav, coin (income), unit (enemy unit strength), foe (enemy hero health), boss (enemy core attacks in patterns), hold (seconds to survive), stars = minutes for two and three stars
export const MISSIONS = [
  { name: 'First shift', map: 'tribune', size: [1, 1], level: 0, stars: [7, 4.5], info: 'One against one' },
  { name: 'Two hands', map: 'tribune', size: [2, 2], level: 1, stars: [7, 5], info: 'Two against two' },
  { name: 'Foundry', map: 'foundry', size: [3, 3], level: 1, stars: [9, 6.5], info: 'Three against three' },
  { name: 'Night watch', map: 'tribune', size: [2, 3], level: 1, mods: { hold: 210, unit: 1.35 }, info: 'Keep your core standing' },
  { name: 'Low gravity', map: 'aerodrome', size: [3, 3], level: 1, mods: { grav: 0.6 }, stars: [9, 6.5], info: 'Gravity 60%' },
  { name: 'Short supply', map: 'foundry', size: [3, 3], level: 2, mods: { coin: 0.5 }, stars: [9.5, 7], info: 'Income 50%' },
  { name: 'Outnumbered', map: 'tribune', size: [1, 2], level: 0, mods: { coin: 2, foe: 0.8 }, stars: [8, 6], info: 'One against two, income 200%, enemy health 80%' },
  { name: 'Heavy industry', map: 'aerodrome', size: [3, 3], level: 2, mods: { heavy: 1 }, stars: [9, 6.5], info: 'Siege units in every wave' },
  { name: 'Blockade', map: 'foundry', size: [2, 3], level: 2, mods: { hold: 225, unit: 1.15 }, info: 'Keep your core standing' },
  { name: 'Monument', map: 'tribune', size: [3, 3], level: 3, mods: { boss: 1 }, stars: [9, 6.5], info: 'The enemy core attacks' },
];
