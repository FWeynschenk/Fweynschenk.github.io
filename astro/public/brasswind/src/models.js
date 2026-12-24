// Everything visible is generated here: textures, ships, guns, crew and scenery.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { shared } from './gfx.js';
import { SHIPS } from './data.js';
import { TAU, clamp, lerp, rng, smooth } from './util.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TEAM_CLOTH = [0xa8431f, 0x1f7f73], TEAM_GLOW = [[5, 1.9, 0.6], [0.8, 4.4, 3.4]];

// ---- textures ----
const PR = rng(5), HT = Float32Array.from({ length: 65536 }, () => PR());
const tn = (u, v, px, py, s = 0) => { const x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), h = (p, q) => HT[((((p % px) + px) % px) * 73 + (((q % py) + py) % py) * 1031 + s * 7919) & 65535]; return lerp(lerp(h(i, j), h(i + 1, j), a), lerp(h(i, j + 1), h(i + 1, j + 1), a), b); };
const fb = (u, v, p, s, o = 4) => { let a = 0, k = 0.5; for (let i = 0; i < o; i++) { a += k * tn(u, v, p << i, p << i, s + i); k *= 0.5; } return a; };
function texset(n, fn, bump) {
  const H = new Float32Array(n * n), c = new Uint8Array(n * n * 4), m = new Uint8Array(n * n * 4), N = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, [h, l, r, me, tr = 1, tb = 1] = fn(x / n, y / n); H[i] = h; const g = clamp(l) * 255; c[i * 4] = clamp(l * tr) * 255; c[i * 4 + 1] = g; c[i * 4 + 2] = clamp(l * tb) * 255; c[i * 4 + 3] = 255; m[i * 4 + 1] = clamp(r) * 255; m[i * 4 + 2] = clamp(me) * 255; m[i * 4 + 3] = 255; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, a = (H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n]) * bump, b = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * bump, l = Math.hypot(a, b, 1); N[i] = (-a / l * 0.5 + 0.5) * 255; N[i + 1] = (-b / l * 0.5 + 0.5) * 255; N[i + 2] = (1 / l * 0.5 + 0.5) * 255; N[i + 3] = 255; }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const mr = mk(m); return { map: mk(c, true), normalMap: mk(N), roughnessMap: mr, metalnessMap: mr };
}
const TEX = {
  wood: () => texset(512, (u, v) => { const p = v * 8, k = Math.floor(p), f = p - k, seam = smooth(0, 0.06, Math.min(f, 1 - f)), off = HT[k * 37], ju = (u + off) % 1, joint = smooth(0, 0.004, Math.min(ju, 1 - ju)), gr = tn(u, v, 6, 128, k) * 0.6 + tn(u, v, 24, 256, 3) * 0.4, nail = smooth(0.012, 0.007, Math.hypot(Math.min(ju, 1 - ju) - 0.018, (Math.abs(f - 0.5) - 0.28) / 8)), t = 0.62 + HT[k * 91 + 5] * 0.22 + (ju > 0.5 ? 0.03 : 0); return [seam * joint * 0.8 + gr * 0.22 - nail * 0.3, (t + (gr - 0.5) * 0.30) * (0.38 + 0.62 * seam * joint) * (1 - nail * 0.6), 0.62 + gr * 0.25, 0, 1.03, 0.94]; }, 3.2),
  iron: () => texset(512, (u, v) => { const p = u * 2, q = v * 2, f = p % 1, g = q % 1, e = Math.min(f, 1 - f, g, 1 - g), seam = smooth(0, 0.014, e), c = x => Math.abs(((x * 8) % 1) - 0.5) / 8, d1 = Math.hypot(Math.min(f, 1 - f) - 0.05, c(g)), d2 = Math.hypot(Math.min(g, 1 - g) - 0.05, c(f)), riv = smooth(0.02, 0.012, Math.min(d1, d2)), n = fb(u, v, 6, 3), rust = smooth(0.52, 0.72, fb(u, v, 5, 11) + (1 - seam) * 0.1); return [seam * 0.8 + riv * 0.7 + n * 0.15, (0.62 + n * 0.25) * (0.5 + 0.5 * seam), 0.42 + n * 0.25 + rust * 0.3, 0.85 - rust * 0.6, 1 + rust * 0.28, 1 - rust * 0.3]; }, 2.6),
  brass: () => texset(256, (u, v) => { const n = fb(u, v, 5, 21), s = tn(u, v, 4, 96, 9), pat = smooth(0.5, 0.75, fb(u, v, 4, 31)); return [n * 0.4 + s * 0.08, 0.8 + n * 0.25 - pat * 0.28, 0.24 + n * 0.2 + pat * 0.3, 1 - pat * 0.35, 1 - pat * 0.12, 1 + pat * 0.35]; }, 1.2),
  cloth: () => texset(512, (u, v) => { const wv = Math.sin(u * TAU * 128) * Math.sin(v * TAU * 128), n = fb(u, v, 4, 41, 5), f = (u * 2) % 1, e = Math.min(f, 1 - f), seam = smooth(0.012, 0.004, Math.abs(e - 0.02)), st = Math.sin(v * TAU * 48) > 0.2 ? smooth(0.03, 0.024, Math.abs(e - 0.035)) * 0.5 : 0, dirt = smooth(0.45, 0.8, fb(u, v, 3, 51)); return [n * 1.4 + wv * 0.05 + seam * 0.6 + st * 0.3, 0.82 + n * 0.26 - dirt * 0.18 - seam * 0.12, 0.86, 0, 1, 1 - dirt * 0.06]; }, 2.2),
};
const SCALE = { wood: 3.2, iron: 2.6, brass: 2, cloth: 5, plain: 1, glow: 1 }, MATS = {};
const DAMAGE = `
uniform highp sampler3D tNoise; uniform float uDmg; varying vec3 vLoc; `;
export function mat(k, own) {
  const base = MATS[k] ??= k === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : k === 'plain' ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }) : new THREE.MeshStandardMaterial({ vertexColors: true, ...TEX[k](), roughness: 1, metalness: 1, side: k === 'cloth' || k === 'wood' ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: k === 'brass' || k === 'iron' ? 1.35 : 1 });
  if (!own || k === 'glow' || k === 'plain') return base;
  // Per-ship copy that burns, and for cloth tears, as damage goes up.
  const m = base.clone(), cloth = k === 'cloth'; m.onBeforeCompile = s => {
    s.uniforms.tNoise = shared.tNoise; s.uniforms.uDmg = own; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + DAMAGE).replace('#include <color_fragment>', `#include <color_fragment>
      float dn=texture(tNoise,vLoc*${cloth ? '.045' : '.07'}).r*.75+texture(tNoise,vLoc*.21).g*.25, th=1.02-uDmg*${cloth ? '.62' : '.60'};
      ${cloth ? 'if(uDmg>.12&&dn>th) discard; diffuseColor.rgb*=mix(1.,.10,smoothstep(th-.09,th,dn)*step(.12,uDmg));' : 'float ch=smoothstep(th-.10,th+.04,dn); diffuseColor.rgb*=mix(1.,.10,ch);'}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${cloth ? '' : 'totalEmissiveRadiance+=vec3(2.6,.55,.08)*smoothstep(.05,0.,abs(dn-th-.05))*smoothstep(.55,1.,uDmg)*.8;'}`);
  }; m.customProgramCacheKey = () => 'dmg' + cloth; return m;
}

