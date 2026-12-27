// Biomes: colours, light, hazard, gnomes and scenery. Used by levels and by the campaign map.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { TAU } from './util.js';

export const HAZARDS = {
  tar: { name: 'Tar pools', text: 'Three pools of Tar on the road.' },
  ice: { name: 'Ice sheets', text: 'Three sheets of ice on the road.' },
  tide: { name: 'Tide', text: 'Every 8 s a wave pushes gnomes sideways and makes them Wet.' },
  vents: { name: 'Fire vents', text: 'Three vents burst into Fire every 6 s.' },
  bolt: { name: 'Lightning', text: 'Every 5 s lightning hits a gnome, or jams a tower.' },
};
// stone, rock: multipliers. moss: colour and amount. grass: hue, hue range, saturation, lightness, height.
// foes: [level in the biome, gnome] introductions. mini: boss of the sixth level.
export const BIOMES = [
  { id: 'meadow', name: 'Green Hills', mood: 'day', ui: 0x4f8f3a, turf: 0x86ab41, props: ['tree', 'tree', 'bush', 'rock', 'mushroom'], flowers: [0xffffff, 0xffd23c, 0xf0567a], grass: [0.2, 0.06, 0.55, 0.26, 1], foes: [[2, 'runner'], [5, 'powder'], [8, 'shield']], boss: 'king' },
  { id: 'autumn', name: 'Red Woods', mood: 'gold', ui: 0xc2622a, turf: 0xb08a3a, stone: [1, 0.94, 0.86], props: ['maple', 'maple', 'maple', 'bush2', 'log', 'mushroom'], flowers: [0xd8632a, 0xe8a83a, 0xb8321e], grass: [0.09, 0.05, 0.6, 0.28, 1], foes: [[1, 'balloon'], [4, 'janitor'], [8, 'cleat']], mini: 'king', boss: 'baron' },
  { id: 'bog', name: 'Tar Bog', mood: 'mist', ui: 0x5d6b2f, turf: 0x5f6a35, stone: [0.74, 0.78, 0.66], rock: [0.7, 0.72, 0.6], moss: [[0.16, 0.24, 0.05], 0.95], haz: 'tar', props: ['dead', 'reeds', 'reeds', 'mushroom2', 'log', 'dead'], flowers: [0x9fc25a, 0xd6d08a], grass: [0.17, 0.05, 0.42, 0.19, 1.5], foes: [[1, 'ember'], [4, 'mole'], [8, 'sapper']], mini: 'duke', boss: 'warden' },
  { id: 'coast', name: 'Shell Coast', mood: 'coast', ui: 0x1f8fb0, turf: 0xe6cf97, stone: [1.12, 1.08, 1.0], rock: [1.15, 1.08, 0.95], moss: [[0.24, 0.42, 0.3], 0.3], haz: 'tide', props: ['palm', 'palm', 'shell', 'rock2', 'parasol', 'palm'], flowers: [0xf08a6a, 0xffffff], grass: [0.16, 0.05, 0.4, 0.42, 0.7], thin: 0.35, foes: [[1, 'diver'], [4, 'brute'], [8, 'pogo']], mini: 'baron', boss: 'admiral' },
  { id: 'canyon', name: 'Dry Canyon', mood: 'heat', ui: 0xc25a2c, turf: 0xc9813f, stone: [1.12, 0.84, 0.62], rock: [1.3, 0.78, 0.52], moss: [[0.42, 0.26, 0.1], 0.4], props: ['cactus', 'cactus', 'spire', 'rock3', 'skull', 'cactus'], flowers: [0xf0567a, 0xffd23c], grass: [0.11, 0.03, 0.5, 0.36, 0.8], thin: 0.3, foes: [[1, 'roped'], [4, 'stone'], [8, 'totem']], mini: 'duke', boss: 'digger' },
  { id: 'snow', name: 'Frost Peaks', mood: 'cold', ui: 0x4a8fb8, turf: 0xe9f3f8, stone: [0.9, 1.0, 1.12], rock: [0.8, 0.92, 1.08], moss: [[0.86, 0.93, 1.0], 1.0], haz: 'ice', props: ['pine', 'pine', 'pine', 'iceberg', 'snowman', 'rock4'], flowers: [0xffffff], grass: [0.55, 0.04, 0.25, 0.62, 0.7], thin: 0.25, foes: [[1, 'icicle'], [5, 'piper']], mini: 'admiral', boss: 'duchess' },
  { id: 'volcano', name: 'Ember Mountain', mood: 'ash', ui: 0xb0341c, turf: 0x3d3230, stone: [0.62, 0.54, 0.52], rock: [0.5, 0.4, 0.38], moss: [[0.2, 0.07, 0.03], 0.6], haz: 'vents', ease: 0.6, props: ['burnt', 'lava', 'lava', 'spire2', 'burnt', 'lava'], flowers: [0xff7a2a, 0xffb84a], grass: [0.04, 0.04, 0.35, 0.14, 0.8], thin: 0.4, foes: [[1, 'smith'], [5, 'iron']], mini: 'digger', boss: 'forge' },
  { id: 'haunt', name: 'Old Graveyard', mood: 'haunt', ui: 0x5a4a9a, turf: 0x4c6152, stone: [0.8, 0.82, 0.95], rock: [0.68, 0.68, 0.84], moss: [[0.12, 0.22, 0.14], 0.8], props: ['tomb', 'tomb', 'dead', 'lantern', 'tomb', 'pumpkin'], flowers: [0xb48cff, 0xd8d0ff], grass: [0.36, 0.06, 0.25, 0.2, 1.2], foes: [[1, 'ghost'], [5, 'wizard']], mini: 'duchess', boss: 'phantom' },
  { id: 'storm', name: 'Storm Cliffs', mood: 'gale', ui: 0x46586e, turf: 0x5f7a5a, stone: [0.76, 0.82, 0.9], rock: [0.62, 0.7, 0.8], moss: [[0.14, 0.24, 0.16], 0.8], haz: 'bolt', props: ['bentpine', 'spire3', 'mill', 'bentpine', 'rock4', 'rod'], flowers: [0x9fd0ff, 0xffffff], grass: [0.3, 0.05, 0.3, 0.24, 1.3], foes: [], mini: 'phantom', boss: 'tempest' },
  { id: 'crown', name: 'Sky Crown', mood: 'dawn', ui: 0xb88a1e, turf: 0xc9b8dc, stone: [1.18, 1.12, 1.05], rock: [1.05, 0.95, 1.12], moss: [[0.62, 0.5, 0.14], 0.45], haz: 'any', props: ['crystal', 'column', 'blossom', 'crystal2', 'blossom', 'banner'], flowers: [0xffd23c, 0xffffff, 0xf49ac0], grass: [0.78, 0.08, 0.35, 0.55, 0.9], foes: [], mini: 'tempest', boss: 'emperor' },
];
export const biomeOf = id => BIOMES.find(b => b.id === id) || BIOMES[0];

