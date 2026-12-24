// Figures and machines. Heroes face +x and stand on y = 0; every limb is one mesh with its joint at the origin.
import * as THREE from 'three';
import { inkMat } from './gfx.js';
import { make } from './build.js';
const K = '#1c1a19', C = '#ece2cb', O = '#dd9f28', G = '#85817a', W = '#b9b1a0', T = { c: '#ffffff', tint: 1 }, TD = { c: '#ffffff', tint: 0.72 }, TH = { c: '#ffffff', tint: 1, tex: 1 }, GL = { c: '#ffe9b0', glow: 1 }, PI = Math.PI;
const leg = (up, foot, o = {}) => make(b => { const w = o.w || 0.13; b.cyl(w, w * 0.75, -0.36, 0.02, 8, up); b.cyl(w * 0.7, w * 0.95, -0.7, -0.34, 8, o.low || up); b.box(-0.13, -0.74, -0.12, 0.26, -0.62, 0.12, foot); });
const arm = (c, hand, f, o = {}) => make(b => { const w = o.w || 0.09; b.ball(0, 0, 0, w * 1.5, o.pad || c, 10); b.cylX(0.22, 0, 0, w, w * 0.8, 0.42, 8, c); b.ball(0.46, 0, 0, w * 1.05, hand, 8); f?.(b); });

