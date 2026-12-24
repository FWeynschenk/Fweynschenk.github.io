// Procedural models. Everything of one kind is a single mesh with painted vertices.
import * as THREE from 'three';
import { fbm, tileNoise } from './gfx.js';
import { clamp, rng } from './util.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
function rbox(w, h, d, r) { // box with rounded edges
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, hs = [w / 2, h / 2, d / 2]; r = Math.min(r, ...hs.map(v => v * 0.98));
  for (let i = 0; i < p.count; i++) { const c = [p.getX(i), p.getY(i), p.getZ(i)], q = c.map(v => (Math.abs(v) > 0.4 ? Math.sign(v) : 0)), l = Math.hypot(...q); const o = c.map((v, k) => Math.sign(v) * (hs[k] - r) + (r * q[k]) / l); p.setXYZ(i, ...o); n.setXYZ(i, q[0] / l, q[1] / l, q[2] / l); } return g;
}
export class Kit {
  constructor() { this.p = []; this.off = [0, 0, 0]; }
  add(g, x, y, z, c, o = {}) { EU.set(o.rx || 0, o.ry || 0, o.rz || 0); Q.setFromEuler(EU); M4.compose(P3.set(x + this.off[0], y + this.off[1], z + this.off[2]), Q, S3); g.applyMatrix4(M4); this.p.push([g, col.set(c).clone(), o.e || 0, o.m || 0, o.r ?? 0.65, o.t || 0]); return this; }
  box(w, h, d, x, y, z, c, o = {}) { return this.add(o.b === 0 ? new THREE.BoxGeometry(w, h, d) : rbox(w, h, d, o.b || 0.03), x, y, z, c, o); }
  cyl(a, b, h, x, y, z, c, o = {}) { return this.add(new THREE.CylinderGeometry(a, b, h, o.s || 16, 1, !!o.open), x, y, z, c, o); }
  sph(r, x, y, z, c, o = {}) { const g = new THREE.SphereGeometry(r, o.s || 18, o.v || 12, 0, Math.PI * 2, 0, o.cut || Math.PI); if (o.sx || o.sy || o.sz) g.scale(o.sx || 1, o.sy || 1, o.sz || 1); return this.add(g, x, y, z, c, o); }
  tor(r, t, x, y, z, c, o = {}) { const g = new THREE.TorusGeometry(r, t, o.v || 8, o.s || 24, o.arc || Math.PI * 2); if (o.flat !== false) g.rotateX(Math.PI / 2); return this.add(g, x, y, z, c, o); }
  geo() {
    let nv = 0, ni = 0; for (const [g] of this.p) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), A = new Float32Array(nv * 4), I = new Uint32Array(ni); let v = 0, k = 0;
    for (const [g, c, e, m, r, t] of this.p) { const n = g.attributes.position.count; P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); for (let i = 0; i < n; i++) { C.set([c.r, c.g, c.b], (v + i) * 3); A.set([e, m, r, t], (v + i) * 4); } if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + v; else for (let i = 0; i < n; i++) I[k++] = v + i; v += n; g.dispose(); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setAttribute('aMat', new THREE.BufferAttribute(A, 4)); o.setIndex(new THREE.BufferAttribute(I, 1)); o.computeBoundingSphere(); return o;
  }
}
const kit = f => { const k = new Kit(); f(k); return k.geo(); };