// ---- geometry builder: collects parts and merges them per material ----
const col = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler();
export class Build {
  constructor() { this.b = {}; }
  add(k, g, c, { p = [0, 0, 0], r, s = 1, q } = {}) {
    g = g.index ? g.toNonIndexed() : g.clone(); q ? Q.copy(q) : Q.setFromEuler(EU.set(...(r || [0, 0, 0])));
    g.applyMatrix4(M.compose(V(...p), Q, Array.isArray(s) ? V(...s) : V(s, s, s)));
    const P = g.attributes.position, N = g.attributes.normal, n = P.count, uv = new Float32Array(n * 2), sc = 1 / SCALE[k], had = g.attributes.color;
    for (let i = 0; i < n; i += 3) { let ax = 0, ay = 0, az = 0; for (let j = 0; j < 3; j++) { ax += Math.abs(N.getX(i + j)); ay += Math.abs(N.getY(i + j)); az += Math.abs(N.getZ(i + j)); } for (let j = i; j < i + 3; j++) { const x = P.getX(j), y = P.getY(j), z = P.getZ(j); if (ax >= ay && ax >= az) { uv[j * 2] = z * sc; uv[j * 2 + 1] = y * sc; } else if (ay >= az) { uv[j * 2] = z * sc; uv[j * 2 + 1] = x * sc; } else { uv[j * 2] = x * sc; uv[j * 2 + 1] = y * sc; } } }
    const C = new Float32Array(n * 3); if (Array.isArray(c)) col.setRGB(...c); else col.set(c ?? 0xffffff); for (let i = 0; i < n; i++) { C[i * 3] = col.r * (had ? had.getX(i) : 1); C[i * 3 + 1] = col.g * (had ? had.getY(i) : 1); C[i * 3 + 2] = col.b * (had ? had.getZ(i) : 1); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', P); o.setAttribute('normal', N); o.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); (this.b[k] ??= []).push(o); return this;
  }
  box(k, c, w, h, d, x, y, z, r) { return this.add(k, new THREE.BoxGeometry(w, h, d), c, { p: [x, y, z], r }); }
  cyl(k, c, r0, r1, h, x, y, z, r, seg = 14) { return this.add(k, new THREE.CylinderGeometry(r0, r1, h, seg), c, { p: [x, y, z], r }); }
  tor(k, c, R, t, x, y, z, r, seg = 24, arc = TAU) { return this.add(k, new THREE.TorusGeometry(R, t, 6, seg, arc), c, { p: [x, y, z], r }); }
  sph(k, c, R, x, y, z, s = 1) { return this.add(k, new THREE.SphereGeometry(R, 14, 10), c, { p: [x, y, z], s }); }
  bar(k, c, a, b, t, seg = 5) { const d = V(...b).sub(V(...a)), l = d.length(); return this.add(k, new THREE.CylinderGeometry(t, t, l, seg), c, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], q: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()) }); }
  geos() { return this.g ??= Object.fromEntries(Object.entries(this.b).map(([k, l]) => [k, mergeGeometries(l)])); }
  mesh(mats) { const g = new THREE.Group(); for (const [k, geo] of Object.entries(this.geos())) { const m = new THREE.Mesh(geo, mats?.[k] || mat(k)); m.castShadow = k !== 'glow'; m.receiveShadow = k !== 'glow'; g.add(m); } return g; }
}
function grid(nu, nv, f, color) {
  const pos = [], c = [], P = []; for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) P[i].push(f(i / nu, j / nv)); }
  const N = P.map((r, i) => r.map((_, j) => { const a = V(...P[Math.min(i + 1, nu)][j]).sub(V(...P[Math.max(i - 1, 0)][j])), b = V(...P[i][Math.min(j + 1, nv)]).sub(V(...P[i][Math.max(j - 1, 0)])); return a.cross(b).normalize(); })), nor = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const k = color ? color((i + 0.5) / nu, (j + 0.5) / nv) : [1, 1, 1]; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push(...P[i + a][j + b]); const n = N[i + a][j + b]; nor.push(n.x, n.y, n.z); c.push(...k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const BR = 0xd9a24e, BR2 = 0xb87a3a, IR = 0x6b6e74, IR2 = 0x3c3e44, DW = 0x6a4326, MW = 0x9a6a3c, LW = 0xc79a62, ROPE = 0xa58a5c, WARM = [5.5, 2.7, 0.85];

// ---- ships ----
const hullCache = new Map();
export function shipShape(kind) {
  const s = SHIPS[kind], L = s.len, B = s.beam, D = s.depth, blunt = kind === 'mauler';
  const w = t => B / 2 * (t < 0.45 ? Math.max(0.03, Math.pow(Math.sin(t / 0.45 * PI / 2), blunt ? 0.5 : 0.8)) : 1 - 0.3 * ((t - 0.45) / 0.55) ** 2);
  const sh = t => D * (t < 0.5 ? 0.2 * ((0.5 - t) / 0.5) ** 2 : 0.13 * ((t - 0.5) / 0.5) ** 2);
  const d = t => D * (t < 0.3 ? 0.22 + 0.78 * Math.sin(t / 0.3 * PI / 2) : 1 - 0.38 * ((t - 0.3) / 0.7) ** 2), z = t => -L / 2 + t * L;
  const pt = (t, a, k = 1) => { const c = Math.cos(a), q = Math.sin(a); return [w(t) * k * Math.sign(c) * Math.pow(Math.abs(c), 0.62), sh(t) - d(t) * k * Math.pow(q, 0.85), z(t)]; };
  return { s, L, B, D, w, sh, d, z, pt };
}
function shipParts(kind, team) {
  const key = kind + team; if (hullCache.has(key)) return hullCache.get(key);
  const H = shipShape(kind), { s, L, B, D, w, sh, z, pt } = H, b = new Build(), cloth = rgb(TEAM_CLOTH[team]), dark = rgb(DW), mid = rgb(MW), cream = rgb(0xd8c49a), N = 34, Mj = 26, rim = 0.85, big = kind === 'bulwark', arm = kind === 'mauler';
  // Hull shell with a raised rim; planks painted in the team colour below it.
  b.add('wood', grid(N, Mj, (t, v) => { const j = v * Mj; if (j < 1) { const p = pt(t, 0); return [p[0] * 1.03, p[1] + rim, p[2]]; } if (j > Mj - 1) { const p = pt(t, PI); return [p[0] * 1.03, p[1] + rim, p[2]]; } return pt(t, (j - 1) / (Mj - 2) * PI); }, (t, v) => { const e = Math.min(v, 1 - v) * Mj; return e < 1 ? mid : e < 3 ? cloth : e < 4 ? rgb(0xc9a76a) : e < 9 ? mid : dark; }), 0xffffff);
  b.add('wood', grid(N, 6, (t, v) => [w(t) * 0.99 * (1 - 2 * v), sh(t) + 0.03, z(t)]), LW);
  const tr = []; for (let j = 0; j <= 20; j++) tr.push(pt(1, j / 20 * PI)); b.add('wood', grid(1, 20, (u, v) => { const p = tr[Math.round(v * 20)]; return [p[0] * u, lerp(sh(1) + rim, p[1], u), p[2] + 0.02]; }), MW);
  // Ribs, keel, wales, rail cap.
  const rib = (t, wd, k, m, c, a0 = 0.03, a1 = 0.97) => b.add(m, grid(1, 18, (u, v) => { const p = pt(t + (u - 0.5) * wd / L, (a0 + v * (a1 - a0)) * PI, k); return p; }), c);
  for (const t of big ? [0.12, 0.27, 0.42, 0.57, 0.72, 0.87] : [0.14, 0.34, 0.56, 0.8]) rib(t, 0.42, 1.025, arm ? 'iron' : 'brass', arm ? IR : BR2);
  if (arm) for (let i = 0; i < 6; i++) rib(0.05 + i * 0.045, 1.05, 1.035, 'iron', IR2, 0.06, 0.94);
  const line = (a, m, c, r, k = 1.02, dy = 0) => { const p = Array.from({ length: 24 }, (_, i) => { const q = pt(i / 23, a, k); return V(q[0] * (dy ? 1.03 : 1), q[1] + dy, q[2]); }); b.add(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, r, 5), c); };
  for (const a of [0.001, PI - 0.001]) { line(a, 'brass', BR, 0.1, 1, rim); line(a, 'wood', DW, 0.13); } for (const a of [0.42, PI - 0.42]) line(a, 'wood', DW, 0.11);
  const kp = Array.from({ length: 20 }, (_, i) => { const p = pt(0.02 + i / 19 * 0.98, PI / 2, 1.02); return V(...p); }); b.add('iron', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kp), 36, 0.2, 6), IR2);
  // Bow: ram or figurehead.
  const by = sh(0);
  if (arm) { b.add('iron', new THREE.ConeGeometry(1.7, 5.4, 4), IR, { p: [0, by - D * 0.25, -L / 2 - 1.6], r: [-PI / 2, PI / 4, 0], s: [1, 1, 0.8] }); b.tor('brass', BR, 1.35, 0.16, 0, by - D * 0.25, -L / 2 + 0.6); for (const x of [-1, 1]) b.add('iron', new THREE.ConeGeometry(0.4, 2.6, 6), IR2, { p: [x * 1.5, by + 0.1, -L / 2 + 0.2], r: [-PI / 2, 0, 0] }); }
  else { b.bar('wood', DW, [0, by, -L / 2 + 0.6], [0, by + 1.5, -L / 2 - L * 0.16], 0.16, 7); b.sph('brass', BR, 0.34, 0, by + 0.35, -L / 2 - 0.7); b.add('brass', new THREE.ConeGeometry(0.26, 1.2, 8), BR, { p: [0, by + 1.6, -L / 2 - L * 0.175], r: [-PI / 2 + 0.38, 0, 0] }); }
  // Stern cabin with lit windows. Its roof carries the stern gun.
  const stern = s.slots.find(q => q.name === 'Stern'), ch = stern ? stern.y : big ? 3 : 1.9, z0 = z(big ? 0.76 : 0.75), z1 = z(0.985), cl = z1 - z0, cw = w(0.87) * 1.72, zc = (z0 + z1) / 2, base = sh(0.88);
  b.box('wood', MW, cw, ch, cl, 0, base + ch / 2, zc); b.box('wood', DW, cw + 0.5, 0.16, cl + 0.6, 0, base + ch + 0.05, zc); for (const x of [-1, 1]) for (const k of [0, 1]) b.box('brass', BR2, 0.14, ch, 0.14, x * cw / 2, base + ch / 2, k ? z1 : z0);
  for (const x of [-1, 1]) for (let i = 0; i < (big ? 4 : 2); i++) { const zz = z0 + (i + 0.5) * cl / (big ? 4 : 2); b.box('glow', WARM, 0.06, ch * 0.36, 0.55, x * (cw / 2 + 0.01), base + ch * 0.56, zz); b.box('brass', BR, 0.1, 0.07, 0.75, x * (cw / 2 + 0.03), base + ch * 0.36, zz); }
  for (let i = 0; i < (big ? 4 : 3); i++) { const x = (i - (big ? 1.5 : 1)) * cw / (big ? 4.3 : 3.4); b.box('glow', WARM, 0.62, ch * 0.42, 0.06, x, base + ch * 0.55, z1 + 0.01); b.box('brass', BR, 0.05, ch * 0.42, 0.1, x, base + ch * 0.55, z1 + 0.03); }
  b.box('glow', [3, 1.5, 0.5], 0.5, 0.4, 0.05, cw * 0.27, base + ch * 0.6, z0 - 0.02); b.box('wood', DW, 0.85, Math.min(ch * 0.8, 1.8), 0.08, -cw * 0.15, base + Math.min(ch * 0.4, 0.9), z0 - 0.03);
  const ry = base + ch + 0.75; for (const x of [-1, 1]) { b.bar('brass', BR, [x * cw / 2, ry, z0], [x * cw / 2, ry, z1], 0.05); for (let i = 0; i < 4; i++) b.bar('brass', BR, [x * cw / 2, ry - 0.75, lerp(z0, z1, i / 3)], [x * cw / 2, ry, lerp(z0, z1, i / 3)], 0.04); }
  for (const x of [-1, 1]) { b.cyl('brass', BR, 0.1, 0.2, 0.6, x * cw * 0.45, base + ch + 0.5, z1 + 0.35); b.sph('glow', TEAM_GLOW[team], 0.2, x * cw * 0.45, base + ch + 0.95, z1 + 0.35); }
  // Helm, boiler and stack.
  const hz = z0 + 0.7, hy = base + ch + 0.13; // the wheel stands on the cabin roof
  b.cyl('wood', DW, 0.16, 0.26, 1, 0, hy + 0.5, hz); b.tor('brass', BR, 0.52, 0.06, 0, hy + 1.2, hz - 0.12); for (let i = 0; i < 4; i++) b.add('wood', new THREE.CylinderGeometry(0.035, 0.035, 1.35, 5), DW, { p: [0, hy + 1.2, hz - 0.12], r: [0, 0, i * PI / 4] });
  const bz = L * 0.1, r = B * 0.12, bo = B * 0.2; b.cyl('iron', IR, r, r, 2.6, bo, sh(0.6) + r + 0.15, bz, [PI / 2, 0, 0], 18); for (const k of [-1, 0, 1]) b.tor('brass', BR, r + 0.02, 0.07, bo, sh(0.6) + r + 0.15, bz + k * 1.05); b.sph('iron', IR, r, bo, sh(0.6) + r + 0.15, bz + 1.3, [1, 1, 0.5]); b.cyl('glow', [7, 2.2, 0.4], r * 0.55, r * 0.55, 0.06, bo, sh(0.6) + r + 0.15, bz - 1.32, [PI / 2, 0, 0]); b.tor('brass', BR, r * 0.6, 0.08, bo, sh(0.6) + r + 0.15, bz - 1.34);
  const sx = B * 0.53, sy = sh(0.6) + 3.4; b.cyl('iron', IR2, 0.26, 0.3, 2, bo, sh(0.6) + r * 2 + 0.9, bz + 0.4); b.bar('iron', IR2, [bo, sh(0.6) + r * 2 + 1.7, bz + 0.4], [sx, sy, bz + 1], 0.25, 10); b.cyl('iron', IR2, 0.36, 0.25, 1.4, sx, sy + 0.5, bz + 1); b.tor('brass', BR, 0.36, 0.07, sx, sy + 1.2, bz + 1, [PI / 2, 0, 0]);
  const rnd = rng(kind.length * 7 + 1); for (let i = 0; i < 7; i++) { const t = 0.3 + rnd() * 0.36, x = -w(t) * (0.35 + rnd() * 0.4); if (Math.abs(z(t) + 1) < 2) continue; rnd() < 0.5 ? b.cyl('wood', MW, 0.32, 0.32, 0.85, x, sh(t) + 0.45, z(t)) : b.box('wood', LW, 0.8, 0.7, 0.8, x, sh(t) + 0.38, z(t), [0, rnd(), 0]); }
  // Balloon frame, rigging, fins.
  const bag = s.bag, xs = bag.n === 2 ? [-bag.x, bag.x] : [0], prof = t => Math.pow(Math.sin(PI * Math.pow(clamp(t, 0.0005, 0.9995), 0.86)), 0.52), bb = new Build(), G = 14;
  const bp = (t, a, k = 1) => { const rr = bag.r * prof(t) * k * (1 - 0.028 * Math.pow(Math.abs(Math.cos(a * G / 2)), 0.6)); return [Math.cos(a) * rr, Math.sin(a) * rr * 0.97, (t - 0.5) * bag.l]; };
  for (const x of xs) {
    const at = { p: [x, bag.y, bag.z] };
    bb.add('cloth', grid(44, G * 4, (t, v) => bp(t, -v * TAU), (t, v) => { const g = Math.floor(v * G); return t > 0.8 || (t > 0.17 && t < 0.25) ? cloth : (g % 7 === 1 || g % 7 === 5) ? cloth : g % 2 ? cream : rgb(0xcbb488); }), 0xffffff, at);
    for (const t of [0.035, 0.3, 0.55, 0.78]) b.add('brass', grid(1, G * 4, (u, v) => bp(t + (u - 0.5) * 0.34 / bag.l, -v * TAU, 1.014)), BR2, at);
    b.add('brass', grid(8, G * 4, (t, v) => bp(t * 0.05, -v * TAU, 1.025)), BR, at); b.add('brass', new THREE.ConeGeometry(0.3, 1.8, 10), BR, { p: [x, bag.y, bag.z - bag.l / 2 - 0.7], r: [-PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4 * (bag.n === 2 ? 1 : 0), c = Math.cos(a), q = Math.sin(a), rr = bag.r, f = (y, zz) => [x + c * y, bag.y + q * y, bag.z + zz], P = [f(rr * 0.5, bag.l * 0.3), f(rr * 1.35, bag.l * 0.43), f(rr * 1.35, bag.l * 0.55), f(rr * 0.15, bag.l * 0.49)]; bb.add('cloth', grid(6, 6, (u, v) => { const l = (A, Bb) => A.map((n, k) => lerp(n, Bb[k], v)), m = l(P[0], P[1]), n2 = l(P[3], P[2]); return m.map((n, k) => lerp(n, n2[k], u)); }), TEAM_CLOTH[team]); for (let k = 0; k < 4; k++) b.bar('brass', BR, P[k], P[(k + 1) % 4], 0.07); }
    for (const k of [-1, 1]) b.bar('wood', DW, [x + k * bag.r * 0.5, bag.y - bag.r * 0.9, bag.z - bag.l * 0.24], [x + k * bag.r * 0.5, bag.y - bag.r * 0.9, bag.z + bag.l * 0.24], 0.13);
  }
  for (const k of [-1, 1]) for (const [i, t] of [0.14, 0.27, 0.42, 0.58, 0.72, 0.86].entries()) { const p = pt(t, k > 0 ? 0 : PI), zz = clamp(z(t) * 1.05, bag.z - bag.l * 0.36, bag.z + bag.l * 0.36), br2 = bag.r * prof((zz - bag.z) / bag.l + 0.5), x = xs[k > 0 ? xs.length - 1 : 0] + k * br2 * (xs.length > 1 ? 0.1 : 0.62), y = bag.y - br2 * (xs.length > 1 ? 0.95 : 0.74); b.bar(i % 2 ? 'iron' : 'wood', i % 2 ? IR2 : ROPE, [p[0], p[1] + rim, p[2]], [x, y, zz], i % 2 ? 0.09 : 0.045); if (i < 5 && !(i % 2)) { const n = pt([0.27, 0.42, 0.58, 0.72, 0.86][i], k > 0 ? 0 : PI); b.bar('wood', ROPE, [n[0], n[1] + rim, n[2]], [x, y, zz], 0.035); } }
  // Engine pods on struts.
  for (const e of s.engines) { const k = Math.sign(e[0]), rr = 0.62 + s.mass * 0.007, l = 2.6 + s.mass * 0.02; b.cyl('iron', IR, rr, rr * 0.82, l, e[0], e[1], e[2], [PI / 2, 0, 0], 18); b.cyl('brass', BR, rr * 1.12, rr * 1.12, 0.35, e[0], e[1], e[2] - l * 0.42, [PI / 2, 0, 0], 18); b.sph('brass', BR, rr * 0.95, e[0], e[1], e[2] - l / 2, [1, 1, 0.8]); b.tor('brass', BR, rr * 1.0, 0.07, e[0], e[1], e[2] + l * 0.25); b.cyl('glow', [6, 2.2, 0.5], rr * 0.5, rr * 0.5, 0.05, e[0], e[1] + rr * 0.6, e[2], [0, 0, 0]);
    const wx = w(e[2] / L + 0.5) * k; for (const o of [-0.8, 0.8]) { b.bar('iron', IR2, [wx, sh(0.7) + 0.6, e[2] + o], [e[0], e[1], e[2] + o * 0.7], 0.13); b.bar('iron', IR2, [wx * 0.97, sh(0.7) - 0.9, e[2] + o], [e[0], e[1] - rr * 0.6, e[2] + o * 0.7], 0.09); } b.tor('brass', BR2, rr * 2.35, 0.09, e[0], e[1], e[2] + l / 2 + 0.45, [0, 0, 0], 28); for (let i = 0; i < 3; i++) b.add('brass', new THREE.CylinderGeometry(0.04, 0.04, rr * 4.7, 4), BR2, { p: [e[0], e[1], e[2] + l / 2 + 0.3], r: [0, 0, i * PI / 3] }); }
  // Rudder, flagstaff, hanging lanterns.
  b.box('wood', cloth, 0.12, D * 0.85, 1.7, 0, sh(1) - D * 0.35, L / 2 + 0.75); b.bar('brass', BR, [0, sh(1) + 0.4, L / 2 + 0.1], [0, sh(1) - D * 0.8, L / 2 + 0.1], 0.09);
  for (const k of [-1, 1]) { const p = pt(0.2, k > 0 ? 0 : PI); b.bar('brass', BR, [p[0], p[1] + rim, p[2]], [p[0] + k * 0.6, p[1] + rim + 0.9, p[2]], 0.04); b.sph('glow', WARM, 0.15, p[0] + k * 0.6, p[1] + rim + 0.75, p[2]); }
  const out = { b, bb, H, helm: [0, hy, hz + 0.75], stack: [sx, sy + 1.3, bz + 1], boiler: [0, sh(0.6), bz], cabin: ch + base }; hullCache.set(key, out); return out;
}
let prop; const propGeo = () => prop ??= (() => { const b = new Build(); b.sph('brass', BR, 0.32, 0, 0, 0, [1, 1, 1.3]); for (let i = 0; i < 4; i++) { const g = new THREE.BoxGeometry(0.34, 1.35, 0.05, 1, 3), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const y = p.getY(j) + 0.85, a = 0.7 - y * 0.25, x = p.getX(j) * (1.25 - Math.abs(y - 0.9) * 0.6), zz = p.getZ(j); p.setXYZ(j, x * Math.cos(a) - zz * Math.sin(a), y, x * Math.sin(a) + zz * Math.cos(a)); } g.computeVertexNormals(); b.add('brass', g, BR2, { r: [0, 0, i * PI / 2] }); } return b; })();

