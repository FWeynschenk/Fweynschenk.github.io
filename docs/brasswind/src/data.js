// Ships, guns, modes and maps. Balance lives here.
const D = Math.PI / 180;

// mult: damage multiplier per part. arm: metres before the fuse is live. aoe: blast radius. prox: airburst distance.
// drop: share of gravity. fire: chance to add a fire stack. kick: recoil impulse per kg of ship.
export const GUNS = {
  gatling:   { name: 'Gatling', size: 'L', dmg: 11, every: 0.11, clip: 70, reload: 4.2, speed: 340, range: 330, spread: 0.011, drop: 0, mult: { armour: 1.25, hull: 0.3, balloon: 0.35, parts: 0.5 }, best: 'Armour' },
  flak:      { name: 'Flak gun', size: 'L', dmg: 58, every: 0.7, clip: 7, reload: 5, speed: 210, range: 430, spread: 0.008, drop: 0.35, aoe: 7, arm: 60, prox: 3, mult: { armour: 0.35, hull: 1.6, balloon: 0.45, parts: 0.5 }, best: 'Hull' },
  scatter:   { name: 'Scattergun', size: 'L', dmg: 13, pellets: 9, every: 0.85, clip: 6, reload: 4, speed: 230, range: 150, spread: 0.05, drop: 0.1, mult: { armour: 0.35, hull: 0.4, balloon: 1.7, parts: 0.7 }, best: 'Balloon' },
  rifle:     { name: 'Long rifle', size: 'L', dmg: 100, every: 1.7, clip: 3, reload: 5, speed: 460, range: 720, spread: 0.0015, drop: 0.25, mult: { armour: 0.8, hull: 0.7, balloon: 0.4, parts: 1.9 }, best: 'Guns, engines' },
  burner:    { name: 'Burner', size: 'L', dmg: 5, every: 0.07, clip: 90, reload: 4.5, speed: 85, range: 95, spread: 0.05, drop: -0.05, fire: 0.09, mult: { armour: 0.5, hull: 0.6, balloon: 1.1, parts: 0.8 }, best: 'Fire' },
  harpoon:   { name: 'Harpoon', size: 'L', dmg: 45, every: 1, clip: 1, reload: 9, speed: 170, range: 210, spread: 0.002, drop: 0.4, tether: 9, mult: { armour: 1, hull: 0.6, balloon: 1, parts: 1 }, best: 'Tether' },
  mines:     { name: 'Mine layer', size: 'L', dmg: 170, every: 1.4, clip: 3, reload: 9, speed: 42, range: 70, spread: 0.02, drop: 0, aoe: 15, arm: 20, mine: 40, mult: { armour: 1.1, hull: 1, balloon: 0.9, parts: 0.7 }, best: 'Area' },
  cannon:    { name: 'Field cannon', size: 'H', dmg: 125, every: 1.5, clip: 4, reload: 6, speed: 270, range: 620, spread: 0.004, drop: 0.5, aoe: 3, mult: { armour: 1.1, hull: 0.9, balloon: 0.4, parts: 0.9 }, best: 'All round' },
  heavyflak: { name: 'Heavy flak', size: 'H', dmg: 130, every: 1.3, clip: 3, reload: 6.5, speed: 230, range: 620, spread: 0.005, drop: 0.35, aoe: 11, arm: 90, prox: 4, mult: { armour: 0.35, hull: 1.7, balloon: 0.5, parts: 0.5 }, best: 'Hull' },
  carronade: { name: 'Carronade', size: 'H', dmg: 22, pellets: 14, every: 1.7, clip: 4, reload: 5.5, speed: 240, range: 175, spread: 0.055, drop: 0.1, mult: { armour: 0.55, hull: 0.55, balloon: 1.7, parts: 0.8 }, best: 'Balloon' },
  rockets:   { name: 'Rocket battery', size: 'H', dmg: 48, every: 0.16, clip: 12, reload: 9, speed: 165, range: 480, spread: 0.03, drop: 0.08, aoe: 6, arm: 30, fire: 0.12, mult: { armour: 0.8, hull: 0.8, balloon: 0.6, parts: 1.3 }, best: 'Guns, engines' },
};
export const GUN_KEYS = Object.keys(GUNS);
for (const [i, k] of GUN_KEYS.entries()) { GUNS[k].key = k; GUNS[k].i = i; }