// ---- runners: parts pivot at hip, neck and shoulders ----
const DK = 0x15171c, GR = 0x3a3f49, LG = 0x8b929e, SK = 0x24272e;
export function runner(run) {
  const big = run === 'rook' || run === 'mako', slim = run === 'iris' || run === 'vex', w = big ? 0.4 : slim ? 0.28 : 0.33, T = { t: 1, r: 0.45, m: 0.1 }, V = { t: 1, e: 5 };
  const body = kit(k => {
    k.box(w, 0.3, 0.22, 0, 0.17, 0, 0xffffff, { ...T, b: 0.07 }).box(w * 0.8, 0.1, 0.2, 0, 0.0, 0, DK, { b: 0.03 }).box(w * 0.5, 0.17, 0.03, 0, 0.18, 0.105, SK, { b: 0.01, m: 0.4, r: 0.4 }).box(0.05, 0.02, 0.012, 0.03, 0.22, 0.124, 0xffffff, V).box(w * 0.86, 0.05, 0.235, 0, 0.075, 0, SK, { m: 0.3, r: 0.4, b: 0.015 });
    if (run === 'vex') { for (const s of [-1, 1]) k.cyl(0.05, 0.065, 0.24, s * 0.08, 0.18, -0.15, LG, { m: 0.9, r: 0.3 }).cyl(0.045, 0.02, 0.05, s * 0.08, 0.035, -0.15, 0xffffff, V); }
    if (run === 'mako') k.box(0.3, 0.3, 0.12, 0, 0.18, -0.16, GR, { m: 0.6, r: 0.4 }).box(0.2, 0.04, 0.02, 0, 0.26, -0.225, 0xffffff, V).box(0.2, 0.04, 0.02, 0, 0.16, -0.225, 0xffffff, V);
    if (run === 'hex') { k.box(0.24, 0.26, 0.1, 0, 0.17, -0.15, SK, { m: 0.5, r: 0.35 }).cyl(0.008, 0.008, 0.34, 0.09, 0.42, -0.16, LG, { m: 1, r: 0.3, s: 6 }).sph(0.02, 0.09, 0.6, -0.16, 0xffffff, { ...V, s: 8, v: 6 }); for (let i = 0; i < 4; i++) k.box(0.16, 0.015, 0.02, 0, 0.09 + i * 0.05, -0.2, 0xffffff, V); }
    if (run === 'rook') for (const s of [-1, 1]) k.box(0.16, 0.14, 0.26, s * 0.24, 0.28, 0, 0xffffff, { ...T, b: 0.05 }).box(0.06, 0.02, 0.18, s * 0.24, 0.355, 0, 0xffffff, V);
    if (run === 'kite') k.cyl(0.085, 0.085, 0.44, 0.06, 0.24, -0.17, GR, { m: 0.7, r: 0.35, rz: 0.6 }).cyl(0.092, 0.092, 0.05, -0.05, 0.4, -0.17, 0xffffff, { ...V, rz: 0.6 });
    if (run === 'iris') k.box(0.3, 0.42, 0.035, 0, 0.08, -0.14, 0xffffff, { t: 0.55, r: 0.8, rx: 0.16, b: 0.015 }).tor(0.11, 0.025, 0, 0.32, 0, SK, {});
  });
  const head = kit(k => {
    if (run === 'vex') { k.sph(0.17, 0, 0.13, 0, 0xffffff, { ...T, sz: 1.1 }).box(0.26, 0.075, 0.12, 0, 0.13, 0.115, DK, { b: 0.03, r: 0.1, m: 0.5 }).box(0.24, 0.035, 0.02, 0, 0.135, 0.178, 0xffffff, V); for (const s of [-1, 1]) k.box(0.025, 0.11, 0.24, s * 0.13, 0.24, -0.09, SK, { rx: -0.5, m: 0.4, r: 0.4, b: 0.01 }); }
    if (run === 'mako') k.box(0.3, 0.26, 0.28, 0, 0.13, 0, 0xffffff, { ...T, b: 0.06 }).box(0.31, 0.06, 0.2, 0, 0.13, 0.05, DK, { b: 0.015, r: 0.15 }).box(0.24, 0.03, 0.012, 0, 0.13, 0.152, 0xffffff, V).box(0.1, 0.05, 0.3, 0, 0.27, 0, GR, { m: 0.6, r: 0.4, b: 0.02 });
    if (run === 'hex') k.sph(0.18, 0, 0.12, -0.02, 0xffffff, { ...T, r: 0.9 }).sph(0.135, 0, 0.115, 0.055, DK, { r: 0.2 }).box(0.035, 0.035, 0.02, -0.055, 0.14, 0.182, 0xffffff, V).box(0.035, 0.035, 0.02, 0.055, 0.14, 0.182, 0xffffff, V).box(0.1, 0.018, 0.02, 0, 0.085, 0.182, 0xffffff, V);
    if (run === 'rook') k.cyl(0.14, 0.16, 0.24, 0, 0.12, 0, GR, { m: 0.7, r: 0.35 }).cyl(0.165, 0.165, 0.05, 0, 0.14, 0, DK, { r: 0.1 }).box(0.19, 0.03, 0.03, 0, 0.14, 0.155, 0xffffff, V).cyl(0.1, 0.14, 0.05, 0, 0.26, 0, 0xffffff, T);
    if (run === 'kite') { k.sph(0.16, 0, 0.12, 0, 0xffffff, { ...T }).box(0.3, 0.03, 0.18, 0, 0.18, 0.13, 0xffffff, { ...T, b: 0.012 }); for (const s of [-1, 1]) k.cyl(0.05, 0.055, 0.06, s * 0.065, 0.12, 0.15, GR, { rx: Math.PI / 2, m: 0.8, r: 0.3 }).cyl(0.036, 0.036, 0.015, s * 0.065, 0.12, 0.184, 0xffffff, { ...V, rx: Math.PI / 2 }); }
    if (run === 'iris') k.sph(0.155, 0, 0.14, 0, DK, { r: 0.12, m: 0.3, sy: 1.15 }).tor(0.075, 0.018, 0, 0.15, 0.135, 0xffffff, { ...V, flat: false }).sph(0.022, 0, 0.15, 0.15, 0xffffff, { ...V, s: 8, v: 6 }).box(0.05, 0.05, 0.3, 0, 0.3, -0.03, 0xffffff, { ...T, b: 0.02 });
  });
  const arm = kit(k => { const f = run === 'rook' ? 0.17 : 0.1; k.box(big ? 0.11 : 0.085, 0.16, big ? 0.12 : 0.095, 0, -0.06, 0, 0xffffff, { ...T, b: 0.035 }).box(0.07, 0.14, 0.08, 0, -0.18, 0.02, SK, { b: 0.025 }).box(f, f * 1.05, f * 1.1, 0, -0.27, 0.03, GR, { m: 0.6, r: 0.4, b: 0.03 }); if (run === 'rook') k.box(0.1, 0.03, 0.12, 0, -0.27, 0.12, 0xffffff, { ...V, b: 0.01 }); });
  const leg = kit(k => { k.box(0.1, 0.16, 0.11, 0, -0.06, 0, SK, { b: 0.03 }).box(0.085, 0.13, 0.095, 0, -0.17, 0, DK, { b: 0.025 }).box(0.115, 0.08, 0.18, 0, -0.245, 0.03, GR, { b: 0.03, m: 0.3, r: 0.5 }).box(0.118, 0.018, 0.15, 0, -0.27, 0.03, 0xffffff, V); });
  return { body, head, arm, leg, shoulder: w / 2 + 0.05 };
}