// ---- guns: { base, yaw, pitch } with the muzzle distance ----
const gunCache = new Map();
function gunParts(key) {
  if (gunCache.has(key)) return gunCache.get(key);
  const y = new Build(), p = new Build(), X = [PI / 2, 0, 0], tube = (m, c, r0, r1, z0, z1, x = 0, yy = 0, seg = 14) => p.cyl(m, c, r1, r0, z0 - z1, x, yy, (z0 + z1) / 2, X, seg); let len = 2.4; // z0 aft, z1 fore
  y.cyl('iron', IR2, 0.55, 0.75, 0.35, 0, 0.18, 0, null, 18); y.tor('brass', BR, 0.6, 0.07, 0, 0.36, 0, X); for (const k of [-1, 1]) { y.box('iron', IR, 0.12, 1, 0.5, k * 0.46, 0.8, 0); y.cyl('brass', BR, 0.16, 0.16, 0.16, k * 0.53, 1.25, 0, [0, 0, PI / 2]); }
  if (key === 'gatling') { for (let i = 0; i < 6; i++) tube('iron', IR2, 0.055, 0.055, 0.2, -1.7, Math.cos(i * PI / 3) * 0.16, Math.sin(i * PI / 3) * 0.16, 6); for (const z of [-0.5, -1.1, -1.62]) tube('brass', BR, 0.25, 0.25, z, z - 0.09); tube('brass', BR, 0.32, 0.3, 0.7, -0.15); p.cyl('brass', BR2, 0.34, 0.34, 0.24, 0, 0.42, 0.25, [0, 0, PI / 2], 18); p.bar('iron', IR, [0.3, 0, 0.5], [0.62, -0.1, 0.5], 0.05); len = 1.8; }
  else if (key === 'flak' || key === 'heavyflak') { const k = key === 'flak' ? 1 : 1.45; for (const x of key === 'flak' ? [0] : [-0.26, 0.26]) { tube('iron', IR, 0.19 * k, 0.13 * k, 0.4, -1.9 * k, x); tube('brass', BR, 0.2 * k, 0.24 * k, -1.8 * k, -2.05 * k, x); for (let i = 0; i < 4; i++) tube('brass', BR2, 0.22 * k, 0.22 * k, -0.3 - i * 0.3 * k, -0.38 - i * 0.3 * k, x); } p.box('iron', IR2, 0.55 * k, 0.5 * k, 1 * k, 0, 0, 0.5); y.box('iron', IR, 1.7 * k, 1.1 * k, 0.09, 0, 1.15, -0.5, [0.18, 0, 0]); len = 2.05 * k; }
  else if (key === 'scatter' || key === 'carronade') { const k = key === 'scatter' ? 1 : 1.5; tube('brass', BR2, 0.3 * k, 0.24 * k, 0.6 * k, -0.7 * k); tube('brass', BR, 0.24 * k, 0.42 * k, -0.7 * k, -1.35 * k); tube('iron', IR2, 0.36 * k, 0.36 * k, 0.1, -0.12 * k); tube('iron', IR2, 0.36 * k, 0.36 * k, -0.42 * k, -0.56 * k); p.sph('brass', BR, 0.3 * k, 0, 0, 0.62 * k); p.sph('brass', BR, 0.12 * k, 0, 0, 0.98 * k); len = 1.35 * k; }
  else if (key === 'rifle') { tube('iron', IR, 0.13, 0.085, 0.5, -3); tube('brass', BR, 0.13, 0.13, -2.95, -3.25); tube('brass', BR, 0.19, 0.17, 0.3, -0.8); tube('brass', BR2, 0.09, 0.09, 0.5, -0.4, 0, 0.32); tube('glow', [0.8, 2.4, 3.4], 0.07, 0.07, -0.4, -0.42, 0, 0.32); p.box('wood', DW, 0.18, 0.32, 1, 0, -0.12, 0.8); len = 3.2; }
  else if (key === 'burner') { tube('brass', BR, 0.17, 0.12, 0.2, -1.3); tube('iron', IR2, 0.12, 0.27, -1.3, -1.75); for (const k of [-1, 1]) p.cyl('brass', BR2, 0.26, 0.26, 1.1, k * 0.36, 0.1, 0.55, X); p.sph('glow', [6, 2, 0.3], 0.1, 0, -0.24, -1.65); p.tor('brass', BR, 0.36, 0.05, 0, 0.1, 0.1, [0, PI / 2, 0]); len = 1.75; }
  else if (key === 'harpoon') { tube('iron', IR, 0.16, 0.16, 0.4, -1.2); tube('iron', IR2, 0.06, 0.06, 0.2, -2.1); p.add('iron', new THREE.ConeGeometry(0.2, 0.7, 4), IR, { p: [0, 0, -2.35], r: [-PI / 2, 0, 0] }); p.cyl('wood', ROPE, 0.42, 0.42, 0.5, 0, 0.3, 0.6, [0, 0, PI / 2], 16); for (const k of [-1, 1]) p.cyl('brass', BR, 0.5, 0.5, 0.05, k * 0.27, 0.3, 0.6, [0, 0, PI / 2], 18); len = 2; }
  else if (key === 'mines') { tube('iron', IR, 0.46, 0.46, 0.6, -0.9, 0, 0, 18); tube('brass', BR, 0.52, 0.52, -0.85, -1); tube('brass', BR, 0.52, 0.52, 0.6, 0.48); p.sph('iron', IR2, 0.38, 0, 0, -0.75); for (let i = 0; i < 3; i++) p.sph('iron', IR2, 0.3, (i - 1) * 0.65, 0.62, 0.45); len = 1; }
  else if (key === 'cannon') { tube('iron', IR2, 0.36, 0.25, 0.7, -2.5); tube('brass', BR, 0.27, 0.36, -2.4, -2.85); for (const z of [0.4, -0.5, -1.4]) tube('brass', BR, 0.4 - (0.4 - z) * 0.04, 0.4 - (0.4 - z) * 0.04, z, z - 0.18); p.sph('iron', IR2, 0.34, 0, 0, 0.75); p.sph('brass', BR, 0.14, 0, 0, 1.12); len = 2.9; }
  else if (key === 'rockets') { for (let i = 0; i < 12; i++) { const x = (i % 4 - 1.5) * 0.36, yy = (Math.floor(i / 4) - 1) * 0.36; tube('brass', i % 2 ? BR : BR2, 0.155, 0.155, 0.7, -0.9, x, yy, 10); p.add('iron', new THREE.ConeGeometry(0.12, 0.35, 8), 0x8a2f1e, { p: [x, yy, -1], r: [-PI / 2, 0, 0] }); } p.box('iron', IR2, 1.6, 1.25, 0.12, 0, 0, 0.2); p.box('iron', IR2, 1.6, 1.25, 0.12, 0, 0, -0.55); len = 1.1; }
  const o = { y, p, len }; gunCache.set(key, o); return o;
}
export function gunModel(key) { const g = gunParts(key), yaw = new THREE.Group(), pitch = new THREE.Group(), rec = new THREE.Group(); yaw.add(g.y.mesh(), pitch); pitch.position.y = 1.25; pitch.add(rec); rec.add(g.p.mesh()); return { yaw, pitch, rec, len: g.len }; }