// at: x starboard, y up, z aft, from the middle of the deck. yaw: resting direction (0 bow, + port). helm: stays with the pilot on a two-player ship.
const slot = (name, size, x, y, z, yaw, arc, helm) => ({ name, size, x, y, z, yaw: yaw * D, arc: arc * D, helm: !!helm });
export const SHIPS = {
  wisp: {
    name: 'Wisp', role: 'Scout', mass: 14, len: 17, beam: 4.6, depth: 3, speed: 36, accel: 11, turn: 0.85, climb: 15,
    armour: 370, hull: 740, balloon: 640, engine: 170, gunHp: 130,
    bag: { y: 8.2, r: 3.2, l: 21, n: 1, z: 0 }, engines: [[-3.9, 1.6, 4.5], [3.9, 1.6, 4.5]],
    slots: [slot('Port bow', 'L', -1.1, 0.15, -4.3, 14, 52, true), slot('Starboard bow', 'L', 1.1, 0.15, -4.3, -14, 52), slot('Stern', 'L', 0, 1.7, 7, 180, 60)],
    loadout: ['gatling', 'flak', 'mines'], special: 'steam',
  },
  corsair: {
    name: 'Corsair', role: 'All-rounder', mass: 24, len: 23, beam: 6.2, depth: 4.2, speed: 29, accel: 8, turn: 0.58, climb: 11.5,
    armour: 480, hull: 900, balloon: 780, engine: 230, gunHp: 170,
    bag: { y: 10, r: 4.4, l: 29, n: 1, z: 0 }, engines: [[-5.3, 1.4, 6], [5.3, 1.4, 6]],
    slots: [slot('Bow', 'H', 0, 0.5, -7.6, 0, 58, true), slot('Port', 'L', -2.8, 0.1, -1, 62, 66), slot('Starboard', 'L', 2.8, 0.1, -1, -62, 66), slot('Stern', 'L', 0, 2.6, 9.2, 180, 60)],
    loadout: ['cannon', 'gatling', 'gatling', 'scatter'], special: 'overburn',
  },
  mauler: {
    name: 'Mauler', role: 'Ram', mass: 30, len: 22, beam: 7.6, depth: 4.4, speed: 30, accel: 8.5, turn: 0.52, climb: 10.5,
    armour: 640, hull: 860, balloon: 720, engine: 250, gunHp: 190, ram: true,
    bag: { y: 10.2, r: 4.9, l: 25, n: 1, z: 1 }, engines: [[-6.1, 1.2, 6], [6.1, 1.2, 6]],
    slots: [slot('Port bow', 'L', -2.6, 0.2, -6, 8, 40), slot('Bow', 'H', 0, 1.5, -2.8, 0, 38, true), slot('Starboard bow', 'L', 2.6, 0.2, -6, -8, 40)],
    loadout: ['gatling', 'carronade', 'gatling'], special: 'ram',
  },
  bulwark: {
    name: 'Bulwark', role: 'Broadside', mass: 46, len: 31, beam: 8.6, depth: 5.4, speed: 22.5, accel: 5.8, turn: 0.4, climb: 8.5,
    armour: 690, hull: 1200, balloon: 1100, engine: 320, gunHp: 220,
    bag: { y: 11, r: 4.3, l: 34, n: 2, x: 5.2, z: 0 }, engines: [[-6.6, 1.2, 8.5], [6.6, 1.2, 8.5]],
    slots: [slot('Bow', 'L', 0, 0.4, -12, 0, 60, true), slot('Port fore', 'H', -3.4, 0.1, -4.5, 78, 58), slot('Port aft', 'L', -3.4, 0.1, 2, 90, 60), slot('Starboard fore', 'H', 3.4, 0.1, -4.5, -78, 58), slot('Starboard aft', 'L', 3.4, 0.1, 2, -90, 60)],
    loadout: ['harpoon', 'cannon', 'gatling', 'cannon', 'gatling'], special: 'brace',
  },
};
export const SHIP_KEYS = Object.keys(SHIPS);