const FIG = {
  rivet: () => ({
    body: make(b => { b.prism([[-0.27, 0], [0.24, 0], [0.4, 0.62], [-0.33, 0.62]], -0.24, 0.24, T); b.box(-0.29, -0.06, -0.26, 0.27, 0.08, 0.26, K); b.prism([[0.0, 0.62], [0.36, 0.62], [0.2, 0.22]], 0.241, 0.26, C); b.box(-0.52, 0.12, -0.2, -0.3, 0.58, 0.2, K); b.cylZ(-0.42, 0.36, 0, 0.17, 0.17, 0.46, 12, O); }),
    head: make(b => { b.cyl(0.1, 0.1, -0.04, 0.1, 8, C); b.ball(0.02, 0.24, 0, 0.2, C, 14); b.cyl(0.22, 0.22, 0.27, 0.4, 14, K); b.prism([[0.05, 0.27], [0.44, 0.24], [0.44, 0.3], [0.05, 0.36]], -0.18, 0.18, K); b.box(0.1, 0.17, -0.17, 0.225, 0.25, 0.17, K); }),
    front: arm(T, K, b => { b.box(0.3, -0.07, -0.09, 0.95, 0.12, 0.09, K); b.cylX(1.06, 0.03, 0, 0.055, 0.055, 0.3, 8, G); b.cylZ(0.62, -0.14, 0, 0.17, 0.17, 0.12, 14, O, K); b.box(0.36, -0.28, -0.05, 0.46, -0.05, 0.05, K); }), back: arm(TD, K), leg: leg(K, K), tip: 1.2,
  }),
  kino: () => ({
    body: make(b => { b.cyl(0.13, 0.26, 0, 0.6, 12, C, K); b.prism([[-0.34, -0.3], [0.2, -0.22], [0.26, 0.05], [-0.26, 0.05]], -0.2, 0.2, T); b.box(-0.24, 0.05, -0.21, 0.24, 0.14, 0.21, K); b.prism([[0.26, 0.6], [0.02, 0.6], [0.2, 0.2]], -0.1, 0.27, T); }),
    head: make(b => { b.cyl(0.06, 0.06, -0.08, 0.08, 8, K); b.box(-0.26, 0.05, -0.16, 0.24, 0.42, 0.16, K); b.box(-0.22, 0.09, 0.161, 0.2, 0.38, 0.17, T); b.cylX(0.36, 0.24, 0, 0.12, 0.17, 0.26, 14, K, C); b.cylX(0.5, 0.24, 0, 0.13, 0.13, 0.02, 14, { c: '#cfe6ee', glow: 0.5 }); }), reels: make(b => { for (const [x, y, r] of [[-0.16, 0.6, 0.2], [0.18, 0.56, 0.16]]) { b.ring(x, y, 0, r, 0.06, 0.09, 18, K); b.ring(x, y, 0, r * 0.35, 0.08, 0.1, 10, O); for (let i = 0; i < 3; i++) b.at(x, y, 0, [0, 0, (i * PI) / 3], q => q.box(-r, -0.02, -0.03, r, 0.02, 0.03, C)); } }),
    front: arm(K, C, b => { b.box(0.34, -0.05, -0.05, 0.75, 0.08, 0.05, O); b.cylX(1.15, 0.03, 0, 0.045, 0.06, 0.9, 10, K, C); b.cylX(0.78, 0.17, 0, 0.055, 0.055, 0.34, 10, K, T); b.prism([[0.34, -0.05], [0.1, -0.16], [0.1, 0.05], [0.34, 0.06]], -0.04, 0.04, O); }), back: arm(K, C), leg: leg(K, K, { w: 0.09, low: C }), tip: 1.62,
  }),
  molot: () => ({
    body: make(b => { b.prism([[-0.34, 0], [0.34, 0], [0.56, 0.42], [0.42, 0.74], [-0.44, 0.74], [-0.54, 0.42]], -0.34, 0.34, T); b.box(-0.38, -0.08, -0.36, 0.38, 0.1, 0.36, K); b.cylZ(0.12, 0.42, 0.34, 0.2, 0.2, 0.06, 18, K, C); b.box(-0.02, 0.4, 0.37, 0.26, 0.44, 0.385, K); b.box(0.1, 0.28, 0.37, 0.14, 0.56, 0.385, K); }),
    head: make(b => { b.cyl(0.14, 0.14, -0.06, 0.08, 10, K); b.prism([[-0.2, 0.04], [0.14, 0.02], [0.3, 0.1], [0.3, 0.38], [0.16, 0.5], [-0.14, 0.5], [-0.24, 0.36]], -0.2, 0.2, C); b.box(0.06, 0.24, -0.21, 0.315, 0.35, 0.21, K); b.box(0.12, 0.275, -0.215, 0.32, 0.315, 0.215, GL); b.box(-0.26, 0.42, -0.06, 0.18, 0.6, 0.06, T); }),
    front: arm(T, K, b => { b.cylX(0.46, 0.5, 0, 0.001, 0.001, 0.01, 3, K); b.beam(0.5, -0.45, 0, 0.5, 1.15, 0, 0.09, O); b.box(0.1, 0.85, -0.24, 0.9, 1.3, 0.24, f => (f === 'left' || f === 'right' ? C : K)); b.box(0.02, 0.89, -0.2, 0.1, 1.26, 0.2, G); b.box(0.9, 0.89, -0.2, 0.98, 1.26, 0.2, G); b.box(0.36, 0.84, -0.25, 0.64, 1.31, 0.25, T); }, { w: 0.14 }), back: arm(TD, K, null, { w: 0.15 }), leg: leg(K, K, { w: 0.18 }), tip: 1.4, low: 0.1,
  }),
  needle: () => ({
    body: make(b => { b.cyl(0.06, 0.24, 0.04, 0.62, 10, K, T); b.cyl(0.26, 0.08, -0.26, 0.08, 10, T, K); b.at(0, 0.36, 0, [0, 0, 0.7], q => q.ring(0, 0, 0, 0.2, 0.05, 0.5, 16, T)); b.prism([[-0.12, 0.62], [-0.95, 0.3], [-0.7, 0.62]], -0.05, 0.05, T); b.prism([[-0.12, 0.55], [-1.2, -0.02], [-0.8, 0.34]], -0.09, -0.02, TD); }),
    head: make(b => { b.cyl(0.05, 0.05, -0.06, 0.08, 8, C); b.cyl(0.2, 0.0, 0.05, 0.62, 12, K, K); b.cyl(0.21, 0.21, 0.04, 0.12, 12, T); b.prism([[0.04, 0.02], [0.2, 0.04], [0.16, 0.24], [0.06, 0.26]], -0.12, 0.12, C); }),
    front: arm(K, C, b => b.prism([[0.45, -0.05], [1.5, 0.02], [0.5, 0.1]], -0.025, 0.025, C)), back: arm(K, C, b => b.prism([[0.45, -0.05], [1.4, 0.02], [0.5, 0.1]], -0.025, 0.025, T)), leg: leg(K, T, { w: 0.08 }), tip: 1.5,
  }),
  radio: () => ({
    body: make(b => { b.cyl(0.34, 0.16, -0.22, 0.6, 14, T, K); b.cyl(0.36, 0.34, -0.3, -0.2, 14, K); for (let i = 0; i < 3; i++) b.cyl(0.35 - i * 0.055, 0.33 - i * 0.055, -0.06 + i * 0.2, 0.0 + i * 0.2, 14, C); }),
    head: make(b => { b.cyl(0.05, 0.05, -0.06, 0.1, 8, K); b.ball(0, 0.24, 0, 0.17, C, 14); b.box(0.05, 0.2, -0.13, 0.18, 0.27, 0.13, K); b.cyl(0.02, 0.012, 0.38, 0.95, 6, K); }), reels: make(b => { b.ring(0, 0.62, 0, 0.26, 0.04, 0.04, 22, T); b.ring(0, 0.62, 0, 0.15, 0.03, 0.04, 18, K); b.ball(0, 0.95, 0, 0.06, GL, 8); }),
    front: arm(C, K, b => { b.cylX(0.62, 0.02, 0, 0.06, 0.1, 0.3, 10, K); b.cylX(0.98, 0.02, 0, 0.1, 0.36, 0.46, 16, T, K); b.cylX(1.215, 0.02, 0, 0.35, 0.35, 0.02, 16, K, C); b.cylX(1.23, 0.02, 0, 0.12, 0.12, 0.02, 12, T); }), back: arm(C, K), leg: leg(K, K, { w: 0.09 }), tip: 1.3,
  }),
  crane: () => ({
    body: make(b => { b.box(-0.36, 0, -0.28, 0.32, 0.6, 0.28, T); b.box(-0.4, -0.08, -0.3, 0.36, 0.08, 0.3, K); b.box(-0.02, 0.22, 0.281, 0.3, 0.52, 0.29, C); for (let i = 0; i < 3; i++) b.prism([[-0.36 + i * 0.12, 0.08], [-0.3 + i * 0.12, 0.08], [-0.22 + i * 0.12, 0.2], [-0.28 + i * 0.12, 0.2]], 0.281, 0.292, O); b.box(-0.62, 0.1, -0.24, -0.36, 0.52, 0.24, K); b.truss(-0.34, 0.5, 0.62, 1.55, 0.2, -0.3, 0.035, K, 0.22); b.beam(0.56, 1.6, -0.3, -0.5, 0.5, -0.3, 0.02, O); }),
    head: make(b => { b.box(-0.18, -0.04, -0.17, 0.2, 0.28, 0.17, K); b.box(0.06, 0.08, -0.18, 0.21, 0.2, 0.18, C); b.prism([[-0.24, 0.28], [0.3, 0.28], [0.12, 0.42], [-0.18, 0.42]], -0.2, 0.2, O); }),
    front: arm(T, K, b => { b.beam(0.46, 0, 0, 1.05, 0, 0, 0.035, K); b.ring(0.82, 0, 0, 0.05, 0.03, 0.03, 8, K); b.ball(1.3, 0, 0, 0.29, K, 14); b.ring(1.3, 0, 0, 0.29, 0.05, 0.12, 18, T); }, { w: 0.12 }), back: arm(TD, K, null, { w: 0.12 }), leg: leg(K, O, { w: 0.15 }), tip: 1.3,
  }),
  avia: () => ({
    body: make(b => { b.at(0, 0.3, 0, [0, 0, -0.25], q => { q.cylX(-0.02, 0, 0, 0.2, 0.24, 0.62, 12, T, K); q.cylX(-0.55, 0, 0, 0.05, 0.19, 0.5, 12, T); q.prism([[-0.9, -0.02], [-0.6, 0.02], [-0.72, 0.4], [-0.98, 0.42]], -0.025, 0.025, K); }); for (const y of [0.52, -0.02]) b.box(-0.24, y, -1.15, 0.16, y + 0.045, 1.15, y > 0.2 ? TD : K); for (const z of [-0.8, 0.8]) { b.beam(-0.16, 0, z, -0.16, 0.54, z, 0.03, K); b.beam(0.08, 0, z, 0.08, 0.54, z, 0.03, K); } }),
    head: make(b => { b.ball(0, 0.16, 0, 0.19, K, 14); b.cylX(0.16, 0.18, 0.08, 0.075, 0.075, 0.08, 10, C, O); b.cylX(0.16, 0.18, -0.08, 0.075, 0.075, 0.08, 10, C, O); b.prism([[-0.12, 0.02], [-0.72, 0.16], [-0.62, 0.02], [-0.78, -0.08]], -0.03, 0.03, T); }), prop: make(b => { b.cylX(0, 0, 0, 0.07, 0.04, 0.12, 8, O); b.box(-0.02, 0.05, -0.06, 0.02, 0.62, 0.06, C); b.box(-0.02, -0.62, -0.06, 0.02, -0.05, 0.06, C); }),
    front: arm(K, C, b => { b.box(0.4, 0.06, -0.05, 0.95, 0.13, 0.05, K); b.box(0.4, -0.1, -0.05, 0.95, -0.03, 0.05, K); b.cylX(0.95, 0.095, 0, 0.03, 0.03, 0.2, 6, G); b.cylX(0.95, -0.065, 0, 0.03, 0.03, 0.2, 6, G); b.cylZ(0.55, 0, 0, 0.11, 0.11, 0.14, 12, O); }), back: arm(K, C), leg: leg(K, K, { w: 0.09, low: O }), tip: 1.05,
  }),
  kolba: () => ({
    body: make(b => { b.ball(0, 0.22, 0, 0.42, C, 16, 0.3, PI); b.ball(0, 0.22, 0, 0.425, T, 16, PI * 0.5, PI); b.cyl(0.17, 0.15, 0.55, 0.76, 12, C, C); b.ring(0, 0.76, 0, 0.1, 0.12, 0.36, 12, K); b.ball(0.14, 0.12, 0.34, 0.06, GL, 8); b.ball(-0.12, 0.02, 0.36, 0.045, GL, 8); }),
    head: make(b => { b.ball(0.0, 0.2, 0, 0.17, C, 14); b.cylX(0.14, 0.2, 0.09, 0.09, 0.09, 0.06, 12, K, T); b.cylX(0.14, 0.2, -0.09, 0.09, 0.09, 0.06, 12, K, T); b.cyl(0.19, 0.04, 0.3, 0.46, 12, K); b.prism([[0.12, 0.08], [0.3, 0.02], [0.24, 0.12]], -0.09, 0.09, K); }),
    front: arm(K, C, b => { b.ball(0.66, 0.06, 0, 0.16, { c: '#ffffff', tint: 1, glow: 0.35 }, 10); b.cylX(0.52, 0.06, 0, 0.05, 0.05, 0.12, 8, C); }), back: arm(K, C, b => { b.cylX(0.6, 0, 0, 0.07, 0.07, 0.3, 8, O, K); }), leg: leg(K, K, { w: 0.09 }), tip: 0.8,
  }),
};
const figs = {}; export const figure = k => (figs[k] ??= FIG[k]());