const crewCache = {};
export function crewModel(role, team) {
  const b = crewCache[role + team] ??= (() => { const o = new Build(), coat = role === 'pilot' ? 0x3a2a22 : 0x5b4a34, trim = TEAM_CLOTH[team]; for (const k of [-1, 1]) { o.cyl('plain', 0x2a2422, 0.11, 0.09, 0.8, k * 0.13, 0.4, 0); o.box('plain', 0x1c1614, 0.19, 0.16, 0.34, k * 0.13, 0.08, -0.05); o.bar('plain', coat, [k * 0.3, 1.35, 0], [k * 0.36, 1.02, -0.32], 0.085, 6); o.sph('plain', 0xc89878, 0.085, k * 0.35, 1, -0.36); } o.cyl('plain', coat, 0.27, 0.36, 0.85, 0, 1.08, 0, null, 10); o.cyl('plain', trim, 0.32, 0.33, 0.12, 0, 0.98, 0, null, 10); o.sph('plain', 0xc89878, 0.2, 0, 1.68, 0); o.tor('brass', BR, 0.075, 0.03, -0.085, 1.72, -0.18); o.tor('brass', BR, 0.075, 0.03, 0.085, 1.72, -0.18); if (role === 'pilot') { o.cyl('plain', 0x1d1a1c, 0.19, 0.2, 0.34, 0, 1.98, 0, null, 12); o.cyl('plain', 0x1d1a1c, 0.33, 0.33, 0.04, 0, 1.83, 0, null, 14); o.cyl('plain', trim, 0.205, 0.205, 0.07, 0, 1.88, 0, null, 12); } else { o.sph('plain', 0x4b3524, 0.225, 0, 1.76, 0.03, [1, 0.8, 1]); o.box('iron', IR, 0.3, 0.14, 0.14, 0.38, 1.05, -0.62); o.bar('plain', 0x6a4326, [0.36, 1.02, -0.3], [0.38, 1.05, -0.66], 0.03); } return o; })();
  return b.mesh();
}