export const SPECIALS = {
  steam:    { name: 'Steam screen', time: 6, cd: 24 },
  overburn: { name: 'Overburn', time: 5, cd: 20 },
  ram:      { name: 'Ram charge', time: 3.5, cd: 18 },
  brace:    { name: 'Brace', time: 5, cd: 24 },
};
export const ORDERS = ['Auto', 'Armour', 'Balloon', 'Engines', 'Guns', 'Fire'];

export const MODES = {
  wells:  { name: 'Aether Wells', goal: 'Hold the wells', target: 340, unit: 'Points', limit: 720 },
  cargo:  { name: 'Salvage Run', goal: 'Bring crates to your dock', target: 5, unit: 'Crates', limit: 720 },
  kills:  { name: 'Skirmish', goal: 'Destroy enemy ships', target: 20, unit: 'Kills', limit: 600 },
};
export const MODE_KEYS = Object.keys(MODES);
export const LEVELS = ['Easy', 'Normal', 'Hard'];

export const BOUNDS = { r: 470, top: 175, floor: -14, crush: -52 };

// Islands with half:true also appear rotated 180 degrees, so both teams get the same ground.
// type: spire (rises out of the clouds), float (hovering island), arch, mesa.
const isl = (type, x, z, y, r, h, half = true) => ({ type, x, z, y, r, h, half });
export const MAPS = {
  reach: {
    name: 'Spire Reach', mood: 'gold', wind: 1.5, weather: 'motes', cover: 'grass',
    dock: { x: 355, y: 46, z: 40 },
    wells: [[0, 78, 0], [70, 48, 225], [-70, 48, -225]],
    islands: [isl('float', 0, 0, 52, 42, 58, false), isl('spire', 130, 95, 118, 30, 190), isl('spire', 150, -110, 88, 24, 160), isl('float', 235, 40, 62, 26, 34), isl('arch', 45, 130, 62, 46, 26), isl('float', 70, 225, 20, 40, 46), isl('spire', 250, -210, 135, 38, 210), isl('float', 385, 40, 32, 46, 50), isl('spire', 215, 215, 76, 26, 150), isl('float', 120, -285, 82, 24, 30)],
    clouds: [[60, 74, -70, 40], [170, 58, 150, 46], [290, 80, -110, 44], [30, 40, 300, 48]],
  },
  foundry: {
    name: 'Ashen Foundry', mood: 'ember', wind: 1, weather: 'ash', cover: 'ash',
    dock: { x: 350, y: 58, z: -70 },
    wells: [[0, 60, 0], [165, 60, 165], [-165, 60, -165]],
    islands: [isl('mesa', 0, 0, 30, 62, 100, false), isl('spire', 85, -95, 124, 24, 190), isl('mesa', 165, 165, 32, 46, 110), isl('arch', 205, 20, 64, 52, 28), isl('spire', 260, -190, 105, 34, 180), isl('float', 60, 255, 92, 30, 38), isl('float', 385, -70, 44, 44, 50), isl('spire', 310, 130, 82, 28, 160), isl('float', 120, 70, 108, 17, 24)],
    clouds: [[110, 62, -20, 38], [230, 74, 90, 40], [60, 84, 160, 36], [190, 60, -130, 44]],
  },
  frost: {
    name: 'Frostgap', mood: 'frost', wind: 3, weather: 'snow', cover: 'snow',
    dock: { x: 360, y: 52, z: 0 },
    wells: [[0, 26, 0], [0, 58, 235], [0, 58, -235]],
    islands: [isl('arch', 0, 0, 70, 60, 34, false), isl('spire', 110, 120, 145, 46, 220), isl('spire', 175, 40, 80, 24, 150), isl('spire', 110, -125, 112, 38, 200), isl('mesa', 0, 235, 28, 44, 100), isl('float', 215, 175, 96, 28, 36), isl('spire', 235, -245, 130, 44, 210), isl('float', 392, 0, 38, 44, 50), isl('float', 245, -70, 40, 24, 30)],
    clouds: [[60, 60, 70, 44], [160, 50, -30, 42], [280, 70, 100, 46], [90, 78, -230, 48]],
  },
};
export const MAP_KEYS = Object.keys(MAPS);
export const TEAMS = [{ name: 'Copper', css: '#ff8a4a' }, { name: 'Verdigris', css: '#4fd6bd' }];
