// Balance and content tables.
export const RUNNERS = {
  vex: { name: 'Vex', ability: 'Dash', text: 'Burst forward, over bombs and gaps', cd: 6 },
  mako: { name: 'Mako', ability: 'Barrier', text: 'Raise a block that stops blasts', cd: 8 },
  hex: { name: 'Hex', ability: 'Trigger', text: 'Set off all your bombs at once', cd: 5 },
  rook: { name: 'Rook', ability: 'Shove', text: 'Push bombs and runners away', cd: 8 },
  kite: { name: 'Kite', ability: 'Lob', text: 'Throw a bomb over walls', cd: 5 },
  iris: { name: 'Iris', ability: 'Cloak', text: 'Invisible for 3 seconds', cd: 11 },
};
export const RUNNER_KEYS = Object.keys(RUNNERS);

export const IT = { NONE: 0, BOMB: 1, RANGE: 2, SPEED: 3, KICK: 4, PIERCE: 5, SHIELD: 6, NOVA: 7, GRAV: 8, CRYO: 9, VIRUS: 10, CHIP: 11, SHARD: 12 };
export const ITEMS = [null,
  { name: 'Extra bomb', short: 'Bomb', w: 26, color: 0xffb02e }, { name: 'Range', short: 'Range', w: 26, color: 0xff5a2a }, { name: 'Speed', short: 'Speed', w: 18, color: 0x52e0ff },
  { name: 'Kick', short: 'Kick', w: 8, color: 0x7dff9a }, { name: 'Pierce', short: 'Pierce', w: 5, color: 0xff3d6e }, { name: 'Shield', short: 'Shield', w: 6, color: 0x9db8ff },
  { name: 'Nova bomb', short: 'Nova', w: 5, color: 0xfff1a8 }, { name: 'Gravity bomb', short: 'Gravity', w: 5, color: 0xb06bff }, { name: 'Cryo bomb', short: 'Cryo', w: 5, color: 0xa8f4ff },
  { name: 'Malware', short: 'Malware', w: 5, color: 0x9dff00 }, { name: 'Chip', short: 'Chip', w: 0, color: 0xffe14d }, { name: 'Shard', short: 'Shard', w: 0, color: 0xff7bd5 }];
export const CURSES = ['', 'Reversed controls', 'Slow', 'Bomb leak', 'Bomb lock'];

export const COLORS = [0xff5030, 0x29c7ff, 0xffc21a, 0x4dea84, 0xc77bff, 0xff7ab8, 0xf2f2ea, 0xff8f2b];
export const COLOR_NAMES = ['Red', 'Blue', 'Yellow', 'Green', 'Violet', 'Pink', 'White', 'Orange'];
export const TEAM_COLORS = [0xff5030, 0x29c7ff];
export const TEAM_NAMES = ['Red', 'Blue'];

export const MODES = {
  standing: { name: 'Last Standing', goal: 'Survive', rounds: true, teams: false, time: 105, max: 8 },
  squads: { name: 'Squads', goal: 'Eliminate the other team', rounds: true, teams: true, time: 105, max: 8 },
  heist: { name: 'Heist', goal: 'Collect 25 chips', rounds: false, teams: false, time: 210, target: 25, respawn: 3, max: 8 },
  uplink: { name: 'Uplink', goal: 'Hold the zone', rounds: false, teams: true, time: 240, target: 45, respawn: 3.5, max: 8 },
  breach: { name: 'Breach', goal: 'Destroy the enemy core', rounds: false, teams: true, time: 270, target: 20, respawn: 4, max: 8 },
  campaign: { name: 'Campaign', goal: '', rounds: false, teams: false, coop: true, time: 0, respawn: 2, max: 4 },
};
export const MODE_KEYS = ['standing', 'squads', 'heist', 'uplink', 'breach'];
export const LEVELS = ['Easy', 'Normal', 'Hard', 'Expert'];

export const FOES = {
  crawler: { name: 'Crawler', hp: 1, speed: 1.5, r: 0.36 },
  hound: { name: 'Hound', hp: 1, speed: 2.1, r: 0.36 },
  wisp: { name: 'Wisp', hp: 1, speed: 1.5, r: 0.34 },
  sapper: { name: 'Sapper', hp: 1, speed: 2.0, r: 0.36 },
  turret: { name: 'Turret', hp: 1, speed: 0, r: 0.4 },
  guard: { name: 'Guard', hp: 3, speed: 1.2, r: 0.42 },
  splitter: { name: 'Splitter', hp: 1, speed: 1.4, r: 0.42 },
  mite: { name: 'Mite', hp: 1, speed: 2.7, r: 0.24 },
  boss: { name: 'Boss', hp: 10, speed: 1.5, r: 1.35 },
};
export const FOE_KEYS = Object.keys(FOES);
export const BOSSES = [
  { name: 'Hawker', hp: 9, speed: 1.05, moves: ['bombs', 'charge'] },
  { name: 'Conductor', hp: 13, speed: 1.2, moves: ['charge', 'laser'] },
  { name: 'Cryostat', hp: 15, speed: 1.3, moves: ['checker', 'spawn', 'bombs'] },
  { name: 'Crucible', hp: 17, speed: 1.4, moves: ['laser', 'bombs', 'checker', 'charge'] },
  { name: 'Root', hp: 24, speed: 1.8, moves: ['checker', 'laser', 'spawn', 'charge', 'bombs'] },
];