export const bombGeo = kind => kit(k => {
  if (kind === 1) { k.sph(0.25, 0, 0.3, 0, 0x2b2a26, { m: 0.8, r: 0.25 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.box(0.05, 0.4, 0.05, Math.cos(a) * 0.23, 0.3, Math.sin(a) * 0.23, 0xffffff, { t: 1, e: 2.2, b: 0.01, ry: -a }); } k.cyl(0.1, 0.12, 0.08, 0, 0.57, 0, LG, { m: 1, r: 0.3 }); }
  else if (kind === 2) { k.sph(0.17, 0, 0.32, 0, 0x07050c, { r: 0.05, m: 0.3 }); k.tor(0.27, 0.025, 0, 0.32, 0, 0xffffff, { t: 1, e: 3, rx: 0.4 }).tor(0.31, 0.018, 0, 0.32, 0, LG, { m: 1, r: 0.2, rx: -0.5, rz: 0.4 }).cyl(0.13, 0.17, 0.08, 0, 0.05, 0, GR, { m: 0.8, r: 0.4 }); }
  else if (kind === 3) { k.box(0.3, 0.42, 0.3, 0, 0.26, 0, 0xbfeaff, { r: 0.1, b: 0.1, ry: 0.4 }).box(0.34, 0.06, 0.34, 0, 0.08, 0, GR, { m: 0.8, r: 0.3, ry: 0.4 }).box(0.34, 0.06, 0.34, 0, 0.45, 0, GR, { m: 0.8, r: 0.3, ry: 0.4 }).box(0.1, 0.3, 0.31, 0, 0.26, 0, 0xffffff, { t: 1, e: 2.5, ry: 0.4, b: 0.01 }); }
  else k.sph(0.29, 0, 0.31, 0, 0x101216, { m: 0.75, r: 0.22, s: 26, v: 18 }).tor(0.292, 0.022, 0, 0.31, 0, 0xffffff, { t: 1, e: 3, s: 32 }).cyl(0.1, 0.12, 0.08, 0, 0.59, 0, LG, { m: 1, r: 0.3 }).box(0.13, 0.07, 0.02, 0, 0.42, 0.268, 0xffffff, { t: 1, e: 3.5, rx: -0.42, b: 0.005 }).cyl(0.02, 0.02, 0.1, 0.03, 0.67, 0, 0x6a4a2a, { rz: -0.4, s: 8 });
});

export const barrelGeo = () => kit(k => k.cyl(0.29, 0.29, 0.66, 0, 0.37, 0, 0xb23a1c, { m: 0.35, r: 0.45, s: 20 }).cyl(0.31, 0.31, 0.05, 0, 0.08, 0, GR, { m: 0.8, r: 0.35, s: 20 }).cyl(0.31, 0.31, 0.05, 0, 0.66, 0, GR, { m: 0.8, r: 0.35, s: 20 }).cyl(0.297, 0.297, 0.1, 0, 0.37, 0, 0xffa31a, { e: 2.6, s: 20 }).cyl(0.07, 0.09, 0.09, 0, 0.74, 0, LG, { m: 1, r: 0.3 }).cyl(0.2, 0.2, 0.012, 0, 0.705, 0, 0xff7a1a, { e: 1.6 }));
export const barrierGeo = () => kit(k => { k.box(0.9, 0.9, 0.9, 0, 0.47, 0, 0xffffff, { t: 1, e: 0.55, r: 0.1, b: 0.04 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.05, 0.96, 0.05, a * 0.45, 0.48, b * 0.45, 0xffffff, { t: 1, e: 5, b: 0.01 }); });
export const coreGeo = () => kit(k => { k.cyl(0.44, 0.47, 0.2, 0, 0.1, 0, GR, { m: 0.8, r: 0.35, s: 8 }).cyl(0.22, 0.22, 0.75, 0, 0.55, 0, 0xffffff, { t: 1, e: 3.2 }).cyl(0.4, 0.44, 0.12, 0, 0.98, 0, GR, { m: 0.8, r: 0.35, s: 8 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.785; k.box(0.1, 0.84, 0.1, Math.cos(a) * 0.37, 0.55, Math.sin(a) * 0.37, DK, { m: 0.6, r: 0.4, ry: -a }); } });
export const nodeGeo = () => kit(k => { k.box(0.74, 0.94, 0.56, 0, 0.48, 0, 0x1b1d22, { m: 0.6, r: 0.35, b: 0.05 }).box(0.8, 0.06, 0.62, 0, 0.05, 0, LG, { m: 0.9, r: 0.4 }); for (let i = 0; i < 5; i++) k.box(0.52, 0.045, 0.02, 0, 0.22 + i * 0.14, 0.285, 0xff2d6a, { e: 3.4, b: 0.005 }); k.box(0.16, 0.08, 0.16, 0, 0.98, 0, 0xff2d6a, { e: 4 }); });
export const slabGeo = () => kit(k => k.box(0.98, 1.1, 0.98, 0, 0.55, 0, 0x22242a, { m: 0.7, r: 0.35, b: 0.05 }).box(0.7, 0.03, 0.7, 0, 1.1, 0, 0xff3b1a, { e: 1.4, b: 0.01 }).box(0.62, 0.04, 0.62, 0, 1.11, 0, 0x1a1b20, { m: 0.6, r: 0.4, b: 0.01 }));
export const exitGeo = () => kit(k => { k.cyl(0.46, 0.48, 0.05, 0, 0.025, 0, GR, { m: 0.8, r: 0.35, s: 6 }).cyl(0.36, 0.36, 0.06, 0, 0.032, 0, 0xffffff, { t: 1, e: 3, s: 6 }).cyl(0.3, 0.3, 0.07, 0, 0.034, 0, DK, { r: 0.3, s: 6 }); });

// item pickups: a small device with a distinct outline each
export const itemGeo = n => kit(k => {
  const W = 0xffffff, T = { t: 1, e: 2.4 }, C = { t: 1, r: 0.35, m: 0.2 }, D = { m: 0.7, r: 0.35 };
  if (n === 1) k.sph(0.17, 0, 0, 0, DK, D).tor(0.172, 0.022, 0, 0, 0, W, T).box(0.16, 0.05, 0.05, 0.0, 0.24, 0, W, T).box(0.05, 0.16, 0.05, 0, 0.24, 0, W, T);
  if (n === 2) k.cyl(0, 0.16, 0.24, 0, 0.12, 0, W, T).cyl(0.09, 0.05, 0.16, 0, -0.08, 0, DK, D);
  if (n === 3) for (const x of [-0.12, 0.02, 0.16]) k.box(0.05, 0.2, 0.06, x, 0.08, 0, W, { ...T, rz: 0.7 }).box(0.05, 0.2, 0.06, x, -0.06, 0, W, { ...T, rz: -0.7 });
  if (n === 4) k.box(0.13, 0.24, 0.13, -0.05, 0.08, 0, W, C).box(0.3, 0.12, 0.14, 0.03, -0.08, 0, W, C).box(0.32, 0.035, 0.15, 0.03, -0.15, 0, W, T);
  if (n === 5) k.cyl(0.02, 0.05, 0.44, 0, 0, 0, W, { ...T, rz: 1.0 }).box(0.05, 0.24, 0.2, 0.02, 0, 0, GR, D);
  if (n === 6) k.cyl(0.2, 0.05, 0.3, 0, 0, 0, W, { ...C, s: 6 }).cyl(0.13, 0.02, 0.31, 0, 0.01, 0, W, { ...T, s: 6 });
  if (n === 7) { k.sph(0.1, 0, 0, 0, W, T); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; k.box(0.035, 0.12, 0.035, Math.sin(a) * 0.18, Math.cos(a) * 0.18, 0, W, { ...T, rz: -a }); } }
  if (n === 8) k.sph(0.1, 0, 0, 0, 0x07050c, { r: 0.05 }).tor(0.19, 0.022, 0, 0, 0, W, { ...T, rx: 0.5 }).tor(0.15, 0.016, 0, 0, 0, W, { ...T, rx: -0.9 });
  if (n === 9) for (let i = 0; i < 3; i++) k.box(0.4, 0.045, 0.045, 0, 0, 0, W, { ...T, rz: (i * Math.PI) / 3 });
  if (n === 10) { k.box(0.24, 0.22, 0.2, 0, 0.02, 0, W, C); for (const s of [-1, 1]) k.box(0.06, 0.06, 0.02, s * 0.06, 0.04, 0.11, DK, {}); for (let i = 0; i < 4; i++) k.box(0.03, 0.1, 0.03, -0.09 + i * 0.06, -0.13, 0, W, T); }
  if (n === 11) k.box(0.28, 0.05, 0.28, 0, 0, 0, W, { t: 1, m: 0.9, r: 0.25, rx: 1.2 }).box(0.16, 0.06, 0.16, 0, 0, 0, W, { ...T, rx: 1.2 });
  if (n === 12) k.add(new THREE.OctahedronGeometry(0.19).scale(0.7, 1.3, 0.7), 0, 0.04, 0, W, T);
});

// ---- machines ----
export const foeGeo = (type, kind = 0) => kit(k => {
  const E = c => ({ e: 5, c }), eye = 0xff3322, leg = (x, z, h = 0.2) => k.box(0.07, h, 0.07, x, h / 2, z, GR, { m: 0.8, r: 0.35 }).box(0.11, 0.04, 0.13, x, 0.03, z, DK, {});
  if (type === 'crawler') { for (const x of [-1, 1]) for (const z of [-1, 1]) leg(x * 0.22, z * 0.2); k.sph(0.3, 0, 0.24, 0, 0xe6ddc6, { m: 0.6, r: 0.4, cut: Math.PI / 2 }).cyl(0.31, 0.27, 0.08, 0, 0.22, 0, DK, { m: 0.5 }).box(0.3, 0.07, 0.05, 0, 0.3, 0.26, eye, E()).cyl(0.05, 0.08, 0.08, 0, 0.56, 0, 0xd8a02a, { m: 0.3 }); }
  if (type === 'hound') { for (const x of [-1, 1]) for (const z of [-1, 1]) leg(x * 0.15, z * 0.24, 0.28); k.box(0.28, 0.24, 0.58, 0, 0.4, -0.02, 0xa83222, { m: 0.6, r: 0.35, b: 0.06 }).box(0.24, 0.2, 0.26, 0, 0.52, 0.32, 0xe0d8c4, { m: 0.4, r: 0.4, b: 0.05 }).box(0.2, 0.035, 0.03, 0, 0.56, 0.45, 0xffb020, E()); for (const s of [-1, 1]) k.box(0.05, 0.16, 0.08, s * 0.09, 0.68, 0.26, 0xe0d8c4, { rx: -0.4 }); k.box(0.04, 0.04, 0.26, 0, 0.56, -0.38, LG, { m: 1, rx: 0.6 }); }
  if (type === 'wisp') { k.add(new THREE.OctahedronGeometry(0.22), 0, 0.62, 0, 0x8fe9ff, { e: 1.6, r: 0.1 }).tor(0.33, 0.025, 0, 0.62, 0, LG, { m: 1, r: 0.2, rx: 0.3 }).tor(0.28, 0.018, 0, 0.62, 0, 0x8fe9ff, { e: 3, rx: -0.6, rz: 0.4 }); }
  if (type === 'sapper') { for (const s of [-1, 1]) leg(s * 0.13, 0, 0.24); k.sph(0.25, 0, 0.46, 0, 0xc8871d, { m: 0.4, r: 0.4 }).cyl(0.11, 0.11, 0.42, -0.0, 0.52, -0.24, GR, { m: 0.8, r: 0.3 }).box(0.24, 0.08, 0.06, 0, 0.5, 0.22, 0xffffff, E()).box(0.52, 0.08, 0.1, 0, 0.4, 0.04, DK, {}); }
  if (type === 'turret') k.cyl(0.36, 0.42, 0.16, 0, 0.08, 0, GR, { m: 0.8, r: 0.35, s: 8 }).cyl(0.18, 0.24, 0.3, 0, 0.3, 0, DK, { m: 0.6 }).box(0.38, 0.26, 0.4, 0, 0.56, 0, 0xd0402c, { m: 0.4, r: 0.4, b: 0.06 }).cyl(0.06, 0.07, 0.36, 0, 0.56, 0.34, LG, { rx: Math.PI / 2, m: 1, r: 0.25 }).cyl(0.045, 0.045, 0.02, 0, 0.56, 0.525, eye, { ...E(), rx: Math.PI / 2 });
  if (type === 'guard') { for (const s of [-1, 1]) leg(s * 0.18, 0, 0.26); k.box(0.56, 0.44, 0.36, 0, 0.5, 0, 0xb04a2a, { m: 0.7, r: 0.35, b: 0.08 }).box(0.24, 0.16, 0.22, 0, 0.8, 0.02, 0x1b1e24, { m: 0.5, b: 0.05 }).box(0.18, 0.04, 0.03, 0, 0.82, 0.13, 0x6fd0ff, E()).box(0.7, 0.62, 0.07, 0, 0.48, 0.28, 0x93a1b5, { m: 0.9, r: 0.25, b: 0.03 }).box(0.5, 0.05, 0.02, 0, 0.62, 0.32, 0x6fd0ff, { e: 2 }); }
  if (type === 'splitter') { for (const s of [-1, 1]) k.sph(0.22, s * 0.15, 0.32, 0, 0x74c060, { m: 0.4, r: 0.35 }).box(0.1, 0.06, 0.05, s * 0.15, 0.36, 0.2, 0xd8ff4a, E()); k.box(0.06, 0.44, 0.34, 0, 0.32, 0, DK, { m: 0.6 }); for (const x of [-1, 1]) leg(x * 0.18, 0, 0.12); }
  if (type === 'mite') k.sph(0.17, 0, 0.18, 0, 0x74c060, { m: 0.4, r: 0.35 }).box(0.1, 0.05, 0.05, 0, 0.21, 0.14, 0xd8ff4a, E()).box(0.34, 0.03, 0.05, 0, 0.07, 0.05, DK, {}).box(0.34, 0.03, 0.05, 0, 0.07, -0.08, DK, {});
  if (type === 'boss') { // five variants on one walking chassis
    const c = [0xb5421e, 0xc9a227, 0x7fb4cc, 0x8c2a12, 0x1a1c22][kind], g = [0xffb347, 0xffe14a, 0x9ff2ff, 0xff6a1a, 0xff2d6a][kind], M = { m: 0.65, r: 0.38 };
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.34, 0.8, 0.34, x * 0.95, 0.42, z * 0.85, GR, { ...M, b: 0.08 }).box(0.56, 0.18, 0.62, x * 1.0, 0.09, z * 0.92, DK, { b: 0.05 }).box(0.36, 0.05, 0.36, x * 0.95, 0.7, z * 0.85, g, { e: 2.4 });
    k.box(1.9, 0.62, 1.7, 0, 0.98, 0, c, { ...M, b: 0.16 }).box(1.4, 0.2, 1.75, 0, 1.0, 0, DK, { ...M, b: 0.05 }).box(1.5, 0.08, 0.06, 0, 0.86, 0.87, g, { e: 4 });
    if (kind === 0) { k.cyl(0.62, 0.74, 0.5, 0, 1.5, 0, 0x5b2a18, M).cyl(0.7, 0.7, 0.08, 0, 1.76, 0, g, { e: 2 }); for (let i = 0; i < 6; i++) k.sph(0.16, Math.cos(i * 1.047) * 0.42, 1.88, Math.sin(i * 1.047) * 0.42, 0x17181c, { m: 0.7, r: 0.25 }); }
    if (kind === 1) k.box(1.1, 0.75, 1.9, 0, 1.6, 0, c, { ...M, b: 0.14 }).box(0.9, 0.34, 0.06, 0, 1.72, 0.95, 0x0c0d10, { r: 0.1 }).box(0.24, 0.12, 0.05, -0.32, 1.38, 0.96, g, { e: 7 }).box(0.24, 0.12, 0.05, 0.32, 1.38, 0.96, g, { e: 7 }).box(1.12, 0.07, 1.4, 0, 1.52, 0, 0x202227, {});
    if (kind === 2) { for (const x of [-0.45, 0.45]) k.cyl(0.36, 0.36, 1.1, x, 1.7, -0.1, 0xb9d4de, { m: 0.8, r: 0.2 }).cyl(0.37, 0.37, 0.12, x, 1.7, -0.1, g, { e: 2.4 }).sph(0.36, x, 2.25, -0.1, 0xb9d4de, { m: 0.8, r: 0.2 }); k.box(0.7, 0.2, 0.08, 0, 1.5, 0.75, g, { e: 5 }); }
    if (kind === 3) k.cyl(0.85, 0.55, 0.8, 0, 1.65, 0, 0x2a2320, { m: 0.8, r: 0.5 }).cyl(0.76, 0.76, 0.05, 0, 2.02, 0, 0xffa030, { e: 5 }).tor(0.84, 0.07, 0, 2.05, 0, 0x50443c, M).box(0.6, 0.14, 0.08, 0, 1.5, 0.72, g, { e: 6 });
    if (kind === 4) { k.add(new THREE.OctahedronGeometry(0.62), 0, 1.95, 0, 0x0b0c10, { m: 0.9, r: 0.12 }).tor(0.9, 0.05, 0, 1.95, 0, g, { e: 4, rx: 0.3 }).tor(1.05, 0.04, 0, 1.95, 0, LG, { m: 1, r: 0.2, rx: -0.4, rz: 0.3 }).sph(0.2, 0, 1.95, 0.42, g, { e: 7 }); for (let i = 0; i < 8; i++) k.box(0.05, 0.4, 0.05, Math.cos(i * 0.785) * 0.7, 1.45, Math.sin(i * 0.785) * 0.6, g, { e: 3 }); }
  }
});
export const trainGeo = () => kit(k => { for (let c = 0; c < 3; c++) { const x = -2 - c * 4; k.box(3.86, 0.92, 0.94, x, 0.68, 0, 0xb8bcc2, { m: 0.85, r: 0.3, b: 0.09 }).box(3.88, 0.14, 0.96, x, 0.36, 0, 0xe2b21c, { r: 0.4 }).box(3.7, 0.2, 0.7, x, 0.14, 0, DK, {}).box(3.2, 0.06, 0.5, x, 1.16, 0, GR, { m: 0.6 }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(0.44, 0.3, 0.02, x - 1.45 + i * 0.58, 0.82, s * 0.472, 0xeaf6ff, { e: 2.6, b: 0.005 }); } k.box(0.05, 0.34, 0.7, -0.05, 0.86, 0, 0x0c0d10, { r: 0.08 }).box(0.05, 0.12, 0.18, -0.045, 0.42, -0.3, 0xfff2cc, { e: 12 }).box(0.05, 0.12, 0.18, -0.045, 0.42, 0.3, 0xfff2cc, { e: 12 }); });

// ---- blocks per theme: [walls], [crates], border ----
export function blocks(theme) {
  const M = (m, r, b = 0.03) => ({ m, r, b }), wall = [], crate = []; let edge;
  const W = f => wall.push(kit(f)), C = f => crate.push(kit(f)), crateBase = (k, c, trim, o = {}) => { const s = 0.82; k.box(s, s * 0.92, s, 0, 0.4, 0, c, { r: 0.7, b: 0.03, ...o }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.09, 0.8, 0.09, x * 0.38, 0.4, z * 0.38, trim, { r: 0.5, m: 0.4, b: 0.015 }); };
  if (theme === 'market') {
    W(k => { k.box(0.94, 0.98, 0.94, 0, 0.49, 0, 0xa33a22, M(0.2, 0.45, 0.05)).box(0.7, 0.6, 0.03, 0, 0.58, 0.47, 0xffe2b0, { e: 0.7 }); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) k.cyl(0.05, 0.05, 0.13, -0.24 + j * 0.16, 0.38 + i * 0.19, 0.49, [0x2f9e6a, 0xd9912b, 0x2c62b8, 0xd64a3a][(i + j) % 4], { r: 0.3, s: 10 }); k.box(0.78, 0.04, 0.78, 0, 1.0, 0, 0x6e2718, { r: 0.6 }); });
    W(k => { k.box(0.92, 0.72, 0.92, 0, 0.36, 0, 0x6d7278, M(0.7, 0.45, 0.04)).cyl(0.34, 0.34, 0.05, 0, 0.74, 0, 0x1a1c20, { r: 0.8, s: 20 }).tor(0.33, 0.03, 0, 0.77, 0, 0x888d94, { m: 0.9, r: 0.3 }).box(0.6, 0.02, 0.06, 0, 0.78, 0, 0x9aa0a8, { m: 0.9 }).box(0.06, 0.02, 0.6, 0, 0.78, 0, 0x9aa0a8, { m: 0.9 }); for (let i = 0; i < 5; i++) k.box(0.7, 0.03, 0.02, 0, 0.16 + i * 0.11, 0.465, 0x24272b, {}); });
    C(k => { crateBase(k, 0x9a6a3c, 0x5b3b1f); for (let i = 0; i < 3; i++) k.box(0.84, 0.05, 0.84, 0, 0.2 + i * 0.22, 0, 0x74502b, { r: 0.8, b: 0.01 }); }); C(k => { k.box(0.8, 0.34, 0.72, 0, 0.18, 0, 0x2a7f86, { r: 0.5 }).box(0.76, 0.32, 0.7, 0.02, 0.52, 0.01, 0xc8a23a, { r: 0.5, ry: 0.12 }).box(0.3, 0.1, 0.02, 0, 0.2, 0.37, 0x0d1012, {}).box(0.3, 0.1, 0.02, 0, 0.54, 0.365, 0x0d1012, {}); });
    edge = kit(k => k.box(1, 0.42, 0.8, 0, 0.21, 0, 0x33363b, M(0.1, 0.8, 0.04)).box(1, 0.05, 0.84, 0, 0.43, 0, 0x50555c, M(0.5, 0.5, 0.01)).box(1, 0.03, 0.02, 0, 0.32, 0.41, 0xff7a2a, { e: 1.6, b: 0.004 }));
  }
  if (theme === 'roofs') {
    W(k => { k.box(0.94, 0.8, 0.94, 0, 0.4, 0, 0x9aa0aa, M(0.6, 0.4, 0.05)).cyl(0.36, 0.36, 0.08, 0, 0.83, 0, 0x3a3f48, { m: 0.8, r: 0.4, s: 24 }); for (let i = 0; i < 4; i++) k.box(0.64, 0.02, 0.08, 0, 0.88, 0, 0xc2c8d0, { m: 0.9, r: 0.3, ry: i * 0.785 }); for (let i = 0; i < 4; i++) k.box(0.76, 0.04, 0.02, 0, 0.18 + i * 0.14, 0.475, 0x474d57, {}); });
    W(k => { k.box(0.94, 0.5, 0.94, 0, 0.25, 0, 0x5b4a52, M(0, 0.9, 0.03)).cyl(0.22, 0.26, 0.5, -0.12, 0.72, 0.1, 0x7e858f, { m: 0.8, r: 0.35 }).cyl(0.26, 0.26, 0.06, -0.12, 0.99, 0.1, 0xb0b6be, { m: 0.9, r: 0.3 }).box(0.2, 0.3, 0.2, 0.28, 0.64, -0.22, 0x33373f, M(0.5, 0.5)).box(0.08, 0.04, 0.02, 0.28, 0.72, -0.11, 0x7dff9a, { e: 4 }); });
    C(k => { crateBase(k, 0xd09a55, 0x7a4f26); k.box(0.86, 0.12, 0.12, 0, 0.42, 0, 0xe8e2cf, {}).box(0.12, 0.12, 0.86, 0, 0.42, 0, 0xe8e2cf, {}); }); C(k => k.box(0.8, 0.5, 0.8, 0, 0.26, 0, 0x4b5a78, { r: 0.5, b: 0.05 }).box(0.62, 0.3, 0.62, 0, 0.64, 0, 0x6a7a9a, { r: 0.5, b: 0.05, ry: 0.2 }));
    edge = kit(k => k.box(1, 0.5, 0.5, 0, 0.25, 0, 0x5d555d, M(0, 0.9, 0.02)).box(1, 0.06, 0.6, 0, 0.52, 0, 0x8a8088, M(0.1, 0.7, 0.02)).box(0.12, 0.05, 0.12, 0, 0.57, 0, 0xff5a5a, { e: 3 }));
  }
  if (theme === 'metro') {
    W(k => { k.box(0.92, 1.04, 0.92, 0, 0.52, 0, 0x9fb0a6, { r: 0.18, b: 0.05 }).box(0.96, 0.14, 0.96, 0, 0.09, 0, 0x2b4d3f, { r: 0.25 }).box(0.94, 0.1, 0.94, 0, 0.74, 0, 0x2b6e52, { r: 0.2, b: 0.01 }); });
    W(k => k.box(0.9, 0.98, 0.7, 0, 0.5, 0, 0x2a2e35, M(0.5, 0.4, 0.05)).box(0.74, 0.74, 0.03, 0, 0.55, 0.36, 0xe9fff2, { e: 1.7, b: 0.01 }).box(0.5, 0.2, 0.035, 0.05, 0.7, 0.36, 0xd9483b, { e: 1, b: 0.01 }).box(0.3, 0.06, 0.035, -0.12, 0.42, 0.362, 0x1a1c20, {}));
    C(k => k.box(0.8, 0.52, 0.56, 0, 0.3, 0, 0x37597a, { r: 0.6, b: 0.08 }).box(0.3, 0.06, 0.08, 0, 0.6, 0, DK, {}).box(0.06, 0.54, 0.58, -0.22, 0.3, 0, 0x1f2c3a, {}).box(0.06, 0.54, 0.58, 0.22, 0.3, 0, 0x1f2c3a, {}).box(0.5, 0.26, 0.4, 0.05, 0.72, 0, 0x9a4a33, { r: 0.7, b: 0.07 })); C(k => { crateBase(k, 0xd8b22a, 0x22242a); k.box(0.84, 0.1, 0.84, 0, 0.42, 0, 0x22242a, {}); });
    edge = kit(k => k.box(1, 0.46, 0.86, 0, 0.23, 0, 0x39433f, { r: 0.5, b: 0.02 }).box(1, 0.03, 0.2, 0, 0.47, 0.28, 0xe0b21e, { r: 0.6, b: 0.005 }).box(1, 0.04, 0.03, 0, 0.36, 0.435, 0x35e0b0, { e: 2.4, b: 0.005 }));
  }
  if (theme === 'cold') {
    W(k => { k.box(0.94, 1.0, 0.94, 0, 0.5, 0, 0x7f97a5, M(0.75, 0.25, 0.05)).box(0.96, 0.05, 0.96, 0, 0.3, 0, 0x8aa0ac, M(0.8, 0.3, 0.01)).box(0.96, 0.05, 0.96, 0, 0.7, 0, 0x8aa0ac, M(0.8, 0.3, 0.01)).box(0.3, 0.12, 0.02, 0.2, 0.5, 0.48, 0x9feaff, { e: 2.6 }).box(0.88, 0.07, 0.88, 0, 1.02, 0, 0xb8ccd6, { r: 0.9, b: 0.03 }); });
    W(k => k.cyl(0.42, 0.44, 0.92, 0, 0.46, 0, 0x6f8794, { m: 0.85, r: 0.25, s: 24 }).sph(0.42, 0, 0.9, 0, 0xa9bfca, { r: 0.6, sy: 0.35 }).cyl(0.45, 0.45, 0.07, 0, 0.55, 0, 0xd64040, { r: 0.4, s: 24 }).cyl(0.06, 0.06, 0.2, 0, 1.08, 0, 0x64747c, { m: 0.9 }));
    C(k => k.box(0.8, 0.72, 0.8, 0, 0.37, 0, 0xc8553a, { r: 0.7, b: 0.06 }).box(0.84, 0.12, 0.84, 0, 0.72, 0, 0xe08a4a, { r: 0.7, b: 0.03 }).box(0.36, 0.2, 0.02, 0, 0.38, 0.405, 0xf0f4f4, {})); C(k => k.box(0.78, 0.76, 0.78, 0, 0.39, 0, 0x9fdcf0, { r: 0.08, b: 0.1, e: 0.12 }).box(0.3, 0.4, 0.3, 0.05, 0.36, 0, 0x35616e, { r: 0.6 }));
    edge = kit(k => k.box(1, 0.55, 0.7, 0, 0.27, 0, 0x5f7480, M(0.6, 0.35, 0.03)).box(1, 0.05, 0.6, 0, 0.56, 0, 0x93a9b5, { r: 0.9, b: 0.02 }).box(0.7, 0.04, 0.02, 0, 0.3, 0.36, 0x9feaff, { e: 1.8, b: 0.005 }));
  }
  if (theme === 'foundry') {
    W(k => { k.box(0.96, 0.92, 0.96, 0, 0.46, 0, 0x34302e, M(0.8, 0.5, 0.05)).box(0.6, 0.6, 0.02, 0, 0.46, 0.48, 0x1c1816, {}); for (let i = 0; i < 4; i++) k.box(0.5, 0.05, 0.02, 0, 0.26 + i * 0.13, 0.485, 0xff6a14, { e: 3.4, b: 0.005 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(0.05, 0.05, 0.06, a * 0.38, 0.94, b * 0.38, 0x8a7a6c, { m: 1, r: 0.35, s: 6 }); });
    W(k => k.cyl(0.42, 0.46, 0.7, 0, 0.35, 0, 0x453a35, { m: 0.7, r: 0.55, s: 12 }).tor(0.4, 0.06, 0, 0.72, 0, 0x6a5a50, M(0.8, 0.4)).cyl(0.36, 0.36, 0.04, 0, 0.7, 0, 0xff5a10, { e: 1.5 }));
    C(k => { crateBase(k, 0xc98a2a, 0x4a3a26); k.box(0.86, 0.1, 0.86, 0, 0.42, 0, 0x2a2624, {}); }); C(k => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) k.box(0.74, 0.2, 0.22, 0, 0.12 + j * 0.23, -0.26 + i * 0.26, [0xb3a79c, 0x9a8f86, 0xc4b6a8][(i + j) % 3], { m: 0.85, r: 0.4, b: 0.04 }); });
    edge = kit(k => k.box(1, 0.5, 0.8, 0, 0.25, 0, 0x2c2826, M(0.7, 0.55, 0.03)).box(1, 0.05, 0.16, 0, 0.51, 0, 0xff6a14, { e: 2.6, b: 0.01 }));
  }
  if (theme === 'vault') {
    W(k => { k.box(0.9, 1.06, 0.9, 0, 0.53, 0, 0x0e1013, { m: 0.6, r: 0.18, b: 0.03 }); for (let i = 0; i < 7; i++) k.box(0.7, 0.025, 0.012, 0, 0.16 + i * 0.13, 0.452, i % 3 ? 0xdfe8ea : 0xb6ff3a, { e: i % 3 ? 1.1 : 2.6, b: 0.003 }); k.box(0.92, 0.02, 0.92, 0, 1.065, 0, 0x23272c, { m: 0.8, r: 0.25, b: 0.005 }).box(0.3, 0.02, 0.3, 0, 1.08, 0, 0xb6ff3a, { e: 1.2, b: 0.005 }); });
    W(k => k.box(0.9, 0.5, 0.9, 0, 0.25, 0, 0x14171b, { m: 0.6, r: 0.2, b: 0.03 }).cyl(0.3, 0.3, 0.5, 0, 0.72, 0, 0xe6efef, { m: 0.2, r: 0.1, e: 0.35 }).cyl(0.36, 0.36, 0.06, 0, 0.99, 0, 0x23272c, { m: 0.8, r: 0.25 }));
    C(k => k.box(0.8, 0.78, 0.8, 0, 0.4, 0, 0xd4dadb, { r: 0.35, m: 0.1, b: 0.06 }).box(0.82, 0.05, 0.82, 0, 0.4, 0, 0x14171b, {}).box(0.16, 0.16, 0.82, 0, 0.4, 0, 0xb6ff3a, { e: 1.3, b: 0.01 }).box(0.82, 0.16, 0.16, 0, 0.4, 0, 0xb6ff3a, { e: 1.3, b: 0.01 }));
    edge = kit(k => k.box(1, 0.36, 0.9, 0, 0.18, 0, 0x101215, { m: 0.6, r: 0.2, b: 0.01 }).box(1, 0.02, 0.06, 0, 0.37, 0.3, 0xdfe8ea, { e: 1.5, b: 0.003 }));
  }
  if (theme === 'blackout') {
    W(k => k.box(0.94, 0.94, 0.94, 0, 0.47, 0, 0x4a4d55, { r: 0.85, b: 0.03 }).box(0.96, 0.05, 0.96, 0, 0.82, 0, 0x2e3036, { r: 0.8, b: 0.01 }).box(0.5, 0.34, 0.02, 0, 0.45, 0.472, 0x202228, { r: 0.4 })); W(k => k.box(0.94, 0.6, 0.94, 0, 0.3, 0, 0x3a3330, { r: 0.9, b: 0.03 }).cyl(0.3, 0.34, 0.42, 0, 0.78, 0, 0x55504a, { m: 0.6, r: 0.5 }));
    C(k => { crateBase(k, 0x5e6a5a, 0x33382f); k.box(0.4, 0.12, 0.02, 0, 0.55, 0.415, 0xc7c9b8, {}); }); C(k => k.box(0.74, 0.44, 0.74, 0, 0.23, 0, 0x7a5a3a, { r: 0.8 }).box(0.6, 0.36, 0.66, 0.03, 0.62, 0, 0x8c6a45, { r: 0.8, ry: -0.15 }));
    edge = kit(k => k.box(1, 0.5, 0.7, 0, 0.25, 0, 0x3a3c42, { r: 0.9, b: 0.03 }).box(0.14, 0.08, 0.04, 0, 0.4, 0.36, 0xff2a1a, { e: 3.5 }));
  }
  if (theme === 'docks') {
    const con = (k, c) => { k.box(0.96, 0.94, 0.96, 0, 0.47, 0, c, { m: 0.35, r: 0.55, b: 0.02 }); for (let i = 0; i < 7; i++) k.box(0.05, 0.78, 0.99, -0.39 + i * 0.13, 0.47, 0, c, { m: 0.35, r: 0.6, b: 0.01 }).box(0.99, 0.78, 0.05, 0, 0.47, -0.39 + i * 0.13, c, { m: 0.35, r: 0.6, b: 0.01 }); k.box(1, 0.07, 1, 0, 0.94, 0, c, { m: 0.4, r: 0.5, b: 0.02 }); };
    W(k => con(k, 0x2f6b6e)); W(k => con(k, 0xa4552a)); W(k => con(k, 0x59616b));
    C(k => { crateBase(k, 0x8a6b45, 0x4b3a26); k.box(0.86, 0.06, 0.1, 0, 0.8, 0, 0xc8b28a, {}); }); C(k => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) k.cyl(0.19, 0.19, 0.7, -0.2 + i * 0.4, 0.37, -0.2 + j * 0.4, 0x2f6f9a, { m: 0.3, r: 0.4 }).cyl(0.195, 0.195, 0.06, -0.2 + i * 0.4, 0.5, -0.2 + j * 0.4, 0xd8dcdf, { s: 16 }); });
    edge = kit(k => k.box(1, 0.4, 0.8, 0, 0.2, 0, 0x4c4f50, { r: 0.9, b: 0.03 }).box(0.5, 0.06, 0.82, 0.25, 0.4, 0, 0xe0ae22, { r: 0.7, b: 0.01 }).box(0.5, 0.06, 0.82, -0.25, 0.4, 0, 0x1a1b1c, { r: 0.7, b: 0.01 }));
  }
  return { wall, crate, edge };
}

