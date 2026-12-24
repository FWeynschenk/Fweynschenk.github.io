// Geometry builder: everything in the game is put together from a few primitives, with colours stored per vertex.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), tmp = V(0, 0, 0);
const cols = new Map(); export const rgb = c => { let v = cols.get(c); if (!v) { const n = parseInt(c.slice(1), 16); cols.set(c, (v = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255])); } return v; };
// Paint: a colour string, or { c, tint: share of team colour, glow, tex: 0 plain 1 hatch 2 dots 3 planks 4 rivets }
export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.stack = [new THREE.Matrix4()]; }
  get mat() { return this.stack.at(-1); }
  at(x, y, z, r, f) { const [rx = 0, ry = 0, rz = 0, s = 1] = r || [], sc = Array.isArray(s) ? V(...s) : V(s, s, s); this.stack.push(this.mat.clone().multiply(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), sc))); f(this); this.stack.pop(); return this; }
  tri(a, b, c, paint, na, nb, nc) {
    const m = this.mat, A = a.clone().applyMatrix4(m), B = b.clone().applyMatrix4(m), C = c.clone().applyMatrix4(m), flat = V(0, 0, 0).crossVectors(tmp.copy(B).sub(A).clone(), tmp.copy(C).sub(A).clone()).normalize(); const o = typeof paint === 'string' ? { c: paint } : paint, col = rgb(o.c), mt = [o.glow || 0, o.tint || 0, o.tex || 0, 0];
    for (const [q, nn] of [[A, na], [B, nb], [C, nc]]) { const n = nn ? nn.clone().transformDirection(m) : flat; this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.c.push(...col); this.m.push(...mt); } return this;
  }
  quad(a, b, c, d, paint, n) { return this.tri(a, b, c, paint, n?.[0], n?.[1], n?.[2]).tri(a, c, d, paint, n?.[0], n?.[2], n?.[3]); }
  // paint may be a function of the face: 'top' 'bottom' 'front' 'back' 'left' 'right'
  box(x0, y0, z0, x1, y1, z1, paint) {
    const P = typeof paint === 'function' ? paint : () => paint, a = V(x0, y0, z1), b = V(x1, y0, z1), c = V(x1, y1, z1), d = V(x0, y1, z1), e = V(x0, y0, z0), f = V(x1, y0, z0), g = V(x1, y1, z0), h = V(x0, y1, z0);
    return this.quad(a, b, c, d, P('front')).quad(f, e, h, g, P('back')).quad(d, c, g, h, P('top')).quad(e, f, b, a, P('bottom')).quad(b, f, g, c, P('right')).quad(e, a, d, h, P('left'));
  }
  cube(x, y, z, w, h, d, paint) { return this.box(x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2, paint); }
  // extruded outline in the xy plane, points counter-clockwise and convex
  prism(pts, z0, z1, paint, side) { const f = pts.map(p => V(p[0], p[1], z1)), k = pts.map(p => V(p[0], p[1], z0)); for (let i = 1; i < pts.length - 1; i++) { this.tri(f[0], f[i], f[i + 1], paint); this.tri(k[0], k[i + 1], k[i], paint); } for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; this.quad(k[i], k[j], f[j], f[i], side || paint); } return this; }
  // cylinder or cone along y; a0..a1 cuts out a wedge
  cyl(r0, r1, y0, y1, seg, paint, cap = paint, a0 = 0, a1 = Math.PI * 2) {
    const k = (r0 - r1) / (y1 - y0), P = (a, r, y) => V(Math.cos(a) * r, y, -Math.sin(a) * r), N = a => V(Math.cos(a), k, -Math.sin(a)).normalize(), full = a1 - a0 > 6.28; for (let i = 0; i < seg; i++) { const a = a0 + ((a1 - a0) * i) / seg, b = a0 + ((a1 - a0) * (i + 1)) / seg, na = N(a), nb = N(b), sm = seg > 7; this.quad(P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), P(a, r1, y1), paint, sm ? [na, nb, nb, na] : null); if (r1 > 0) this.tri(V(0, y1, 0), P(a, r1, y1), P(b, r1, y1), cap); if (r0 > 0) this.tri(V(0, y0, 0), P(b, r0, y0), P(a, r0, y0), cap); }
    if (!full) { this.quad(V(0, y0, 0), P(a0, r0, y0), P(a0, r1, y1), V(0, y1, 0), cap); this.quad(P(a1, r0, y0), V(0, y0, 0), V(0, y1, 0), P(a1, r1, y1), cap); } return this;
  }
  // the same along x or z
  cylX(x, y, z, r0, r1, len, seg, paint, cap) { return this.at(x, y, z, [0, 0, -Math.PI / 2], b => b.cyl(r0, r1, -len / 2, len / 2, seg, paint, cap)); }
  cylZ(x, y, z, r0, r1, len, seg, paint, cap, a0, a1) { return this.at(x, y, z, [Math.PI / 2, 0, 0], b => b.cyl(r0, r1, -len / 2, len / 2, seg, paint, cap, a0, a1)); }
  ball(x, y, z, r, paint, seg = 14, from = 0, to = Math.PI) { const rings = Math.max(3, Math.round((seg / 2) * ((to - from) / Math.PI))), P = (i, j) => { const t = from + ((to - from) * i) / rings, a = (j / seg) * Math.PI * 2; return V(Math.sin(t) * Math.cos(a), Math.cos(t), -Math.sin(t) * Math.sin(a)); }; this.at(x, y, z, null, b => { for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const n = [P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), P(i, j)]; b.quad(...n.map(v => v.clone().multiplyScalar(r)), paint, n); } }); return this; }
  ring(x, y, z, r, w, d, seg, paint, a0 = 0, a1 = Math.PI * 2) { const P = (a, q, zz) => V(x + Math.cos(a) * q, y + Math.sin(a) * q, z + zz), h = d / 2, i0 = r - w / 2, i1 = r + w / 2; for (let i = 0; i < seg; i++) { const a = a0 + ((a1 - a0) * i) / seg, b = a0 + ((a1 - a0) * (i + 1)) / seg; this.quad(P(a, i0, h), P(a, i1, h), P(b, i1, h), P(b, i0, h), paint).quad(P(b, i0, -h), P(b, i1, -h), P(a, i1, -h), P(a, i0, -h), paint).quad(P(a, i1, h), P(a, i1, -h), P(b, i1, -h), P(b, i1, h), paint).quad(P(b, i0, h), P(b, i0, -h), P(a, i0, -h), P(a, i0, h), paint); } return this; }
  // square bar between two points
  beam(x0, y0, z0, x1, y1, z1, w, paint, d = w) { const a = V(x0, y0, z0), b = V(x1, y1, z1), l = a.distanceTo(b), m = new THREE.Matrix4().lookAt(a, b, Math.abs(y1 - y0) > l * 0.98 ? V(0, 0, 1) : V(0, 1, 0)), q = new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).multiply(m); this.stack.push(this.mat.clone().multiply(q)); this.box(-d / 2, -w / 2, -l / 2, d / 2, w / 2, l / 2, paint); this.stack.pop(); return this; }
  // lattice girder in the xy plane
  truss(x0, y0, x1, y1, h, z, w, paint, step = h) { const l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l, nx = -uy, ny = ux, n = Math.max(1, Math.round(l / step)), P = (t, s) => [x0 + ux * l * t + nx * h * s, y0 + uy * l * t + ny * h * s]; const bar = (a, b, k = 1) => this.beam(a[0], a[1], z, b[0], b[1], z, w * k, paint); bar(P(0, 0), P(1, 0), 1.3); bar(P(0, 1), P(1, 1), 1.3); for (let i = 0; i < n; i++) { bar(P(i / n, i % 2), P((i + 1) / n, 1 - (i % 2))); bar(P(i / n, 0), P(i / n, 1), 0.8); } bar(P(1, 0), P(1, 1), 0.8); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 4)); g.computeBoundingSphere(); return g; }
}
export const make = f => { const b = new Build(); f(b); return b.geo(); };
