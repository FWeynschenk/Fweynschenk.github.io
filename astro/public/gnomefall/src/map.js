// Campaign map: ten islands joined by bridges, with a winding path of 120 levels.
import * as THREE from 'three';
import { BIOMES, Props } from './biomes.js';
import { bevel, cyl, cottage, gnomeMesh, gnomeTime, mat } from './models.js';
import { detail, grassMesh } from './world.js';
import { KINDS } from './foes.js';
import { TAU, clamp, lerp, rng, smooth } from './util.js';

export const PER = 12, STEP = 39, GAP = 2.8, RX = 11, RZ = 17.1;
const midZ = b => -(b * STEP + 15.4);
export const nodeAt = n => { const b = Math.floor(n / PER), i = n - b * PER; return new THREE.Vector3(4.9 * Math.sin(n * 0.93 + 0.4) * (i === PER - 1 ? 0.35 : 1), 0, -(b * STEP + i * GAP)); };
const wob = (a, s) => 1 + 0.05 * Math.sin(a * 3 + s) + 0.035 * Math.sin(a * 7 + s * 2) + 0.02 * Math.sin(a * 13 + s);
const rim = (a, s, k = 1) => { const c = Math.cos(a), q = Math.sin(a), w = wob(a, s) * k; return [Math.sign(c) * Math.abs(c) ** 0.72 * RX * w, Math.sign(q) * Math.abs(q) ** 0.72 * RZ * w]; };

