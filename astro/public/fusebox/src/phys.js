// Rigid bodies: crate shards, litter, machine parts and ragdolls. Purely local; the match never depends on it.
import * as THREE from 'three';
import R from '../vendor/rapier.js';
import { lit } from './gfx.js';
import { Kit } from './models.js';
import { FL, OCC } from './maps.js';

const MAX = 520, MAXG = 160, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), C = new THREE.Color(), rnd = a => (Math.random() * 2 - 1) * a;
const STATIC = 0x0001ffff, DYN = 0x00020007, BODY = 0x0004ffff; // collision groups
export const initPhysics = () => R.init();

export class Phys {
  constructor(gfx) {
    this.g = gfx; this.solid = this.#pool(MAX, 0); this.glow = this.#pool(MAXG, 3); this.dolls = []; this.kin = new Map();
  }
  #pool(n, e) { const g = new Kit().box(1, 1, 1, 0, 0, 0, 0xffffff, { t: 1, e, r: 0.6, b: 0.12 }).geo(), t = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('iTint', t); const m = new THREE.InstancedMesh(g, lit({ inst: true }), n); m.count = 0; m.castShadow = !e; m.receiveShadow = true; m.frustumCulled = false; this.g.scene.add(m); return { m, t, n, list: [] }; }
  reset(w) {
    this.w?.free(); const W = this.w = new R.World({ x: 0, y: -15, z: 0 }); this.kin.clear(); this.solid.list = []; this.glow.list = []; for (const d of this.dolls) this.g.scene.remove(d.root); this.dolls = []; this.W = w.W; this.H = w.H; this.cells = Array(w.W * w.H).fill(null); this.occ = new Uint8Array(w.W * w.H); this.floor = w.floor; const fix = W.createRigidBody(R.RigidBodyDesc.fixed()); this.fix = fix;
    const slab = (x, z, hx, hz) => W.createCollider(R.ColliderDesc.cuboid(hx, 0.5, hz).setTranslation(x, -0.5, z).setCollisionGroups(STATIC).setFriction(0.8), fix); if (!w.floor.includes(FL.PIT)) slab((w.W - 1) / 2, (w.H - 1) / 2, w.W, w.H); else for (let y = 0; y < w.H; y++) { let s = -1; for (let x = 0; x <= w.W; x++) { const solid = x < w.W && w.floor[y * w.W + x] !== FL.PIT; if (solid && s < 0) s = x; if (!solid && s >= 0) { slab((s + x - 1) / 2, y, (x - s) / 2, 0.5); s = -1; } } }
  }
  grid(occ) { for (let i = 0; i < occ.length; i++) { const v = occ[i]; if (v === this.occ[i]) continue; this.occ[i] = v; if (this.cells[i]) { this.w.removeCollider(this.cells[i], true); this.cells[i] = null; } if (v) this.cells[i] = this.w.createCollider(R.ColliderDesc.cuboid(0.47, 0.6, 0.47).setTranslation(i % this.W, 0.4, Math.floor(i / this.W)).setCollisionGroups(STATIC).setFriction(0.5), this.fix); } }
  // sizes in metres, colour as hex; glow pieces keep shining for a while
  chunk(x, y, z, sx, sy, sz, color, vx, vy, vz, glow = 0, life = 7) {
    const pool = glow ? this.glow : this.solid; if (pool.list.length >= pool.n) { const o = pool.list.shift(); this.w.removeRigidBody(o.b); } const v = Math.hypot(vx, vy, vz), b = this.w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(Q.setFromEuler(new THREE.Euler(rnd(3), rnd(3), rnd(3)))).setLinvel(vx, vy, vz).setAngvel({ x: rnd(4 + v), y: rnd(4 + v), z: rnd(4 + v) }).setLinearDamping(0.25).setAngularDamping(0.6));
    this.w.createCollider(R.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setDensity(1).setRestitution(0.25).setFriction(0.75).setCollisionGroups(DYN), b); C.set(color).multiplyScalar(glow ? 1 : 0.6); pool.list.push({ b, s: [sx, sy, sz], c: [C.r, C.g, C.b], g: glow, t: 0, life: life * (0.7 + Math.random() * 0.6) });
  }
  burst(x, z, colors, dx, dz, n = 14, glow = null, power = 1, y0 = 0.1) { for (let i = 0; i < n; i++) { const s = () => 0.07 + Math.random() * 0.17, plank = Math.random() < 0.5; this.chunk(x + rnd(0.3), y0 + Math.random() * 0.6, z + rnd(0.3), plank ? 0.24 + Math.random() * 0.2 : s(), plank ? 0.05 : s(), plank ? 0.11 : s(), colors[(Math.random() * colors.length) | 0], (dx * (2 + Math.random() * 4) + rnd(2.2)) * power, (2 + Math.random() * 4.5) * power, (dz * (2 + Math.random() * 4) + rnd(2.2)) * power); } if (glow != null) for (let i = 0; i < 4; i++) this.chunk(x + rnd(0.2), y0 + 0.4, z + rnd(0.2), 0.06, 0.06, 0.06, glow, dx * 3 + rnd(3), 3 + Math.random() * 4, dz * 3 + rnd(3), 1.6, 5); }
  litter(w, colors) { for (let i = 0, n = 0; i < 300 && n < 26; i++) { const x = 1 + Math.random() * (w.W - 2), z = 1 + Math.random() * (w.H - 2), k = Math.round(z) * w.W + Math.round(x); if (w.occ[k] || w.floor[k] === FL.PIT) continue; n++; const can = Math.random() < 0.5; this.chunk(x, 0.2, z, can ? 0.09 : 0.2, can ? 0.14 : 0.03, can ? 0.09 : 0.15, colors[(Math.random() * colors.length) | 0], 0, 0, 0, 0, 1e6); } }
  // Push everything near a blast; negative power pulls.
  blast(x, z, r, power, up = 0.6) { const push = b => { const t = b.translation(), dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz); if (d > r) return; const k = (power * (1 - d / r)) / (d + 0.25), m = b.mass(); b.applyImpulse({ x: dx * k * m, y: Math.abs(power) * up * (1 - d / r) * m, z: dz * k * m }, true); b.applyTorqueImpulse({ x: rnd(0.02) * m, y: rnd(0.02) * m, z: rnd(0.02) * m }, true); }; for (const p of [this.solid, this.glow]) for (const o of p.list) push(o.b); for (const d of this.dolls) for (const o of d.parts) push(o.b); }
  // Kinematic stand-ins push litter around.
  body(id, x, y, z, hx, hy, hz) { let b = this.kin.get(id); if (!b) { b = this.w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z)); this.w.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setCollisionGroups(BODY), b); this.kin.set(id, b); b.first = 1; } b.seen = true; const t = b.translation(); if (Math.hypot(t.x - x, t.z - z) > 1.5) b.setTranslation({ x, y, z }, true); else b.setNextKinematicTranslation({ x, y, z }); }
  // meshes: { body, head, armL, armR, legL, legR } with world transforms; they become loose limbs tied by ball joints.
  ragdoll(root, parts, v) {
    const doll = { root, parts: [], t: 0 }, mk = (mesh, off, h, mass) => { mesh.updateWorldMatrix(true, false); mesh.matrixWorld.decompose(P, Q, Z); const c = P.clone().add(new THREE.Vector3(...off).applyQuaternion(Q)), b = this.w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(c.x, Math.max(c.y, h[1] + 0.02), c.z).setRotation(Q).setLinvel(v[0] + rnd(0.6), v[1] + rnd(0.6), v[2] + rnd(0.6)).setAngvel({ x: rnd(7), y: rnd(7), z: rnd(7) }).setLinearDamping(0.3).setAngularDamping(1.2)); this.w.createCollider(R.ColliderDesc.cuboid(...h).setDensity(mass).setFriction(0.9).setCollisionGroups(DYN), b); root.attach(mesh); const o = { b, mesh, off: new THREE.Vector3(...off) }; doll.parts.push(o); return b; };
    this.g.scene.add(root); const t = mk(parts.body, [0, 0.16, 0], [0.16, 0.15, 0.1], 2), j = (b, a, c) => this.w.createImpulseJoint(R.JointData.spherical({ x: a[0], y: a[1], z: a[2] }, { x: c[0], y: c[1], z: c[2] }), t, b, true);
    j(mk(parts.head, [0, 0.13, 0], [0.13, 0.12, 0.13], 0.8), [0, 0.18, 0], [0, -0.13, 0]); for (const [m, s] of [[parts.armL, -1], [parts.armR, 1]]) j(mk(m, [0, -0.15, 0], [0.045, 0.13, 0.05], 0.8), [s * 0.2, 0.13, 0], [0, 0.15, 0]); for (const [m, s] of [[parts.legL, -1], [parts.legR, 1]]) j(mk(m, [0, -0.14, 0], [0.05, 0.13, 0.06], 0.9), [s * 0.09, -0.18, 0], [0, 0.14, 0]);
    this.dolls.push(doll); if (this.dolls.length > 8) this.#drop(this.dolls.shift()); return doll;
  }
  #drop(d) { for (const o of d.parts) this.w.removeRigidBody(o.b); this.g.scene.remove(d.root); }
  step(dt, world) {
    if (!this.w) return; for (const [id, b] of this.kin) { if (!b.seen) { this.w.removeRigidBody(b); this.kin.delete(id); } b.seen = false; } this.w.timestep = Math.min(dt, 1 / 30); this.w.step();
    const grav = world.bombs.filter(b => b.k === 2 && b.f < 1.2 && b.air <= 0); for (const g of grav) this.blast(g.x, g.y, 4.2, -9 * dt, -0.25);
    for (const pool of [this.solid, this.glow]) { let n = 0; pool.list = pool.list.filter(o => { const t = o.b.translation(); o.t += dt; const f = this.floor[Math.round(t.z) * this.W + Math.round(t.x)]; if (t.y < 0.25 && f >= FL.U && f <= FL.L) { const d = [[0, -1], [1, 0], [0, 1], [-1, 0]][f - FL.U], v = o.b.linvel(); o.b.setLinvel({ x: v.x + (d[0] * 1.7 - v.x) * 0.2, y: v.y, z: v.z + (d[1] * 1.7 - v.z) * 0.2 }, true); } const k = Math.min(1, (o.life - o.t) * 1.5); if (k <= 0 || t.y < -9) { this.w.removeRigidBody(o.b); return false; } const q = o.b.rotation(); M.compose(P.set(t.x, t.y, t.z), Q.set(q.x, q.y, q.z, q.w), Z.set(o.s[0] * k, o.s[1] * k, o.s[2] * k)); pool.m.setMatrixAt(n, M); pool.t.setXYZW(n, o.c[0], o.c[1], o.c[2], o.g * Math.max(0.05, 1 - o.t / 5)); n++; return true; }); pool.m.count = n; pool.m.instanceMatrix.needsUpdate = true; pool.t.needsUpdate = true; }
    this.dolls = this.dolls.filter(d => { d.t += dt; if (d.t > 7) { this.#drop(d); return false; } for (const o of d.parts) { const t = o.b.translation(), q = o.b.rotation(); o.mesh.quaternion.set(q.x, q.y, q.z, q.w); o.mesh.position.copy(o.off).multiplyScalar(-1).applyQuaternion(o.mesh.quaternion).add(P.set(t.x, t.y, t.z)); } return true; });
  }
}
export { OCC };