/* ---------- Scenery: vertex coloured geometry, merged into one or two meshes ---------- */
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d), cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), sph = (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b), tor = (r, t, a = TAU) => new THREE.TorusGeometry(r, t, 6, 14, a);
let solid, glow;
export class Props {
  constructor(r) { this.r = r; this.s = []; this.g = []; this.m = new THREE.Matrix4(); }
  put(geo, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = 1, glow: lit = false } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, sc = Array.isArray(s) ? s : [s, s, s]; g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...sc)).premultiply(this.m));
    const c = new THREE.Color(color), v = 0.92 + this.r() * 0.16, n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r * v; a[i * 3 + 1] = c.g * v; a[i * 3 + 2] = c.b * v; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); (lit ? this.g : this.s).push(g);
  }
  add(kind, x, y, z, k = 1) { const t = this.r() * TAU; this.m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t), new THREE.Vector3(k, k, k)); PROPS[kind](this, this.r); }
  bake(shadow = true) {
    solid ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, flatShading: false }); glow ??= new THREE.MeshBasicMaterial({ vertexColors: true }); const out = [];
    for (const [l, m] of [[this.s, solid], [this.g, glow]]) if (l.length) { const e = new THREE.Mesh(mergeGeometries(l), m); e.castShadow = shadow && m === solid; e.receiveShadow = m === solid; out.push(e); l.forEach(g => g.dispose()); }
    return out;
  }
}
const round = (p, r, cs, h = 1.7 + r() * 1.3) => { p.put(cyl(0.09, 0.16, h * 0.55), 0x6e4526, 0, h * 0.27, 0); const c = cs[Math.floor(r() * cs.length)]; for (let i = 0; i < 3; i++) p.put(ico(0.62 - i * 0.12, 2), c, (r() - 0.5) * 0.36, h * 0.55 + i * 0.42, (r() - 0.5) * 0.36, { ry: r() * TAU }); };
const pine = (p, r, a, b, lean = 0) => { const h = 2 + r() * 1.3; p.put(cyl(0.09, 0.15, h * 0.4), 0x5a3a24, 0, h * 0.18, 0); for (let i = 0; i < 4; i++) { const q = 1 - i * 0.2; p.put(cone(0.72 * q, h * 0.36, 9), i % 2 ? a : b, lean * i * 0.12, h * (0.36 + i * 0.19), 0, { rz: -lean * 0.25, ry: i }); } };
const bare = (p, r, c) => { const h = 1.8 + r() * 1.1; p.put(cyl(0.06, 0.18, h), c, 0, h / 2, 0, { rz: 0.08 }); for (let i = 0; i < 6; i++) { const a = i * 2.2 + r(), y = h * (0.45 + i * 0.09), l = 0.95 - i * 0.09; p.put(cyl(0.02, 0.06, l, 6).translate(0, l / 2, 0), c, 0, y, 0, { rx: Math.sin(a) * 0.95, rz: Math.cos(a) * 0.95 }); } };
const stones = (p, r, c, n = 3) => { for (let i = 0; i < n; i++) p.put(ico(0.28 + r() * 0.3, 1), c, (r() - 0.5) * 0.9, 0.1, (r() - 0.5) * 0.9, { s: [1, 0.75, 1.1], ry: r() * 6, rx: r() }); };
const spire = (p, r, cs, h = 1.8 + r() * 1.8) => { let y = 0; for (let i = 0; i < 4; i++) { const w = 0.72 - i * 0.12, q = h / 4; p.put(cyl(w * 0.86, w, q, 7), cs[i % cs.length], Math.sin(i * 2) * 0.05, y + q / 2, Math.cos(i * 2) * 0.05, { ry: i * 0.7 }); y += q; } };
const gem = (p, r, c, n = 5) => { for (let i = 0; i < n; i++) { const a = i * 2.4, k = i ? 0.5 + r() * 0.3 : 1; p.put(new THREE.OctahedronGeometry(0.34), c, i ? Math.cos(a) * 0.42 : 0, 0.7 * k, i ? Math.sin(a) * 0.42 : 0, { s: [k, k * 2.6, k], rz: -Math.cos(a) * (i ? 0.35 : 0), rx: Math.sin(a) * (i ? 0.35 : 0) }); } };
const PROPS = {
  tree: (p, r) => round(p, r, [0x5f9b3c, 0x7bb044, 0x4c8a48]),
  bush: (p, r) => { for (let i = 0; i < 3; i++) p.put(ico(0.34 + r() * 0.12, 2), 0x5c9640, (i - 1) * 0.34, 0.22, (r() - 0.5) * 0.3); for (let i = 0; i < 6; i++) p.put(sph(0.05, 6, 5), 0xd8232a, Math.cos(i) * 0.45, 0.4 + (i % 3) * 0.08, Math.sin(i) * 0.36); },
  bush2: (p, r) => { for (let i = 0; i < 3; i++) p.put(ico(0.34 + r() * 0.12, 2), [0xc8642a, 0xb8421e, 0xd89a32][i], (i - 1) * 0.34, 0.22, (r() - 0.5) * 0.3); },
  maple: (p, r) => round(p, r, [0xd8602a, 0xc23a20, 0xe6a030, 0xd07a22], 2.1 + r() * 1.4),
  blossom: (p, r) => round(p, r, [0xf4a8c8, 0xf8c4da, 0xe88ab4], 2.1 + r()),
  rock: (p, r) => stones(p, r, 0xa79c8c), rock2: (p, r) => stones(p, r, 0xcabfa6, 4), rock3: (p, r) => stones(p, r, 0xb8683a), rock4: (p, r) => stones(p, r, 0x7f909e),
  log: (p, r) => { p.put(cyl(0.24, 0.27, 1.5, 12), 0x7d4a26, 0, 0.25, 0, { rz: Math.PI / 2 }); for (const s of [-1, 1]) p.put(cyl(0.2, 0.2, 0.04, 12), 0xd9b070, s * 0.76, 0.25, 0, { rz: Math.PI / 2 }); p.put(ico(0.16, 1), 0x6f8a3a, 0.2, 0.47, 0.05, { s: [1.6, 0.5, 1] }); },
  mushroom: (p, r) => { for (let i = 0; i < 3; i++) { const k = 0.5 + r() * 0.6, x = (i - 1) * 0.42, z = (r() - 0.5) * 0.5; p.put(cyl(0.08 * k, 0.12 * k, 0.5 * k, 9), 0xf7ead0, x, 0.25 * k, z); p.put(new THREE.SphereGeometry(0.32 * k, 14, 7, 0, TAU, 0, Math.PI / 2), 0xd8262c, x, 0.44 * k, z); for (let j = 0; j < 4; j++) p.put(sph(0.05 * k, 6, 4), 0xffffff, x + Math.cos(j * 1.6) * 0.18 * k, 0.69 * k, z + Math.sin(j * 1.6) * 0.18 * k); } },
  mushroom2: (p, r) => { for (let i = 0; i < 4; i++) { const k = 0.6 + r() * 0.9, x = Math.cos(i * 1.7) * 0.42, z = Math.sin(i * 1.7) * 0.42; p.put(cyl(0.06 * k, 0.09 * k, 0.8 * k, 8), 0xcfd2a8, x, 0.4 * k, z); p.put(new THREE.SphereGeometry(0.26 * k, 14, 7, 0, TAU, 0, Math.PI / 2), 0x9ff06a, x, 0.72 * k, z, { glow: true }); } },
  reeds: (p, r) => { for (let i = 0; i < 9; i++) { const h = 0.9 + r() * 0.9, x = (r() - 0.5) * 0.8, z = (r() - 0.5) * 0.8, t = (r() - 0.5) * 0.3; p.put(cyl(0.02, 0.03, h, 5), 0x7d8a3a, x, h / 2, z, { rz: t }); if (i % 2) p.put(cyl(0.06, 0.06, 0.3, 7), 0x5a3a20, x - Math.sin(t) * h * 0.5, h, z); } },
  dead: (p, r) => bare(p, r, 0x5a4a3c), burnt: (p, r) => { bare(p, r, 0x1c1614); for (let i = 0; i < 4; i++) p.put(ico(0.05, 0), 0xff8a2a, (r() - 0.5) * 0.9, 1 + r() * 1.1, (r() - 0.5) * 0.9, { glow: true }); },
  palm: (p, r) => { const h = 2.2 + r() * 1.1; for (let i = 0; i < 6; i++) p.put(cyl(0.1, 0.13, h / 6 + 0.04, 8), i % 2 ? 0xa87a48 : 0x94683a, Math.sin(i * 0.28) * 0.35, (i + 0.5) * h / 6, 0, { rz: -0.16 }); const x = Math.sin(1.6) * 0.4; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; for (let j = 0; j < 3; j++) p.put(box(0.42 - j * 0.1, 0.05, 0.36), i % 2 ? 0x4f9a48 : 0x68b050, x + Math.cos(a) * (0.25 + j * 0.38), h + 0.1 - j * j * 0.14, Math.sin(a) * (0.25 + j * 0.38), { ry: -a, rz: -0.12 - j * 0.32 }); } for (let i = 0; i < 3; i++) p.put(sph(0.11, 8, 6), 0x6b4526, x + Math.cos(i * 2.1) * 0.16, h - 0.08, Math.sin(i * 2.1) * 0.16); },
  shell: (p, r) => { for (let i = 0; i < 6; i++) p.put(sph(0.12, 8, 6), 0xf6b8a0, Math.sin((i - 2.5) * 0.4) * 0.3, 0.12 + Math.cos((i - 2.5) * 0.4) * 0.2, 0, { s: [0.6, 1.9, 0.6], rz: -(i - 2.5) * 0.4 }); for (let i = 0; i < 5; i++) p.put(cone(0.11, 0.42, 6), 0xf08a4a, 0.7 + Math.cos(i * 1.257) * 0.18, 0.05, 0.3 + Math.sin(i * 1.257) * 0.18, { rx: Math.PI / 2, rz: -i * 1.257 + Math.PI / 2 }); },
  parasol: (p, r) => { p.put(cyl(0.04, 0.04, 1.9, 8), 0xf7ead0, 0, 0.95, 0, { rz: 0.15 }); const c = [0xd8232a, 0x1c7f86, 0xf4b400][Math.floor(r() * 3)]; for (let i = 0; i < 8; i++) p.put(new THREE.ConeGeometry(1.0, 0.5, 3, 1, true, i * TAU / 8, TAU / 8), i % 2 ? c : 0xfff6e4, -0.14, 1.85, 0, { rz: 0.15 }); p.put(box(0.7, 0.06, 1.3), c, 0.7, 0.1, 0.1); },
  cactus: (p, r) => { const h = 1.3 + r() * 1.2, c = 0x4f8a4a, cap = (x, y, z, R, H, o = {}) => p.put(new THREE.CapsuleGeometry(R, H, 4, 10), c, x, y, z, o); cap(0, h / 2, 0, 0.24, h); for (const s of r() < 0.7 ? [-1, 1] : [1]) { const y = h * (0.45 + r() * 0.2); cap(s * 0.36, y, 0, 0.12, 0.35, { rz: Math.PI / 2 }); cap(s * 0.55, y + 0.32, 0, 0.12, 0.42); } p.put(sph(0.12, 8, 6), 0xf0567a, 0, h + 0.28, 0); },
  spire: (p, r) => spire(p, r, [0xc8743c, 0xa8532c, 0xd98f52, 0xb8623a]), spire2: (p, r) => { spire(p, r, [0x2c2422, 0x3a2e2a]); for (let i = 0; i < 3; i++) p.put(box(0.05, 0.5, 0.05), 0xff5a1a, Math.cos(i * 2.1) * 0.62, 0.5 + i * 0.4, Math.sin(i * 2.1) * 0.62, { rz: 0.2, glow: true }); }, spire3: (p, r) => spire(p, r, [0x6f7f90, 0x5a6a7c]),
  skull: (p) => { p.put(sph(0.36, 14, 10), 0xf1e6cf, 0, 0.36, 0, { s: [1, 0.9, 1.1] }); p.put(box(0.36, 0.2, 0.3), 0xe6d8bc, 0, 0.12, 0.26); for (const s of [-1, 1]) { p.put(sph(0.1, 8, 6), 0x2a1a10, s * 0.14, 0.36, 0.33); p.put(cone(0.09, 0.62, 7), 0xf1e6cf, s * 0.5, 0.6, 0, { rz: -s * 0.95 }); } },
  pine: (p, r) => pine(p, r, 0xeef6fa, 0x3f7a62), bentpine: (p, r) => pine(p, r, 0x3f6a52, 0x4f7a5a, 1),
  iceberg: (p, r) => gem(p, r, 0xbfeefa, 4),
  snowman: (p) => { for (const [y, k] of [[0.36, 0.44], [0.94, 0.32], [1.38, 0.22]]) p.put(sph(k, 16, 11), 0xf8fcff, 0, y, 0); p.put(cone(0.05, 0.3, 7), 0xf28a2a, 0, 1.38, 0.32, { rx: Math.PI / 2 }); for (const s of [-1, 1]) { p.put(sph(0.035, 6, 5), 0x1a1a1a, s * 0.08, 1.45, 0.2); p.put(cyl(0.02, 0.03, 0.6, 5), 0x5a3a24, s * 0.5, 1.05, 0, { rz: -s * 1.1 }); } p.put(cone(0.2, 0.5, 12), 0xd8232a, 0, 1.76, 0); },
  lava: (p, r) => { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; p.put(ico(0.3 + r() * 0.1, 0), 0x2a2020, Math.cos(a) * 0.62, 0.06, Math.sin(a) * 0.62, { ry: r() * 6 }); } p.put(cyl(0.58, 0.58, 0.06, 14), 0xff6a1a, 0, 0.09, 0, { glow: true }); p.put(cyl(0.3, 0.3, 0.07, 12), 0xffc04a, 0.08, 0.1, 0.05, { glow: true }); },
  tomb: (p, r) => { const c = [0x8a90a0, 0x767c90, 0x9a9eac][Math.floor(r() * 3)], t = (r() - 0.5) * 0.25; if (r() < 0.3) { p.put(box(0.2, 1.15, 0.18), c, 0, 0.55, 0, { rz: t }); p.put(box(0.72, 0.2, 0.18), c, 0, 0.75, 0, { rz: t }); } else { p.put(box(0.7, 0.7, 0.2), c, 0, 0.35, 0, { rz: t }); p.put(cyl(0.35, 0.35, 0.2, 18), c, -Math.sin(t) * 0.7, 0.7, 0, { rx: Math.PI / 2, ry: 0 }); } p.put(box(0.9, 0.12, 1.3), 0x4a3a30, 0, 0.04, 0.75); },
  lantern: (p) => { p.put(cyl(0.05, 0.07, 1.7, 8), 0x2a2a34, 0, 0.85, 0); p.put(box(0.5, 0.05, 0.05), 0x2a2a34, 0.22, 1.68, 0); p.put(sph(0.17, 10, 8), 0xffc05a, 0.42, 1.42, 0, { glow: true }); p.put(cone(0.2, 0.16, 6), 0x2a2a34, 0.42, 1.63, 0); },
  pumpkin: (p, r) => { for (let j = 0; j < 2; j++) { const x = j * 0.7, k = 1 - j * 0.35; for (let i = 0; i < 7; i++) p.put(sph(0.22 * k, 9, 7), 0xe8782a, x + Math.cos(i * 0.898) * 0.16 * k, 0.22 * k, Math.sin(i * 0.898) * 0.16 * k, { s: [0.8, 1.15, 0.8] }); p.put(cyl(0.03, 0.05, 0.16, 6), 0x4f6a2a, x, 0.5 * k, 0); for (const s of [-1, 1]) p.put(cone(0.06 * k, 0.1 * k, 3), 0xffe27a, x + s * 0.12 * k, 0.29 * k, 0.375 * k, { glow: true }); p.put(box(0.2 * k, 0.05 * k, 0.03), 0xffe27a, x, 0.15 * k, 0.38 * k, { glow: true }); } },
  mill: (p) => { p.put(cyl(0.42, 0.68, 1.9, 10), 0xdfe3e6, 0, 0.95, 0); p.put(cone(0.56, 0.6, 10), 0x46586e, 0, 2.15, 0); for (let i = 0; i < 4; i++) p.put(box(0.26, 1.1, 0.04).translate(0.06, 0.62, 0), i % 2 ? 0xf7ead0 : 0xe6d2a4, 0, 1.75, 0.62, { rz: i * Math.PI / 2 + 0.4 }); },
  rod: (p) => { p.put(cyl(0.04, 0.09, 2.7, 8), 0xb8733a, 0, 1.35, 0); for (let i = 0; i < 3; i++) p.put(tor(0.16, 0.04), 0xd8a05a, 0, 0.7 + i * 0.3, 0, { rx: Math.PI / 2 }); p.put(sph(0.14, 10, 8), 0x9fd8ff, 0, 2.75, 0, { glow: true }); },
  crystal: (p, r) => gem(p, r, 0xb48cff), crystal2: (p, r) => gem(p, r, 0xffd98a),
  column: (p, r) => { const n = 2 + Math.floor(r() * 3); p.put(box(0.8, 0.18, 0.8), 0xf4efe6, 0, 0.09, 0); for (let i = 0; i < n; i++) p.put(cyl(0.27, 0.29, 0.62, 14), 0xfaf6ee, (r() - 0.5) * 0.05, 0.5 + i * 0.62, 0); p.put(box(0.74, 0.16, 0.74), 0xffd04a, 0, 0.27 + n * 0.62, 0); },
  banner: (p, r) => { p.put(cyl(0.045, 0.06, 2.5, 8), 0xf7ead0, 0, 1.25, 0); p.put(sph(0.1, 10, 8), 0xffd04a, 0, 2.55, 0); p.put(box(0.72, 1.0, 0.04), r() < 0.5 ? 0xd8232a : 0x1c7f86, 0.4, 1.85, 0); p.put(cone(0.36, 0.3, 4), 0xffd04a, 0.4, 1.85, 0.03, { s: [0.7, 1, 0.1] }); },
};