export class CampMap {
  constructor(gfx) {
    this.gfx = gfx; this.group = new THREE.Group(); gfx.scene.add(this.group); this.nodes = Array.from({ length: BIOMES.length * PER }, (_, n) => nodeAt(n)); this.z = 0; this.v = 0; this.t = 0;
    const start = new THREE.Vector3(-5.7, 0, -3), end = this.nodes.at(-1).clone().add(new THREE.Vector3(0, 0, -2)); this.curve = new THREE.CatmullRomCurve3([start, new THREE.Vector3(-3.2, 0, -0.6), ...this.nodes, end], false, 'centripetal'); this.curve.arcLengthDivisions = 2400;
    const n = Math.round(this.curve.getLength() / 0.5); this.path = this.curve.getSpacedPoints(n); this.#islands(); this.#road(); this.#gnomes();
  }
  biomeAt = z => clamp((-z - 15.4) / STEP, 0, BIOMES.length - 1);
  far(x, z) { let d = 1e9; for (const p of this.path) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) d = q; } return Math.sqrt(d); }
  #slab(rx, rz, depth, s, round = false) {
    const n = 64, rows = 7, V = [], C = [], I = [], T = [0, 0, 0], TI = [], at = (a, k) => { if (!round) return rim(a, s, k); const w = wob(a, s) * k; return [Math.cos(a) * rx * w, Math.sin(a) * rz * w]; };
    for (let k = 0; k <= rows; k++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, t = k / rows, [x, z] = at(a, (1 - t ** 1.7) * (1 - 0.07 * Math.sin(k * 2.3 + i * 1.3)) + 0.01); V.push(x, -0.15 - t * depth * (0.8 + 0.3 * Math.sin(a * 4 + s)), z); const d = 0.68 - t * 0.28; C.push(d, d * 0.78, d * 0.62); if (!k) { const [u, v] = at(a, 1.015); T.push(u, 0, v, u, -0.35, v); } }
    for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    for (let i = 0; i < n; i++) { const a = 1 + i * 2, b = a + 2; TI.push(0, b, a, a, b, a + 1, b, b + 1, a + 1); }
    const geo = (v, i, c) => { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); g = g.toNonIndexed(); g.computeVertexNormals(); return g; }; return [geo(V, I, C), geo(T, TI)];
  }
  #islands() {
    BIOMES.forEach((B, b) => {
      const r = rng(77 + b * 31), g = new THREE.Group(), cz = midZ(b), { rock = [1, 1, 1], moss: [mossC, k] = [[0.2, 0.31, 0.055], 0.62] } = B; g.position.z = cz;
      const rockM = detail(new THREE.MeshStandardMaterial({ color: new THREE.Color(...rock), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), { scale: 0.09, bump: 2.4, amount: 0.8, moss: k * 0.6, mossC }), turfM = detail(new THREE.MeshStandardMaterial({ color: B.turf, roughness: 1, side: THREE.DoubleSide }), { scale: 0.09, bump: 1.6, amount: 0.75 });
      const put = (geos, x, y, z, to = g) => geos.forEach((q, i) => { const e = new THREE.Mesh(q, i ? turfM : rockM); e.position.set(x, y, z); e.receiveShadow = true; e.castShadow = !i; to.add(e); }); put(this.#slab(RX, RZ, 12, b * 1.7), 0, 0, 0);
      const P = new Props(r), spots = []; let tries = 0; const free = (x, z, d) => this.far(x, z + cz) > d && !spots.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.25);
      while (spots.length < 74 && tries++ < 700) { const a = r() * TAU, [ex, ez] = rim(a, b * 1.7, 0.93 * Math.sqrt(r())); if (!free(ex, ez, 1.75)) continue; spots.push([ex, ez]); P.add(B.props[Math.floor(r() * B.props.length)], ex, 0, ez, 0.85 + r() * 0.5); }
      const boss = this.nodes[b * PER + PER - 1], side = boss.x > 0 ? -1 : 1; this.#castle(P, boss.x + side * 4.6, boss.z - cz - 0.4, B.ui); g.add(...P.bake());
      if (!b) { const c = cottage(); c.scale.setScalar(0.95); c.position.set(-6.4, 0, 9.6); c.rotation.y = 0.5; g.add(c); }
      const [g0, g1, gS, gL, gH] = B.grass, F = B.flowers, G = [], C = [], col = new THREE.Color(); for (let i = 0; i < 5200 * (B.thin || 1); i++) { const a = r() * TAU, [x, z] = rim(a, b * 1.7, 0.98 * Math.sqrt(r())); if (this.near(x, z + cz) < 0.95) continue; const t = r() * TAU, w = 0.06, h = (0.18 + r() * 0.24) * gH; col.setHSL(g0 + r() * g1, gS, gL + r() * 0.14); if (r() < 0.05) col.setHex(F[Math.floor(r() * F.length)]).multiplyScalar(0.85); G.push(x - Math.cos(t) * w, 0, z - Math.sin(t) * w, x + Math.cos(t) * w, 0, z + Math.sin(t) * w, x + (r() - 0.5) * 0.25, h, z + (r() - 0.5) * 0.25); for (const q of [0.5, 0.5, 1.35]) C.push(col.r * q, col.g * q, col.b * q); }
      g.add(grassMesh(G, C));
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const R = 2.2 + r() * 2.6, x = s * (17 + r() * 9), y = -3 - r() * 5, z = (i - 0.5) * 17 + (r() - 0.5) * 8, q = new THREE.Group(), S = new Props(r); q.position.set(x, y, z); put(this.#slab(R, R, R * 1.7, r() * 9, true), 0, 0, 0, q); for (let j = 0; j < 3 + R; j++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.7; S.add(B.props[j % B.props.length], Math.cos(a) * d, 0, Math.sin(a) * d); } q.add(...S.bake(false)); g.add(q); }
      this.group.add(g);
    });
  }
  // Distance to the path, using only nearby samples.
  near(x, z) { let d = 1e9; for (const p of this.path) { if (Math.abs(p.z - z) > 1.2) continue; const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) d = q; } return Math.sqrt(d); }
  #castle(P, x, z, color) {
    P.m.makeTranslation(x, 0, z); const wall = 0xe9dfcc, C = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n); P.put(new THREE.BoxGeometry(2.6, 1.7, 2.0), wall, 0, 0.85, 0); P.put(new THREE.BoxGeometry(0.8, 1.05, 0.1), 0x4a2f1c, 0, 0.52, 1.02); P.put(C(0.62, 0.68, 3.4), wall, 0, 1.7, -0.5); P.put(new THREE.ConeGeometry(0.9, 1.5, 14), color, 0, 4.1, -0.5);
    for (const s of [-1, 1]) { P.put(C(0.46, 0.5, 2.5), wall, s * 1.35, 1.25, 0.75); P.put(new THREE.ConeGeometry(0.68, 1.15, 14), color, s * 1.35, 3.05, 0.75); P.put(new THREE.BoxGeometry(0.16, 0.34, 0.06), 0xffd27a, s * 1.35, 1.7, 1.24, { glow: true }); } for (let i = 0; i < 5; i++) P.put(new THREE.BoxGeometry(0.3, 0.26, 0.3), wall, -1 + i * 0.5, 1.83, 0.86);
    P.put(new THREE.BoxGeometry(0.22, 0.42, 0.06), 0xffd27a, 0, 2.6, 0.14, { glow: true }); P.put(C(0.03, 0.03, 1, 6), 0x3a2a1a, 0, 5.2, -0.5); P.put(new THREE.BoxGeometry(0.7, 0.4, 0.03), 0xffd04a, 0.36, 5.45, -0.5);
  }
  #road() {
    const r = rng(5), M = new THREE.Matrix4(), c = new THREE.Color(), stones = [], planks = []; this.path.forEach((p, i) => { const q = this.path[Math.min(i + 1, this.path.length - 1)], o = this.path[Math.max(i - 1, 0)], yaw = Math.atan2(q.x - o.x, q.z - o.z), b = clamp(Math.floor((-p.z + 4) / STEP), 0, BIOMES.length - 1), cz = midZ(b), gap = Math.abs(p.z - cz) > RZ - 0.7 && i > 20; (gap ? planks : stones).push([p, yaw, b, r()]); });
    const stoneM = detail(new THREE.MeshStandardMaterial({ roughness: 0.86 }), { scale: 0.21, bump: 1, moss: 0.3 }), S = new THREE.InstancedMesh(bevel(0.62, 0.22, 0.46, 0.06), stoneM, stones.length * 2), W = new THREE.InstancedMesh(bevel(1.7, 0.12, 0.42, 0.04), mat(0x9a6a3a, 0.85), planks.length), R = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.56, 6), mat(0xe2c48e, 0.9), planks.length * 2);
    stones.forEach(([p, yaw, b, v], i) => { for (const s of [0, 1]) { M.makeRotationY(yaw + (v - 0.5) * 0.2).setPosition(p.x + Math.cos(yaw) * (s - 0.5) * 0.66, 0.02 + v * 0.05, p.z - Math.sin(yaw) * (s - 0.5) * 0.66); S.setMatrixAt(i * 2 + s, M); const k = BIOMES[b].stone || [1, 1, 1], w = 0.84 + ((v * 7 + s * 0.37) % 1) * 0.22; S.setColorAt(i * 2 + s, c.setRGB(0.92 * w * k[0], 0.78 * w * k[1], 0.58 * w * k[2])); } });
    planks.forEach(([p, yaw, , v], i) => { const near = Math.abs(((-p.z + 4) % STEP) - 2), dip = -0.12 * Math.max(0, 1 - near / 3); M.makeRotationY(yaw).setPosition(p.x, 0.06 + dip + v * 0.03, p.z); W.setMatrixAt(i, M); for (const s of [-1, 1]) { M.makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationY(yaw)).setPosition(p.x + Math.cos(yaw) * s * 0.84, 0.62 + dip, p.z - Math.sin(yaw) * s * 0.84); R.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), M); } });
    const D = new THREE.InstancedMesh(cyl(1, 1.08, 0.3, 32), mat(0xfff6e4, 0.6), this.nodes.length); this.nodes.forEach((p, i) => { const k = i % PER === PER - 1 ? 1.32 : 0.98; M.makeScale(k, 1, k).setPosition(p.x, 0.12, p.z); D.setMatrixAt(i, M); D.setColorAt(i, c.set(BIOMES[Math.floor(i / PER)].ui).lerp(new THREE.Color(0xffffff), 0.35)); });
    for (const m of [S, W, R, D]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); }
  }
  #gnomes() {
    const r = rng(9), m = this.mesh = gnomeMesh(90), a = m.at, c = new THREE.Color(); this.group.add(m); this.crew = [];
    BIOMES.forEach((B, b) => {
      const kinds = [...(B.foes.length ? B.foes.map(f => f[1]) : ['iron', 'wizard', 'ghost', 'stone']), 'gnome', 'gnome']; for (const k of kinds) { let x, z, n = 0; do { const [u, v] = rim(r() * TAU, b * 1.7, 0.75 * Math.sqrt(r())); x = u; z = v + midZ(b); } while (n++ < 60 && (this.near(x, z) < 1.5 || Math.abs(x) > 8)); this.crew.push({ k, x, z, r: 0.35 + r() * 0.3, p: r() * TAU, v: 0.5 + r() * 0.5 }); }
      const q = this.nodes[b * PER + PER - 1]; this.crew.push({ k: B.boss, x: q.x + (q.x > 0 ? 1 : -1) * 2.7, z: q.z + 0.2, r: 0, p: 0, v: 1, s: 0.72 });
    });
    m.count = this.crew.length; this.crew.forEach((g, i) => { m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(g.x, 0.5, g.z)); const K = KINDS[g.k]; a.iB.setXYZW(i, 0, 0, (K.bits || 0) | (K.block ? 4 : 0), 0); c.set(K.hat); a.iHat.setXYZ(i, c.r, c.g, c.b); c.set(K.coat || [0x2b6f8f, 0x4f7f3a, 0x8a5a2c, 0x7a3a5a][i % 4]); a.iCoat.setXYZ(i, c.r, c.g, c.b); });
  }
  show(on) { this.group.visible = on; if (on) this.v = 0; }
  // Camera distance and centre. Returns values for the camera rig.
  view(w, h, fov) { const t = Math.tan(fov * Math.PI / 360), need = w < 700 || h > w ? 7.1 : 13.5; const d = clamp(need / (t * w / h), h < 560 ? 30 : 40, 82); this.px = h / (2 * t * d); return { c: new THREE.Vector3(0, 0.5, this.z), d, az: 0, pt: w < 700 || h > w ? 1.02 : 0.92 }; }
  limits = [-1, -(BIOMES.length * STEP - 12)];
  move(dz) { this.z = clamp(this.z + dz, this.limits[1], this.limits[0]); }
  update(dt) {
    this.t += dt; if (this.goal !== undefined && this.goal !== null) { this.z = lerp(this.z, this.goal, 1 - Math.exp(-6 * dt)); if (Math.abs(this.z - this.goal) < 0.05) this.goal = null; } else if (!this.held && Math.abs(this.v) > 0.01) { this.move(this.v * dt); this.v *= Math.exp(-3.4 * dt); }
    const f = this.biomeAt(this.z), i = Math.floor(f), k = smooth(0.3, 0.7, f - i); this.gfx.mood(BIOMES[i].mood, BIOMES[Math.min(i + 1, BIOMES.length - 1)].mood, k); this.gfx.aimSun(0, 0, this.z - 2);
    gnomeTime.value = this.t; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), a = this.mesh.at; this.crew.forEach((g, n) => { if (Math.abs(g.z - this.z) > 45) return; const s = KINDS[g.k].scale * (g.s || 0.95), t = this.t * g.v + g.p, x = g.x + Math.cos(t) * g.r, z = g.z + Math.sin(t) * g.r; this.mesh.setMatrixAt(n, M.compose(P.set(x, 0.56 * s, z), Q.setFromAxisAngle(Y, g.r ? -t : Math.sin(this.t * 0.6) * 0.3), S.setScalar(s))); a.iA.setXYZW(n, g.r ? this.t * 7 + g.p : 0.3 * Math.sin(this.t * 2), 0, 0, 0); }); this.mesh.instanceMatrix.needsUpdate = true; a.iA.needsUpdate = true;
  }
}