// Poses a figure. st: { t, x speed, y speed, on, face, ax, ay, atk (1 to 0 after an attack), dash, stun, thr, cast, land }
export class Figure {
  constructor(key, team) {
    const f = (this.f = figure(key)); this.key = key; this.mat = inkMat({ cut: 1, tint: team.clone() }); this.g = new THREE.Group(); this.root = new THREE.Group(); this.g.add(this.root); const M = (g, x, y, z, to = this.root) => { const m = new THREE.Mesh(g, this.mat); m.position.set(x, y, z); m.frustumCulled = false; to.add(m); return m; };
    this.hip = new THREE.Group(); this.hip.position.y = 0.74; this.root.add(this.hip); this.body = M(f.body, 0, 0, 0, this.hip); this.head = M(f.head, 0, 0.74, 0, this.hip); if (f.reels) this.reels = M(f.reels, 0, key === 'radio' ? 0 : 0, 0, this.head); if (f.prop) this.prop = M(f.prop, 0.38, 0.22, 0, this.hip); const w = { molot: 0.44, crane: 0.38, kolba: 0.4 }[key] || 0.3; this.sh = f.low ? 0.6 : 0.52; this.front = M(f.front, 0, this.sh, w, this.hip); this.back = M(f.back, 0, this.sh, -w, this.hip); this.lL = M(f.leg, 0, 0.74, 0.15); this.lR = M(f.leg, 0, 0.74, -0.15); this.run = Math.random() * 6; this.yaw = null; this.sq = 0; this.aim = 0;
  }
  pose(st, dt) {
    const f = this.f, want = st.face > 0 ? -0.42 : Math.PI + 0.42; if (this.yaw === null) this.yaw = want; this.yaw += (want - this.yaw) * (1 - Math.exp(-dt * 18)); this.root.rotation.y = this.yaw; const v = st.vx * st.face, sp = Math.min(1, Math.abs(st.vx) / 8), t = st.t; this.run += dt * (v < 0 ? -1 : 1) * Math.abs(st.vx) * 1.85; const s = Math.sin(this.run), c = Math.cos(this.run); this.sq += (0 - this.sq) * (1 - Math.exp(-dt * 13)); if (st.land) this.sq = -Math.min(0.32, st.land * 0.016); if (st.jump) this.sq = 0.22; const k = 1 + this.sq; this.root.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k)); this.root.scale.multiplyScalar(1.14); let lean = 0, L = 0, R = 0, bob = 0;
    if (st.on) { L = s * 0.95 * sp; R = -s * 0.95 * sp; bob = Math.abs(c) * 0.07 * sp + Math.sin(t * 2.6) * 0.012; lean = -0.2 * sp * Math.sign(v || 1); } else { const u = Math.max(-1, Math.min(1, st.vy / 14)); L = 0.75 - u * 0.45; R = -0.55 - u * 0.35; lean = -0.12 * sp * Math.sign(v || 1) + (st.thr ? -0.25 : 0); }
    if (st.dash) { lean = -1.15; L = -0.5; R = -0.8; } if (st.stun) { lean = Math.sin(t * 9) * 0.15; }
    this.lL.rotation.z = L; this.lR.rotation.z = R; this.hip.position.y = 0.74 + bob; this.hip.rotation.z = lean; this.lL.position.y = this.lR.position.y = 0.74 + bob * 0.4;
    // aiming arm: angle relative to where the figure faces
    const a = Math.atan2(st.ay, st.ax * st.face), k2 = st.atk, melee = this.key === 'molot' || this.key === 'needle' || this.key === 'crane'; let tgt = st.aiming ? a : melee ? (this.key === 'molot' ? -0.5 : -0.35) : -0.3; if (Math.abs(tgt) > 1.9 && st.aiming) tgt = Math.sign(tgt) * 1.9; this.aim += (tgt - this.aim) * (1 - Math.exp(-dt * (st.aiming ? 40 : 10))); let r = this.aim - lean;
    if (melee) { const w = this.key === 'needle' && st.n & 1 ? -1 : 1, q = k2 > 0 ? 1 - k2 : 1; r += k2 > 0 ? w * (1.7 - Math.min(1, q * 2.6) * 2.9) * (q < 0.75 ? 1 : (1 - q) * 4) : 0; if (this.key === 'molot') r += -0.35; } else r += k2 * k2 * 0.22; this.front.rotation.z = r; this.front.position.x = melee ? 0 : -k2 * k2 * 0.16; this.back.rotation.z = this.key === 'needle' && k2 > 0 ? this.aim - lean - (1 - k2) * 1.6 + 0.8 : -0.9 - s * 0.7 * sp + (st.on ? 0 : 0.9) + (st.cast ? 1.9 : 0); this.head.rotation.z = -lean * 0.6 + (st.aiming ? Math.max(-0.4, Math.min(0.4, a * 0.35)) : 0);
    if (this.reels) { if (this.key === 'kino') this.reels.rotation.z = 0; else this.reels.rotation.y = t * 1.6; } if (this.prop) this.prop.rotation.x += dt * (st.thr ? 46 : 12);
  }
  set(k, v) { this.mat.u[k].value = v; }
}