export function shipModel(kind, team, loadout) {
  const P = shipParts(kind, team), g = new THREE.Group(), s = SHIPS[kind], dmg = { value: 0 }, tear = { value: 0 };
  const own = { wood: mat('wood', dmg), iron: mat('iron', dmg), brass: mat('brass') }, hull = P.b.mesh(own), bag = P.bb.mesh({ cloth: mat('cloth', tear) }); g.add(hull, bag);
  const guns = loadout.map((k, i) => { const m = gunModel(k), q = s.slots[i]; m.yaw.position.set(q.x, q.y, q.z); m.yaw.rotation.y = q.yaw; m.kick = 0; g.add(m.yaw); return m; });
  const props = s.engines.map(e => { const p = propGeo().mesh(), k = (0.62 + s.mass * 0.007) * 1.42; p.scale.set(k, k, k); p.position.set(e[0], e[1], e[2] + (2.6 + s.mass * 0.02) / 2 + 0.45); g.add(p); return p; });
  const pilot = crewModel('pilot', team), hand = crewModel('hand', team), gunner = crewModel('hand', team); pilot.position.set(...P.helm); hand.position.set(...P.boiler); gunner.visible = false; g.add(pilot, hand, gunner);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7, 16, 4), flagMat(team)); flag.position.set(0, s.bag.y + s.bag.r + 2.6, s.bag.z + 1.7); flag.rotation.y = -PI / 2; const pole = new Build().bar('brass', BR, [0, s.bag.y + s.bag.r * (s.bag.n === 2 ? 0 : 0.95), s.bag.z], [0, s.bag.y + s.bag.r + 3.6, s.bag.z], 0.06).mesh(); g.add(flag, pole);
  if (s.bag.n === 2) { const br = new Build(); for (const z of [-8, 0, 8]) br.bar('wood', DW, [-s.bag.x, s.bag.y, z], [s.bag.x, s.bag.y, z], 0.2); br.b.wood && g.add(br.mesh()); }
  g.traverse(o => { o.matrixAutoUpdate = true; }); return { g, hull, bag, guns, props, pilot, hand, gunner, flag, dmg, tear, own, parts: P, spec: s, dispose() { own.wood.dispose(); own.iron.dispose(); } };
}
const flags = {};
export function flagMat(team) { return flags[team] ??= (() => { const m = new THREE.MeshStandardMaterial({ color: TEAM_CLOTH[team], side: THREE.DoubleSide, roughness: 0.9 }); m.onBeforeCompile = s => { s.uniforms.time = shared.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', 'vec3 transformed=position; float fk=(position.x+1.7)/3.4; transformed.z+=sin(position.x*2.2-time*9.)*.28*fk; transformed.y+=sin(position.x*1.4-time*6.)*.08*fk;'); }; return m; })(); }

// ---- scenery ----
const PROPS = {
  pine: b => { b.cyl('plain', 0x4a3524, 0.14, 0.22, 1.6, 0, 0.7, 0, null, 6); for (let i = 0; i < 4; i++) b.add('plain', new THREE.ConeGeometry(1.55 - i * 0.33, 1.7, 7), [0.045 + i * 0.012, 0.115 + i * 0.022, 0.05], { p: [0, 1.7 + i * 0.95, 0], r: [0, i, 0] }); },
  snowpine: b => { b.cyl('plain', 0x4a3524, 0.14, 0.22, 1.6, 0, 0.7, 0, null, 6); for (let i = 0; i < 4; i++) { b.add('plain', new THREE.ConeGeometry(1.55 - i * 0.33, 1.7, 7), [0.05, 0.10, 0.085], { p: [0, 1.7 + i * 0.95, 0], r: [0, i, 0] }); b.add('plain', new THREE.ConeGeometry(1.2 - i * 0.26, 1.1, 7), [0.75, 0.8, 0.86], { p: [0, 2.06 + i * 0.95, 0], r: [0, i, 0] }); } },
  rock: b => { const g = new THREE.IcosahedronGeometry(1.3, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.35 * Math.sin(p.getX(i) * 3.1 + p.getZ(i) * 2.3) * Math.cos(p.getY(i) * 2.7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); } g.computeVertexNormals(); b.add('plain', g, [0.2, 0.18, 0.165], { p: [0, 0.4, 0] }); },
  dead: b => { b.bar('plain', 0x2b221d, [0, -0.5, 0], [0.2, 3, 0.1], 0.13); for (const [y, x, z] of [[1.6, 1, 0.4], [2.1, -0.9, 0.3], [2.6, 0.5, -0.9]]) b.bar('plain', 0x2b221d, [y * 0.06, y, 0.05], [x, y + 1, z], 0.05); },
  house: b => { b.box('plain', 0xb89a72, 3.6, 2.6, 4.6, 0, 1.2, 0); b.add('plain', new THREE.CylinderGeometry(0.01, 2.9, 2, 4), 0x7c3a28, { p: [0, 3.4, 0], r: [0, PI / 4, 0], s: [1.05, 1, 1.3] }); for (const x of [-1, 1]) { for (const z of [-1.2, 1.2]) b.box('glow', WARM, 0.05, 0.8, 0.6, x * 1.82, 1.5, z); for (const z of [-1, 1]) b.box('plain', 0x4b3222, 0.2, 2.7, 0.2, x * 1.8, 1.2, z * 2.3); } b.box('glow', WARM, 0.7, 0.8, 0.05, 0.7, 1.5, 2.32); b.box('plain', 0x6b4a35, 0.6, 2.2, 0.6, 1, 4, -1); },
  mill: b => { b.cyl('plain', 0xc2a77e, 1.7, 2.7, 9, 0, 4.2, 0, null, 10); b.add('plain', new THREE.ConeGeometry(2.3, 2.6, 10), 0x5b3a2c, { p: [0, 10, 0] }); for (const y of [3, 6]) b.box('glow', WARM, 0.7, 0.9, 0.1, 0, y, -2.4 + y * 0.09); b.cyl('brass', BR2, 0.25, 0.25, 1.6, 0, 8.4, -2.2, [PI / 2, 0, 0]); },
  stack: b => { b.cyl('plain', 0x4a3a35, 1.2, 1.9, 15, 0, 7, 0, null, 12); for (const y of [4, 9, 14]) b.tor('iron', IR2, 1.95 - y * 0.045, 0.12, 0, y, 0, [PI / 2, 0, 0]); b.cyl('glow', [6, 1.5, 0.25], 1, 1, 0.1, 0, 14.46, 0); b.box('plain', 0x57463e, 5, 3, 6, 3, 1.2, 0); for (const z of [-1.8, 0, 1.8]) b.box('glow', [5, 1.7, 0.4], 0.05, 1, 0.9, 5.52, 1.5, z); },
  crane: b => { for (const x of [-1, 1]) for (const z of [-1, 1]) b.bar('iron', IR2, [x, 0, z], [x * 0.5, 11, z * 0.5], 0.12); for (let y = 1; y < 10; y += 2) { const k = 1 - y * 0.045; b.bar('iron', IR2, [-k, y, k], [k, y + 2, k], 0.06); b.bar('iron', IR2, [-k, y, -k], [k, y + 2, -k], 0.06); } b.bar('iron', IR, [3, 11.5, 0], [-9, 13, 0], 0.22); b.bar('wood', ROPE, [-8, 12.9, 0], [-8, 6, 0], 0.05); b.box('wood', MW, 1.6, 1.2, 1.6, -8, 5.5, 0); b.box('iron', IR2, 1.6, 1.6, 1.6, 2.6, 11.2, 0); b.sph('glow', [6, 1.2, 0.4], 0.2, -9, 13.3, 0); },
  beacon: b => { b.cyl('plain', 0x8f8071, 0.8, 1.2, 5, 0, 2.2, 0, null, 8); b.cyl('brass', BR, 1, 1, 0.2, 0, 4.8, 0); b.cyl('glow', [7, 4, 1.4], 0.45, 0.45, 1, 0, 5.4, 0); b.add('brass', new THREE.ConeGeometry(0.9, 0.9, 8), BR2, { p: [0, 6.3, 0] }); },
};
const pc = {};
export const propParts = k => (pc[k] ??= (() => { const b = new Build(); PROPS[k](b); return b.geos(); })());
export function millSails() { const b = new Build(); for (let i = 0; i < 4; i++) { b.add('wood', new THREE.BoxGeometry(0.16, 7, 0.16), DW, { p: [-Math.sin(i * PI / 2) * 3.5, Math.cos(i * PI / 2) * 3.5, 0], r: [0, 0, i * PI / 2] }); const c = Math.cos(i * PI / 2), s = Math.sin(i * PI / 2); b.add('cloth', new THREE.PlaneGeometry(1.5, 5), 0xd8c49a, { p: [c * 0.8 - s * 4.2, s * 0.8 + c * 4.2, 0.1], r: [0, 0.2, i * PI / 2] }); } return b.mesh(); }
export function dockModel(team, drop) {
  const b = new Build(), T = TEAM_CLOTH[team], R = 20; b.add('wood', new THREE.CylinderGeometry(R, R, 0.8, 40), LW); b.tor('brass', BR, R, 0.35, 0, 0.2, 0, [PI / 2, 0, 0], 60); b.tor('glow', TEAM_GLOW[team], R - 1.6, 0.13, 0, 0.45, 0, [PI / 2, 0, 0], 60); b.tor('iron', IR2, R * 0.6, 0.4, 0, -1.4, 0, [PI / 2, 0, 0], 40);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, c = Math.cos(a), s = Math.sin(a); b.bar('iron', IR2, [c * R * 0.92, -0.3, s * R * 0.92], [c * R * 0.5, -drop, s * R * 0.5], 0.4, 8); b.bar('iron', IR2, [c * R * 0.3, -0.3, s * R * 0.3], [Math.cos(a + 0.78) * R * 0.75, -drop * 0.5, Math.sin(a + 0.78) * R * 0.75], 0.2); b.cyl('brass', BR, 0.16, 0.2, 3, c * (R - 0.6), 1.6, s * (R - 0.6)); b.sph('glow', TEAM_GLOW[team], 0.42, c * (R - 0.6), 3.3, s * (R - 0.6)); }
  b.cyl('iron', IR, 2, 3, 13, 0, 6.5, 0, null, 10); b.cyl('brass', BR, 3.4, 2.4, 1, 0, 13, 0, null, 16); b.cyl('glow', WARM, 1.9, 1.9, 1.6, 0, 14.2, 0, null, 12); b.add('brass', new THREE.ConeGeometry(2.8, 2.4, 12), BR2, { p: [0, 16.2, 0] }); b.bar('brass', BR, [0, 17, 0], [0, 23, 0], 0.14);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; b.add('cloth', new THREE.PlaneGeometry(2.6, 7), T, { p: [Math.cos(a) * 3.1, 8.4, Math.sin(a) * 3.1], r: [0, -a + PI / 2, 0] }); b.box('wood', MW, 3, 2.4, 3, Math.cos(a + 0.8) * 12, 1.6, Math.sin(a + 0.8) * 12, [0, a, 0]); }
  return b.mesh();
}
export function wellModel() { const core = new Build(), ring = new Build(), ring2 = new Build(); core.cyl('iron', IR2, 1.5, 0.5, 5, 0, -7, 0, null, 12); core.cyl('brass', BR, 2, 1.5, 0.7, 0, -4.4, 0, null, 16); core.cyl('brass', BR, 1.5, 2, 0.7, 0, 4.4, 0, null, 16); core.add('iron', new THREE.ConeGeometry(1.5, 4, 12), IR2, { p: [0, 6.7, 0] }); for (let i = 0; i < 4; i++) { const a = i * PI / 2; core.bar('brass', BR2, [Math.cos(a) * 1.7, -4.4, Math.sin(a) * 1.7], [Math.cos(a) * 1.7, 4.4, Math.sin(a) * 1.7], 0.14); } ring.tor('brass', BR, 7.5, 0.42, 0, 0, 0, null, 60); for (let i = 0; i < 12; i++) ring.box('iron', IR, 1.3, 0.8, 1.1, Math.cos(i * PI / 6) * 7.5, Math.sin(i * PI / 6) * 7.5, 0, [0, 0, i * PI / 6]); ring2.tor('brass', BR2, 5.6, 0.3, 0, 0, 0, null, 50); return { core: core.mesh(), ring: ring.mesh(), ring2: ring2.mesh() }; }
export function crateModel() { const b = new Build(); b.box('wood', LW, 3.4, 3.4, 3.4, 0, 0, 0); for (const y of [-1, 1]) for (const k of [-1, 1]) { b.box('iron', IR2, 3.6, 0.35, 0.35, 0, y * 1.6, k * 1.6); b.box('iron', IR2, 0.35, 0.35, 3.6, k * 1.6, y * 1.6, 0); b.box('iron', IR2, 0.35, 3.5, 0.35, k * 1.6, 0, y * 1.6); } b.box('glow', [5, 3.2, 0.8], 1, 1, 3.5, 0, 0, 0); b.box('glow', [5, 3.2, 0.8], 3.5, 1, 1, 0, 0, 0); const c = new Build(); c.add('cloth', new THREE.SphereGeometry(5, 20, 8, 0, TAU, 0, 1.35), 0xd8c49a, { p: [0, 7, 0] }); for (let i = 0; i < 8; i++) c.bar('wood', ROPE, [0, 1.7, 0], [Math.cos(i * PI / 4) * 4.85, 8, Math.sin(i * PI / 4) * 4.85], 0.04); return { box: b.mesh(), chute: c.mesh() }; }
export const mineGeo = () => { const b = new Build(); b.sph('iron', IR2, 1, 0, 0, 0); b.tor('brass', BR, 1.02, 0.12, 0, 0, 0, [PI / 2, 0, 0]); for (const p of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { b.cyl('iron', IR, 0.14, 0.14, 0.5, p[0] * 1.1, p[1] * 1.1, p[2] * 1.1, [p[2] * PI / 2, 0, p[0] * PI / 2]); b.sph('glow', [7, 0.8, 0.3], 0.14, p[0] * 1.38, p[1] * 1.38, p[2] * 1.38); } return b; };