// ---- floor surfaces: colour + emission mask, normal.xz + roughness + metalness, 4 x 4 tiles per texture ----
const cache = new Map();
export function surface(kind) {
  if (cache.has(kind)) return cache.get(kind); const N = 512, T = N / 4, h = new Float32Array(N * N), A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4), big = fbm(N, 4, 5), mid = fbm(N, 16, 9, 4), fine = tileNoise(N, 256, 3), r = rng(kind.length * 77 + kind.charCodeAt(0)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const trace = new Uint8Array(N * N); if (kind === 'glass') for (let i = 0; i < 26; i++) { let x = Math.floor(r() * 32) * 16 + 8, y = Math.floor(r() * 32) * 16 + 8, d = Math.floor(r() * 4); for (let s = 0; s < 5; s++) { const n = 16 * (1 + Math.floor(r() * 4)); for (let k = 0; k < n; k++) { trace[((y + N) % N) * N + ((x + N) % N)] = 255; x += [0, 1, 0, -1][d]; y += [-1, 0, 1, 0][d]; } d = (d + (r() < 0.5 ? 1 : 3)) % 4; } }
  const pal = { asphalt: [0.27, 0.28, 0.31], concrete: [0.42, 0.41, 0.42], tile: [0.5, 0.55, 0.52], steel: [0.36, 0.42, 0.46], plate: [0.33, 0.29, 0.27], glass: [0.13, 0.14, 0.16], deck: [0.4, 0.42, 0.4], street: [0.33, 0.33, 0.35] }[kind];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, tx = x % T, ty = y % T, e = Math.min(tx, ty, T - 1 - tx, T - 1 - ty), odd = ((x / T | 0) + (y / T | 0)) & 1; let H = 0, c = 0.75 + 0.5 * mid[i] + (fine[i] - 0.5) * 0.12, ro = 0.62, me = 0, em = 0, cr = 1, cg = 1, cb = 1; const seam = 1 - smooth(0.5, 3, e);
    if (kind === 'asphalt' || kind === 'street') { H = fine[i] * 0.8 + mid[i] * 1.4 - seam * 1.4; c *= 1 - seam * 0.4; c *= odd ? 1.13 : 0.92; ro = 0.7; const cr2 = Math.abs(big[i] - 0.52); if (cr2 < 0.004) { c *= 0.45; H -= 1.2; } if (kind === 'street' && e > 50) c *= 0.9; }
    if (kind === 'concrete') { H = mid[i] * 1.2 + fine[i] * 0.4 - seam * 2.2; c *= (odd ? 1.08 : 0.95) * (1 - seam * 0.5) * (0.75 + 0.5 * big[i]); ro = 0.78; }
    if (kind === 'tile') { const q = T / 4, a = x % q, b = y % q, g = Math.min(a, b, q - 1 - a, q - 1 - b), t = ((x / q | 0) * 7 + (y / q | 0) * 13) % 5; H = smooth(0, 3, g) * 2 + mid[i] * 0.2; c = (0.86 + t * 0.045) * (g < 1.2 ? 0.7 : 1) * (0.8 + 0.4 * big[i]) * (1 - seam * 0.45); ro = g < 1.2 ? 0.8 : 0.2; if (odd) { cr = 0.86; cg = 0.95; cb = 0.9; } }
    if (kind === 'steel') { H = fine[i] * 0.15 - seam * 2.5; c *= odd ? 1.06 : 0.92; ro = 0.26 + mid[i] * 0.22; me = 0.65; const b = Math.hypot(Math.min(tx, T - tx) - 10, Math.min(ty, T - ty) - 10); if (b < 4) { H += 1.6 * (1 - b / 4); c *= 1.15; } }
    if (kind === 'plate' || kind === 'deck') { const u = (x + y) % 32, v = (x - y + N) % 32, f = (Math.floor((x + y) / 32) + Math.floor((x - y + N) / 32)) & 1, d = f ? Math.hypot((u - 16) * 0.35, v - 16) : Math.hypot(u - 16, (v - 16) * 0.35); const bump = smooth(8, 5, d) * (e > 8 ? 1 : 0); H = bump * 1.3 - seam * 2.6 + fine[i] * 0.2; c *= (1 + bump * 0.16) * (odd ? 1.05 : 0.94) * (1 - seam * 0.5); ro = 0.42 - bump * 0.1 + mid[i] * 0.2; me = 0.7; const rust = smooth(0.52, 0.72, big[i] * 0.6 + mid[i] * 0.4); if (kind === 'plate') { cr = 1 + rust * 0.7; cb = 1 - rust * 0.3; me *= 1 - rust * 0.6; } if (kind === 'deck' && e < 9 && e > 3) { const s = ((x + y) >> 4) & 1; if (odd) { cr = s ? 1.7 : 0.4; cg = s ? 1.35 : 0.4; cb = s ? 0.4 : 0.4; me = 0; ro = 0.6; } } }
    if (kind === 'glass') { H = -seam * 1.6; c = (odd ? 1.15 : 0.85) * (1 - seam * 0.6); ro = 0.1 + mid[i] * 0.1; me = 0.2; const t = trace[i] || trace[y * N + ((x + 1) % N)]; if (t) em = 0.75; if (e < 1.5) em = 0.4; }
    h[i] = H; for (const [k, v] of [[0, cr], [1, cg], [2, cb]]) A[i * 4 + k] = clamp(Math.sqrt(clamp(pal[k] * pal[k] * c * v * 1.6, 0, 1)) * 255, 0, 255); A[i * 4 + 3] = em * 255; B[i * 4 + 2] = clamp(ro, 0.03, 1) * 255; B[i * 4 + 3] = me * 255;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]; B[i * 4] = clamp(127.5 - dx * 55, 0, 255); B[i * 4 + 1] = clamp(127.5 - dy * 55, 0, 255); }
  const mk = d => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }; const o = { map: mk(A), nrm: mk(B) }; cache.set(kind, o); return o;
}
export { kit };