// Team 0 is built from triangles, team 1 from circles.
const memo = {}; const once = (k, f) => (memo[k] ??= make(f));
export function creepGeo(type, team) {
  return once(type + team, b => {
    if (type === 'camp') { b.cyl(0.8, 0.62, 0, 0.24, 6, K); b.at(0, 0.8, 0, [0.6, 0.4, 0.5], q => q.cube(0, 0, 0, 0.95, 0.95, 0.95, { c: O, tex: 1 })); b.ring(0, 0.8, 0, 0.92, 0.07, 0.07, 26, K); b.ball(0.0, 0.8, 0.62, 0.15, GL, 10); return; }
    if (type === 'titan') { if (!team) { b.prism([[-1.3, 0.7], [1.25, 0.9], [-0.9, 3.3]], -0.6, 0.6, T, K); b.prism([[-0.9, 1.1], [0.45, 1.2], [-0.72, 2.5]], 0.6, 0.66, C); b.box(-1.2, 0.35, -0.8, 1.0, 0.85, 0.8, K); } else { b.cylZ(0, 1.9, 0, 1.4, 1.4, 1.1, 30, K, T); b.cylZ(0, 1.9, 0, 0.8, 0.8, 1.16, 26, K, C); b.cylZ(0, 1.9, 0, 0.36, 0.36, 1.22, 18, K, K); b.box(-1.0, 0.35, -0.8, 1.0, 0.75, 0.8, K); } b.beam(0.2, 1.7, 0.9, 1.9, 1.5, 0.9, 0.24, K); b.box(1.6, 1.0, 0.6, 2.2, 1.9, 1.2, O); for (const x of [-0.8, 0, 0.8]) b.cylZ(x, 0.35, 0, 0.36, 0.36, 1.8, 14, K, G); return; }
    if (type === 'siege') { b.box(-0.75, 0.3, -0.4, 0.7, 0.62, 0.4, K); for (const x of [-0.5, 0.05, 0.58]) b.cylZ(x, 0.28, 0, 0.28, 0.28, 0.95, 12, K, G); if (!team) b.prism([[-0.8, 0.62], [0.62, 0.62], [-0.5, 1.5]], -0.36, 0.36, T); else b.ball(-0.1, 0.62, 0, 0.62, T, 16, 0, PI / 2 + 0.1); b.cylX(0.75, 0.95, 0, 0.15, 0.11, 1.0, 10, K, G); return; }
    const gun = type === 'gunner'; if (!team) { b.prism([[-0.42, 0.34], [0.46, 0.34], [-0.2, 1.12]], -0.24, 0.24, gun ? K : T, gun ? T : K); if (!gun) b.prism([[-0.26, 0.44], [0.12, 0.44], [-0.17, 0.8]], 0.24, 0.27, C); } else { b.cylZ(0, 0.72, 0, 0.42, 0.42, 0.44, 20, K, gun ? K : T); b.cylZ(0, 0.72, 0, 0.17, 0.17, 0.5, 12, K, gun ? T : C); }
    if (gun) b.cylX(0.42, 0.7, 0.05, 0.06, 0.05, 0.6, 8, O); else b.prism([[0.36, 0.42], [0.74, 0.56], [0.36, 0.7]], -0.05, 0.05, C);
  });
}
export const creepLeg = () => once('leg', b => { b.box(-0.06, -0.36, -0.05, 0.06, 0, 0.05, K); b.box(-0.09, -0.4, -0.08, 0.16, -0.32, 0.08, K); });
export const turretBase = team => once('tb' + team, b => {
  b.box(-1.05, 0, -0.8, 1.05, 0.32, 0.8, K); b.box(-0.8, 0.32, -0.6, 0.8, 0.62, 0.6, T); if (!team) b.prism([[-0.72, 0.62], [0.72, 0.62], [0.16, 2.9], [-0.16, 2.9]], -0.3, 0.3, { c: C, tex: 0 }, K); else b.cyl(0.6, 0.34, 0.62, 2.9, 16, C, K);
  if (!team) for (let i = 0; i < 3; i++) b.prism([[-0.5 + i * 0.13, 0.9 + i * 0.62], [0.5 - i * 0.13, 0.9 + i * 0.62], [0.42 - i * 0.13, 1.2 + i * 0.62], [-0.42 + i * 0.13, 1.2 + i * 0.62]], 0.3, 0.33, T); else for (let i = 0; i < 3; i++) b.cyl(0.59 - i * 0.075, 0.55 - i * 0.075, 0.95 + i * 0.62, 1.2 + i * 0.62, 16, T);
});
export const turretHead = team => once('th' + team, b => { if (!team) b.prism([[-0.75, -0.42], [0.85, 0], [-0.75, 0.42]], -0.42, 0.42, T, K); else { b.cylZ(0, 0, 0, 0.62, 0.62, 0.6, 22, K, T); b.cylZ(0, 0, 0, 0.26, 0.26, 0.68, 14, K, C); } b.cylX(0.85, 0, 0, 0.17, 0.13, 0.9, 10, K, { c: '#fff2cf', glow: 0.8 }); b.box(-0.7, -0.09, -0.5, -0.2, 0.09, 0.5, O); });
export const coreBase = team => once('cb' + team, b => { b.box(-2.3, 0, -1.6, 2.3, 0.35, 1.4, K); b.box(-1.9, 0.35, -1.3, 1.9, 0.7, 1.1, T); b.box(-1.5, 0.7, -1.0, 1.5, 0.95, 0.9, C); for (const x of [-1.7, 1.7]) { b.beam(x, 0.6, -0.4, x * 0.45, 5.2, -0.4, 0.16, K); for (let i = 1; i < 5; i++) { const a = x * (1 - i * 0.11); b.beam(a, 0.6 + i * 0.95, -0.4, -a * 0.98, 0.6 + i * 0.95 - 0.7, -0.4, 0.06, K); } } b.box(-1.0, 5.1, -0.7, 1.0, 5.35, -0.1, K); });
export const coreHeart = team => once('ch' + team, b => { if (!team) { b.prism([[-1.05, -0.95], [1.25, 0], [-1.05, 0.95]], -0.5, 0.5, T, K); b.prism([[-0.75, -0.55], [0.55, 0], [-0.75, 0.55]], -0.56, 0.56, { c: '#fff0c8', glow: 0.75 }); } else { b.ring(0, 0, 0, 0.92, 0.42, 0.9, 30, T); b.ball(0, 0, 0, 0.5, { c: '#fff0c8', glow: 0.75 }, 16); } });
export const coreRing = () => once('cr', b => { b.ring(0, 0, 0, 1.72, 0.1, 0.14, 40, K); for (let i = 0; i < 4; i++) b.at(0, 0, 0, [0, 0, (i * PI) / 2], q => q.box(1.6, -0.16, -0.12, 1.95, 0.16, 0.12, O)); });
export const mastGeo = () => once('mast', b => { b.cyl(0.4, 0.3, 0, 0.14, 10, K); b.truss(-0.12, 0.1, -0.02, 2.3, 0.2, 0, 0.035, K, 0.3); b.ring(0, 2.5, 0, 0.34, 0.07, 0.07, 20, T); b.ball(0, 2.5, 0, 0.12, GL, 10); });
export const wallGeo = () => once('wall', b => { b.box(-0.14, 0, -0.9, 0.14, 1, 0.9, T); b.box(-0.32, 0, -0.95, 0.32, 1, -0.72, K); b.box(-0.32, 0, 0.72, 0.32, 1, 0.95, K); for (let i = 0; i < 5; i++) b.box(-0.16, i * 0.2 + 0.07, -0.5, 0.16, i * 0.2 + 0.12, 0.5, O); });
export const packGeo = () => once('pack', b => { b.cube(0, 0, 0, 0.8, 0.8, 0.5, C); b.box(-0.3, -0.1, 0.25, 0.3, 0.1, 0.28, '#d62b1d'); b.box(-0.1, -0.3, 0.25, 0.1, 0.3, 0.281, '#d62b1d'); b.box(-0.42, -0.42, -0.27, 0.42, -0.34, 0.27, K); });
export const purseGeo = () => once('purse', b => { b.cylZ(0, 0, 0, 0.46, 0.46, 0.16, 20, K, O); b.cylZ(0, 0, 0, 0.3, 0.3, 0.2, 6, K, C); });
