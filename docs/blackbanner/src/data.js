// Balance lives here. Distances in metres, seconds, damage in hit points.
// Attack directions: 0 from the left, 1 from the right, 2 overhead, 3 thrust.
export const WEAPONS = {
  jian:  { name: 'Bronze sword',   part: 'w_jian',  cls: 'sword', reach: .80, blade: [.08, .79], cut: 34, thrust: 30, wind: .34, swing: .30, rec: .38, weight: 1.0 },
  dao:   { name: 'Steppe sabre',   part: 'w_dao',   cls: 'sword', reach: .72, blade: [.08, .69], cut: 36, thrust: 20, wind: .32, swing: .28, rec: .38, weight: 1.1 },
  ji:    { name: 'Halberd (ji)',   part: 'w_ji',    cls: 'pole',  reach: 1.70, blade: [1.05, 1.68], cut: 40, thrust: 44, wind: .46, swing: .38, rec: .50, weight: 2.4, brace: 1 },
  ge:    { name: 'Dagger-axe (ge)', part: 'w_ge',   cls: 'pole',  reach: 1.10, blade: [.80, 1.02], cut: 46, thrust: 20, wind: .44, swing: .36, rec: .48, weight: 2.2 },
  spear: { name: 'Long spear',     part: 'w_spear', cls: 'pole',  reach: 1.66, blade: [1.36, 1.65], cut: 18, thrust: 46, wind: .42, swing: .36, rec: .46, weight: 2.0, brace: 1 },
  lance: { name: 'Cavalry spear',  part: 'w_lance', cls: 'pole',  reach: 2.05, blade: [1.70, 2.04], cut: 20, thrust: 48, wind: .42, swing: .36, rec: .48, weight: 2.2 },
  pi:    { name: 'Sword-staff (pi)', part: 'w_pi',  cls: 'pole',  reach: 1.55, blade: [1.05, 1.54], cut: 52, thrust: 52, wind: .38, swing: .32, rec: .36, weight: 2.4 },
  xbow:  { name: 'Crossbow',       part: 'w_xbow',  cls: 'xbow',  speed: 62, shot: 62, reload: 4.6, spread: .0095, range: 130, weight: 3 },
  bow:   { name: 'Horn bow',       part: 'w_bow',   cls: 'bow',   speed: 48, shot: 36, reload: 2.4, spread: .022, range: 95, weight: 1 }
}
// armour: fraction of damage stopped on head, torso, arms, legs
export const TYPES = {
  sword:   { one: 'swordsman', name: 'Sword and shield', short: 'Shields',  hp: 100, main: 'jian', shield: 's_qin', armor: 'arm_qin', hat: 'hat_lam', prot: [.55, .50, .30, .12], skill: .60, run: 4.7, morale: 62 },
  ji:      { one: 'halberdier', name: 'Halberdiers',      short: 'Halberds', hp: 100, main: 'ji', side: 'jian', armor: 'arm_qin', hat: 'hat_cap', prot: [.15, .50, .30, .12], skill: .58, run: 4.7, morale: 60 },
  xbow:    { one: 'crossbowman', name: 'Crossbowmen',      short: 'Crossbows', hp: 85, main: 'xbow', side: 'jian', armor: null, hat: 'hat_cap', prot: [.10, .10, .05, .05], skill: .42, run: 5.0, ammo: 26, quiver: 1, morale: 48 },
  cav:     { one: 'horseman', name: 'Cavalry',          short: 'Cavalry',  hp: 105, main: 'lance', side: 'jian', armor: 'arm_qin', hat: 'hat_cap', prot: [.15, .48, .10, .12], skill: .60, run: 5.0, mounted: 1, morale: 62 },
  zsword:  { one: 'swordsman', name: 'Shield men',       short: 'Shields',  hp: 100, main: 'jian', shield: 's_zhao', armor: 'arm_zhao', hat: 'hat_brz', prot: [.50, .38, .18, .08], skill: .54, run: 4.8, morale: 56 },
  zspear:  { one: 'spearman', name: 'Spearmen',         short: 'Spears',   hp: 100, main: 'spear', side: 'jian', armor: 'arm_zhao', hat: 'hat_brz', prot: [.50, .38, .18, .08], skill: .52, run: 4.8, morale: 54 },
  zge:     { one: 'axeman', name: 'Dagger-axe men',   short: 'Axes',     hp: 100, main: 'ge', side: 'jian', armor: 'arm_zhao', hat: 'hat_cap', prot: [.10, .38, .18, .08], skill: .52, run: 4.9, morale: 52 },
  zxbow:   { one: 'crossbowman', name: 'Crossbowmen',      short: 'Crossbows', hp: 82, main: 'xbow', side: 'jian', armor: null, hat: 'hat_cap', prot: [.08, .08, .05, .05], skill: .38, run: 5.0, ammo: 22, quiver: 1, morale: 44 },
  zcav:    { one: 'horseman', name: 'Cavalry',     short: 'Cavalry',  hp: 100, main: 'lance', side: 'jian', armor: 'arm_zhao', hat: 'hat_brz', prot: [.45, .35, .10, .10], skill: .58, run: 5.0, mounted: 1, morale: 58 },
  harch:   { one: 'horse archer', name: 'Horse archers',    short: 'Horse archers', hp: 92, main: 'bow', side: 'dao', armor: 'arm_fur', hat: 'hat_fur', prot: [.15, .22, .10, .08], skill: .52, run: 5.1, mounted: 1, ammo: 30, quiver: 1, morale: 50 },
  hlance:  { one: 'rider', name: 'Steppe riders',    short: 'Riders',   hp: 100, main: 'dao', armor: 'arm_fur', hat: 'hat_fur', prot: [.15, .24, .10, .08], skill: .58, run: 5.1, mounted: 1, morale: 58 },
  general: { one: 'general', name: 'General',          short: 'General',  hp: 340, main: 'pi', side: 'jian', armor: 'arm_scale', hat: 'hat_guan', prot: [.40, .62, .42, .22], skill: .86, run: 5.2, mounted: 1, hero: 1, morale: 100 },
  hgeneral:{ one: 'chieftain', name: 'Chieftain',        short: 'Chieftain', hp: 320, main: 'dao', armor: 'arm_scale', hat: 'hat_fur', prot: [.35, .55, .35, .2], skill: .82, run: 5.2, mounted: 1, hero: 1, morale: 100 }
}
// cloth, scarf, cord, shield paint, saddle cloth
export const SIDES = {
  qin:  { name: 'Qin',  state: 'Qin', banner: 0, cloth: [[.040, .036, .042], [.052, .040, .038], [.036, .040, .052]], scarf: [.20, .020, .014], cord: [.24, .022, .014], paint: [.22, .02, .013], ui: '#c9b27c', head: [0, 1, 2, 3, 4, 5] },
  zhao: { name: 'Zhao', state: 'Zhao', banner: 1, cloth: [[.26, .034, .020], [.22, .040, .022], [.29, .055, .026]], scarf: [.05, .035, .030], cord: [.05, .035, .03], paint: [.27, .035, .018], ui: '#d2452e', head: [0, 1, 2, 3, 4, 5] },
  chu:  { name: 'Chu',  state: 'Chu', banner: 2, cloth: [[.30, .155, .030], [.25, .125, .030], [.27, .09, .025]], scarf: [.18, .02, .015], cord: [.20, .03, .02], paint: [.30, .15, .03], ui: '#dc9b2f', head: [0, 1, 2, 3, 4, 5] },
  hu:   { name: 'Xiongnu', state: 'the Xiongnu', banner: 3, cloth: [[.105, .075, .046], [.080, .070, .058], [.13, .085, .045]], scarf: [.10, .09, .08], cord: [.09, .06, .04], paint: [.12, .13, .14], ui: '#8fa6ad', head: [1, 2, 3, 5, 4, 0] }
}
export const COATS = [[.105, .045, .020], [.030, .018, .013], [.16, .062, .024], [.055, .026, .015], [.20, .125, .070], [.26, .25, .24], [.012, .010, .010]]
// even: how much larger or smaller the second army is when people lead both
// unit: [type, men, x, z] in metres, own side faces +z toward the enemy
export const BATTLES = [
  { id: 'changping', even: 1.18, name: 'Changping', year: '260 BC', foe: 'zhao', map: 'valley', sky: 'day', hero: 'Bai Qi', enemy: 'Zhao Kuo',
    text: 'Zhao Kuo has left his ramparts to attack. Hold the centre, let him come down the valley, and break him on your halberds.',
    own: [['sword', 48, -26, 0], ['ji', 48, 6, 0], ['sword', 48, 38, 0], ['xbow', 44, -10, -16], ['xbow', 44, 24, -16], ['cav', 28, -64, -8]],
    foes: [['zsword', 44, -36, 0], ['zspear', 44, -6, 0], ['zge', 44, 24, 0], ['zsword', 40, 54, 0], ['zxbow', 40, 8, -16], ['zcav', 24, 72, -8], ['zcav', 18, -68, -8]] },
  { id: 'chu', even: 1.14, name: 'The Chu crossing', year: '223 BC', foe: 'chu', map: 'river', sky: 'mist', hero: 'Wang Jian', enemy: 'Xiang Yan',
    text: 'Chu holds the far bank in the morning mist. The river is shallow at two fords. Men in the water are slow, on both sides.',
    own: [['ji', 48, -34, 0], ['sword', 48, 0, 0], ['ji', 48, 34, 0], ['xbow', 44, -18, -16], ['xbow', 44, 18, -16], ['cav', 26, 66, -10], ['sword', 36, 0, -32]],
    foes: [['zspear', 48, -40, 0], ['zsword', 48, -8, 0], ['zsword', 48, 26, 0], ['zge', 44, 58, 0], ['zxbow', 44, -14, -16], ['zxbow', 36, 28, -16], ['zcav', 24, -74, -10]] },
  { id: 'ordos', even: .95, name: 'North of the wall', year: '215 BC', foe: 'hu', map: 'steppe', sky: 'dusk', hero: 'Meng Tian', enemy: 'Touman',
    text: 'The Xiongnu are all horsemen. Keep spears toward them, guard the crossbows, and do not chase riders across the open steppe.',
    own: [['ji', 48, -30, 0], ['sword', 44, 2, 0], ['ji', 48, 34, 0], ['xbow', 42, -14, -14], ['xbow', 42, 20, -14], ['cav', 24, -66, -6], ['cav', 24, 72, -6]],
    foes: [['hlance', 42, -44, 0], ['hlance', 42, 0, 0], ['hlance', 42, 44, 0], ['harch', 32, -72, -14], ['harch', 32, 74, -14], ['harch', 28, 20, -24]] }
]
export const LEVELS = { easy: { name: 'Recruit', foe: .72, hurt: .38, react: .35 }, normal: { name: 'Veteran', foe: .92, hurt: .58, react: .24 }, hard: { name: 'General', foe: 1.12, hurt: .9, react: .16 } }
export const FORMS = { line: { name: 'Line', gap: 1.05, row: 1.35, ranks: 3 }, wall: { name: 'Shield wall', gap: .72, row: 1.05, ranks: 3 }, loose: { name: 'Loose', gap: 2.1, row: 2.2, ranks: 3 }, square: { name: 'Square', gap: 1.0, row: 1.2, ranks: 7 }, wedge: { name: 'Wedge', gap: 1.35, row: 1.5, ranks: 0 }, column: { name: 'Column', gap: 1.15, row: 1.4, ranks: 12 } }
/** What a soldier wears: list of [part, tint] for the renderer. */
export function dress(type, side, seed, name) {
  const t = TYPES[type], S = SIDES[side], q = n => { const x = Math.sin(seed * 91.7 + n * 47.3) * 43758.5; return x - Math.floor(x) }, v = .82 + q(1) * .36, cloth = (t.hero ? (side === 'qin' ? [.030, .024, .026] : S.cloth[0]) : S.cloth[q(2) * 3 | 0]).map(c => c * v), cord = S.cord, W = [1, 1, 1], L = []
  const hero = t.hero, head = hero ? (side === 'hu' ? 5 : 4) : S.head[q(3) * 6 | 0]
  L.push(['body', cloth], ['head' + head, S.scarf]); if (t.armor) L.push([t.armor, cord]); if (t.hat) L.push([t.hat, t.hat === 'hat_cap' ? cloth : cord]); if (t.quiver) L.push(['quiver', cord]); if (t.main === 'jian' || t.side === 'jian') L.push(['scab', cord])
  void W; void name; return L
}
export const wpnPart = k => WEAPONS[k].part
