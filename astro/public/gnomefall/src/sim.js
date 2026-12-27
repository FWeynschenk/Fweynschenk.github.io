// Physics simulation: gnomes, towers and spells. Nothing has health; gnomes only leave by falling or arriving.
import * as THREE from 'three';
import { World, HALF, PAD_OFF, FEET } from './world.js';
import { shared, CLOUD_TOP } from './gfx.js';
import { gnomeMesh, gnomeTime, build, mesh, mat, MAXG } from './models.js';
import { premult, SMOKE, GLOW, STREAK } from './fx.js';
import { POWER } from './cards.js';
import { KINDS, BIT } from './foes.js';
import { sfx, fall as fallSound } from './audio.js';
import { clamp, damp, lerp, rand, pick, smooth, rng, TAU } from './util.js';

const WALK = 0, DOWN = 1, RISE = 2, FALL = 3, FLOAT = 4, DIG = 5;
const SOLID = 0x7fffffff, GHOST = 0x7fff8000; // collision groups; the road alone is member 0x8000
const ICE = 0, TAR = 1, WET = 2, FIRE = 3; // ground patches
const COATS = [0x2b6f8f, 0x4f7f3a, 0x8a5a2c, 0x35558a, 0x9a6a1f, 0x3b7f78].map(c => new THREE.Color(c));
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), P = v3(), S = v3(), UP = v3(0, 1, 0);

export class Sim {
  // opt: half, pads (road), massK, speedK, gim (daily gimmick id), haz (biome hazard), biome, kit
  constructor(gfx, fx, R, seed, hooks, opt = {}) {
    Object.assign(this, { gfx, fx, R, hooks, opt });
    this.phys = new R.World({ x: 0, y: -22, z: 0 });
    this.root = new THREE.Group(); gfx.scene.add(this.root); this.world = new World(seed, this.phys, R, opt); this.root.add(this.world.group);
    this.g = []; this.act = []; this.props = []; this.queue = []; this.towers = []; this.t = 0; this.perk = {};
    this.mesh = gnomeMesh(); this.root.add(this.mesh);
    this.balloons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 18, 14), new THREE.MeshStandardMaterial({ color: 0xf0567a, roughness: 0.2 }), 40); this.balloons.castShadow = true; this.balloons.frustumCulled = false; this.balloons.count = 0; this.root.add(this.balloons);
    this.tilt = 0; this.tiltDir = v3(1, 0, 0); this.moon = 0; this.shake = 0; this.hole = null; this.traps = []; this.over = 1; this.drum = 0; this.wt = 0; this.born = []; this.ropes = []; this.src = ''; this.live = false;
    this.lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 6), mat(0xd9b98a, 0.9), 60); this.lines.frustumCulled = false; this.lines.castShadow = true; this.lines.count = 0; this.root.add(this.lines); this.#hazard(seed);
  }
  show(on) { this.root.visible = on; }
  dispose() {
    for (const a of this.act) a.end?.(); this.act.length = 0; for (const p of this.props) p.o.removeFromParent(); for (const t of this.towers) t.m.group.removeFromParent();
    this.world.dispose(); this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.balloons.removeFromParent(); this.lines.removeFromParent(); this.root.removeFromParent(); shared.ice.value.forEach(v => v.set(0, 0, 0, 0)); this.phys.free();
  }
  force() { return (1 + 0.15 * (this.perk.force || 0)) * (1 + this.drum); }
  beginWave() { this.wt = 0; this.live = true; }
  // Between waves: patches fade, jammed towers recover, wave-long effects end.
  endWave() { this.live = false; this.prism = false; for (const a of this.act) if (a.zone && a.life !== Infinity) a.dead = true; for (const t of this.towers) t.stun = 0; this.over = 1; this.drum = 0; this.moon = 0; }

  /* ---------- Gnomes ---------- */
  // Enters the road; rope teams come as three.
  enter(kind, extra = null) {
    if (!KINDS[kind].trio) return this.spawn(kind, 0.4, undefined, extra); const l = rand(-0.8, 0.8), t = [2.6, 1.5, 0.4].map(s => this.spawn(kind, s, l, extra)).filter(Boolean);
    for (let i = 1; i < t.length; i++) this.ropes.push({ a: t[i - 1], b: t[i], j: this.phys.createImpulseJoint(this.R.JointData.rope(1.7, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), t[i - 1].b, t[i].b, true) }); return t[0];
  }
  spawn(kind, s = 0.4, lat = rand(-1, 1), extra = null) {
    if (this.g.length >= MAXG) return null; const k = KINDS[kind], R = this.R, o = this.opt, p = this.world.at(s, lat), big = o.gim === 'giant' && !k.boss ? 1.45 : o.gim === 'swarm' && !k.boss ? 0.68 : 1, sc = k.scale * big * (kind === 'gnome' ? rand(0.94, 1.06) : 1);
    const mass = k.mass * (o.massK || 1) * (big > 1 ? 2.3 : big < 1 ? 0.5 : 1) * 0.88 ** (this.perk.light || 0), b = this.phys.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y + FEET * sc + 0.03, p.z).lockRotations().setLinearDamping(0.05).setAngularDamping(0.6).setCanSleep(false).setCcdEnabled(!!k.boss));
    const tall = k.totem ? 1.05 * sc : 0, c = this.phys.createCollider(R.ColliderDesc.capsule(0.2 * sc + tall, 0.34 * sc).setTranslation(0, tall, 0).setMass(mass).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0.18).setCollisionGroups(k.ghost ? GHOST : SOLID), b), yaw = Math.atan2(p.t.x, p.t.z);
    b.setRotation(Q.setFromAxisAngle(UP, yaw), true);
    const g = { kind, k, b, c, mass, sc, s, lane: k.boss ? 0 : clamp(lat, -1.2, 1.2), st: WALK, t: 0, w: 0, age: 0, phase: rand(TAU), yaw, flail: 0, sq: 0, bx: 0, bz: 0, flash: 0, hat: true, coat: k.coat ? new THREE.Color(k.coat) : pick(COATS), hatC: new THREE.Color(k.hat), speed: k.speed * (o.speedK || 1) * rand(0.93, 1.07), balloon: k.balloon || 0, block: Math.max(k.block || 0, extra?.shield ? 1 : 0), bcd: 0, bits: (k.bits || 0) | (o.gim === 'powder' && !k.boss ? BIT.barrel : 0), boom: k.boom || (o.gim === 'powder' && !k.boss), chill: 0, tar: 0, dizzy: 0, light: false, x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, ground: true, lx: p.x, lz: p.z, stomp: k.stomp, rb: k.reblock, call: k.calls, cd: 0, stuck: 0, wet: 0, burn: 0, frozen: 0, fcd: 0, shell: k.shell || 0, ab: k.forge || k.flood || k.reshell || k.scorch || k.bolt || k.phase || 0, hop: rand(0.2, 0.9), r0: rand(TAU), seen: {}, digAt: k.redig ? 0 : rand(0.18, 0.34) * this.world.len, rd: k.redig ? 3 : 0 };
    this.g.push(g); return g;
  }
  // Every push goes through here. type decides resistance; wobble makes later pushes stronger.
  push(g, x, y, z, w = 0.12, type = 'impact') {
    if (g.dead || (g.st === FALL && g.y < g.ry - 4)) return; if (g.st === DIG) { if (type !== 'blast' && type !== 'launch') return; this.#surface(g); }
    if (g.k.stone && type === 'blast' && this.res(g, 'blast') > 1) { this.eff(g, 'blast', 2); this.#crumble(g); }
    const el = this.mult(g, type); this.eff(g, type, el); if (el <= 0) return; if (g.block > 0 && type !== 'wind') { this.guard(g); return; }
    if (type === 'blast' && g.balloon > 0) this.#pop(g); if (type === 'wind') g.windy = this.t + 0.12;
    const m = g.mass * (g.light ? 0.5 : 1), k = this.force() * (1 + g.w) * el * (g.shell > 0 && type !== 'fire' ? 0.4 : 1) * (this.moon > 0 ? 1.15 : 1) * (g.chill > 0 ? Math.max(this.res(g, 'frost'), 1) : 1) * (g.frozen > 0 ? 1.5 : 1) * (g.wet > 0 && this.opt.kit === 'storm' ? 1.4 : 1) * (g.chill > 0 && this.opt.kit === 'frost' ? 1.5 : 1) * (m > 1 ? m ** 0.42 : 1); if (k <= 0) return;
    g.b.applyImpulse({ x: x * k, y: y * k, z: z * k }, true); g.w = Math.min(g.w + w * (g.k.boss ? 1.5 : 1), 4); g.flash = Math.max(g.flash, 0.7);
    if (g.shell > 0 && type !== 'wind' && g.bcd <= 0) { g.bcd = 0.3; if (--g.shell <= 0) this.#melt(g); else sfx('block'); }
    if (Math.hypot(x, y, z) * k / m > 2.6) this.topple(g);
  }
  // Jets lose force on a gnome they have pushed for more than 6 s in total, so none can be held forever.
  tire(g, h) { g.jet = (g.jet || 0) + h; return g.jet > 6 ? Math.max(0.15, 1 - (g.jet - 6) * 0.4) : 1; }
  // Counters. src is what is acting right now: tower, trap, spell or nothing.
  res(g, type) { const v = g.k.res?.[type] ?? 1; return this.prism ? Math.max(v, 1) : v; }
  mult(g, type) { let k = this.res(g, type); const by = g.k.by?.[this.src]; if (by !== undefined) k *= this.prism ? Math.max(by, 1) : by; if (this.src === 'spell' && g.warded > this.t && !g.k.ward && !this.prism) k *= 0.4; return k; }
  // Shows a counter once per gnome and force.
  eff(g, type, k) { if (!this.src || g.seen[type] || (k > 0.71 && k < 1.4)) return; g.seen[type] = 1; this.hooks.eff?.(g, k >= 1.4 ? 1 : k > 0 ? 0 : -1); }
  #melt(g) { g.shell = 0; sfx('crack'); this.fx.burst(12, g, (x, y, z) => ({ vx: x * 5, vy: Math.abs(y) * 5 + 1, vz: z * 5, size: rand(0.08, 0.16), life: 0.9, color: [0.9, 1.6, 1.9], type: 3, g: 12, spin: 6 })); }
  #crumble(g) { const o = g.k; g.k = { ...KINDS.gnome, pts: o.pts }; g.mass = 1.3; g.c.setMass(1.3); g.coat = pick(COATS); g.hatC = new THREE.Color(KINDS.gnome.hat); g.speed *= 1.35; sfx('crack'); this.fx.burst(16, g, (x, y, z) => ({ vx: x * 6, vy: Math.abs(y) * 6 + 2, vz: z * 6, size: rand(0.12, 0.26), life: 1.1, color: [0.55, 0.53, 0.5], type: 3, g: 14, spin: 6 })); }
  burn(g, t) {
    if (g.dead || g.st === FALL || g.st === DIG) return; const k = this.mult(g, 'fire'); this.eff(g, 'fire', k); if (k <= 0) return;
    if (g.wet > 0) { g.wet = 0; this.#steam(g); return; } if (g.shell > 0) this.#melt(g); g.chill = g.frozen = 0; g.burn = Math.max(g.burn, t * Math.min(k, 1.5) * (this.perk.flint ? 1.6 : 1)); if (g.tar > 0) this.ignite(g); if (g.boom) { g.fuse = rand(0.25, 0.5); g.boom = false; }
  }
  soak(g, t = 6) { if (g.dead || g.st === FALL || g.st === DIG) return; if (g.burn > 0 || (g.k.el === 'fire' && !g.out)) { this.#steam(g); g.burn = 0; if (!g.k.boss) g.out = true; } delete g.lit; g.tar = 0; g.wet = Math.max(g.wet, t * (this.perk.wet ? 2 : 1)); }
  #steam(g) { sfx('hiss'); this.fx.burst(6, { x: g.x, y: g.y + 0.6 * g.sc, z: g.z }, (x, y, z) => ({ vx: x * 1.4, vy: Math.abs(y) * 2 + 1, vz: z * 1.4, size: 0.25, grow: 0.7, life: 0.9, color: [0.95, 0.97, 1], a: 0.5, drag: 2 })); }
  // Chill. Wet gnomes freeze solid, but not twice in a row.
  freeze(g, t) {
    if (g.dead || g.st === FALL || g.st === DIG) return; const k = this.mult(g, 'frost'); this.eff(g, 'frost', k); if (k <= 0) return; g.burn = 0; g.chill = Math.max(g.chill, t);
    if (g.wet > 0 && g.fcd <= 0) { g.frozen = g.k.boss ? 1.2 : 2.6; g.fcd = g.k.boss ? 5 : 4.5; if (g.k.el !== 'water') g.wet = 0; sfx('freeze'); this.fx.burst(8, g, (x, y, z) => ({ vx: x * 3, vy: Math.abs(y) * 3, vz: z * 3, size: 0.09, life: 0.8, color: [1.5, 2.6, 3], type: GLOW, add: 1 })); }
  }
  bolt(a, b) {
    const n = 16, d = [b.x - a.x, b.y + 0.3 - a.y, b.z - a.z]; let ox = 0, oy = 0, oz = 0; for (let i = 0; i <= n; i++) { const k = i / n, w = Math.sin(k * Math.PI) * 0.35; ox = ox * 0.6 + rand(-w, w); oy = oy * 0.6 + rand(-w, w); oz = oz * 0.6 + rand(-w, w); for (const [s, c, l] of [[0.34, [1.2, 2.2, 6], 0.16], [0.12, [7, 9, 12], 0.22]]) this.fx.emit({ x: a.x + d[0] * k + ox, y: a.y + d[1] * k + oy, z: a.z + d[2] * k + oz, size: s, life: l, color: c, type: GLOW, add: 1, drag: 0 }); }
  }
  // Knocks one gnome down, then jumps on. any: also to dry gnomes.
  zap(g, J, n, any = false, from = null, hit = new Set()) {
    hit.add(g); this.bolt(from || { x: g.x, y: g.y + 11, z: g.z }, g); sfx('zap'); if (this.mult(g, 'spark') <= 0) return this.eff(g, 'spark', 0);
    const q = Math.sign(g.near?.lat || rand(-1, 1)) || 1, r = this.world.right[g.near?.i ?? 0]; this.push(g, r.x * q * J * 0.8, J * 0.55, r.z * q * J * 0.8, 0.25, 'spark'); this.fx.sparks(g, 6, 0.7, [2, 4, 9]); const src = this.src, p = { x: g.x, y: g.y + 0.3, z: g.z }; let t = 0.07;
    if (n > 0) this.act.push({ src, step: h => { if ((t -= h) > 0) return true; let b = null, d = any ? 5.5 : 5; for (const o of this.g) { if (o.dead || hit.has(o) || o.st === FALL || o.st === DIG || !(any || o.wet > 0 || o.k.iron)) continue; const q = Math.hypot(o.x - p.x, o.z - p.z); if (q < d) { d = q; b = o; } } if (b) this.zap(b, J * 0.92, n - 1, any, p, hit); return false; } });
  }
  #dig(g) { g.st = DIG; g.t = 0; g.dug = g.s; g.burn = g.chill = g.frozen = g.tar = 0; g.c.setCollisionGroups(0); g.b.setGravityScale(0, true); this.fx.dust(g, 12, 1.2 * g.sc); sfx('crack'); }
  #surface(g) { const c = this.world.at(g.s, g.lane), y = c.y + FEET * g.sc + 0.1; g.st = WALK; g.age = 0; g.digAt = 1e9; g.rd = g.k.redig || 0; g.c.setCollisionGroups(SOLID); g.b.setGravityScale(1, true); g.b.setTranslation({ x: c.x, y, z: c.z }, true); g.b.setLinvel({ x: 0, y: 3, z: 0 }, true); g.x = c.x; g.y = y; g.z = c.z; g.vx = g.vz = 0; g.vy = 3; this.fx.dust(c, 14, 1.3 * g.sc); sfx('stomp'); }
  guard(g) { if (g.bcd > 0) return; g.block--; g.bcd = 0.35; g.flash = 1; g.sq = 0.2; sfx('block'); this.fx.sparks({ x: g.x, y: g.y + 0.3, z: g.z }, 6, 0.6, [2, 3, 5]); this.fx.ring(g, 1.6 * g.sc, 0x9fd0ff, 0.3); }
  #pop(g) { g.balloon = 0; sfx('pop'); this.fx.burst(10, { x: g.x, y: g.y + 1.6 * g.sc, z: g.z }, (x, y, z) => ({ vx: x * 5, vy: y * 5, vz: z * 5, size: 0.1, life: 0.5, color: [1.8, 0.4, 0.6], type: 3, g: 9 })); }
  topple(g, hard = 1) {
    if (g.dead || g.st === FALL || g.st === FLOAT) return; if (g.st === DIG) this.#surface(g); if (g.k.totem) return this.#split(g);
    if (g.st !== DOWN) {
      g.b.lockRotations(false, true); const j = 2.4 * g.mass * g.sc * g.sc * 0.12; g.b.applyTorqueImpulse({ x: rand(-j, j), y: rand(-j, j) * 0.4, z: rand(-j, j) }, true);
      if (g.boom) { g.fuse = rand(0.12, 0.35); g.boom = false; }
      if (g.hat && !g.k.boss && g.kind !== 'iron' && hard > 1.6 && Math.random() < 0.35) { g.hat = false; this.fx.hat(g, { x: g.vx, y: g.vy, z: g.vz }, g.hatC, g.sc); }
    } g.st = DOWN; g.t = 0;
  }
  #split(g) { const v = g.b.linvel(), q = { chill: g.chill, tar: g.tar, w: g.w, light: g.light }; for (let i = 0; i < 3; i++) this.born.push({ x: g.x, y: g.y + i * 1.05 * g.sc, z: g.z, s: g.s, v, q }); this.#remove(g); sfx('crack'); }
  lighten(g) { if (g.light || g.dead) return; g.light = true; g.c.setMass(g.mass * 0.5); this.fx.burst(5, g, (x, y, z) => ({ vx: x * 2, vy: Math.abs(y) * 2 + 1, vz: z * 2, size: 0.12, life: 0.9, color: [1.6, 1.5, 1.3], type: 3, g: 1 })); }
  // Ignites one tarred gnome; the blast ignites its tarred neighbours.
  ignite(g, d = rand(0.05, 0.16)) { if (g.dead || g.tar <= 0 || g.lit || g.wet > 0) return false; g.lit = d; return true; }
  zoneAt(x, z) { let r = 0; for (const v of shared.ice.value) if (v.w % 2 > 0.3 && (v.x - x) ** 2 + (v.y - z) ** 2 < v.z * v.z) r |= 1 << (v.w >> 1); return r; }
  #gnome(g, h) {
    const { world: W, fx } = this, p = g.b.translation(), v = g.b.linvel(), dv = Math.hypot(v.x - g.vx, g.k.pogo ? 0 : v.y - g.vy, v.z - g.vz);
    g.x = p.x; g.y = p.y; g.z = p.z; g.age += h; g.cd -= h; g.bcd -= h; g.wet -= h; g.burn -= h; g.frozen -= h; g.fcd -= h; const K = g.k; if (K.el === 'water') g.wet = Math.max(g.wet, 1);
    if (g.st === DIG) {
      g.t += h; g.s += g.speed * 1.15 * (this.wt > 26 ? 2.4 : this.wt > 20 ? 1.5 : 1) * h; const c = W.at(g.s, g.lane), y = c.y - 0.62 * g.sc; g.b.setTranslation({ x: c.x, y, z: c.z }, true); g.b.setLinvel({ x: 0, y: 0, z: 0 }, true); g.x = c.x; g.y = y; g.z = c.z; g.vx = g.vy = g.vz = 0; g.ry = c.y; g.near = W.near(c.x, c.z, g.s); g.ground = false; g.b.setRotation(Q.setFromAxisAngle(UP, g.yaw = Math.atan2(c.t.x, c.t.z)), true);
      if (Math.random() < h * 34) fx.emit({ x: c.x + rand(-0.3, 0.3) * g.sc, y: c.y + 0.08, z: c.z + rand(-0.3, 0.3) * g.sc, vx: rand(-1, 1), vy: rand(1, 2.6), vz: rand(-1, 1), size: rand(0.1, 0.24) * g.sc, life: 0.6, color: [0.5, 0.36, 0.22], type: 3, g: 9 });
      if (K.redig ? g.t > 3.2 : g.s > g.dug + W.len * 0.33) this.#surface(g); else if (g.s > W.len - 2) this.#surface(g); return;
    }
    if (K.phase && g.st !== FALL && (g.ab -= h) < 0) { g.ab = K.phase; g.solidK ??= K; g.k = K.ghost ? g.solidK : { ...g.solidK, ghost: true, res: { ...g.solidK.res, impact: 0, launch: 0, magnet: 0, blast: 0.5 } }; g.c.setCollisionGroups(g.k.ghost ? GHOST : SOLID); g.seen = {}; fx.ring(g, 3.4, 0xcfd8ff, 0.5); sfx('poof'); }
    if (g.burn > 0 || (K.el === 'fire' && !g.out)) { if (Math.random() < h * 15) fx.emit({ x: p.x + rand(-0.2, 0.2) * g.sc, y: p.y + rand(0.2, 0.8) * g.sc, z: p.z + rand(-0.2, 0.2) * g.sc, vy: rand(1.2, 2.4), size: rand(0.14, 0.26) * g.sc, life: rand(0.25, 0.5), color: [6, 2.2, 0.4], a: 0.8, type: GLOW, add: 0.9, drag: 1 }); } else if (g.wet > 0 && Math.random() < h * 4) fx.emit({ x: p.x + rand(-0.3, 0.3), y: p.y + 0.3, z: p.z + rand(-0.3, 0.3), size: 0.05, life: 0.5, color: [0.5, 1.2, 1.7], type: GLOW, add: 0.6, g: 9 });
    if (g.st !== FALL) { const z = g.ground ? this.zoneAt(p.x, p.z) : 0; if (z & 1) this.freeze(g, 1.2); else if (this.opt.gim === 'ice' && this.res(g, 'frost') > 0) g.chill = Math.max(g.chill, 0.2); if (z & 2 && K.res?.tar !== 0 && g.wet <= 0) g.tar = 3; if (z & 4) this.soak(g, 4); if (z & 8 && g.burn < 0.4) this.burn(g, 1.4); if (K.el === 'fire' && !g.out && g.tar > 0) this.ignite(g); }
    g.chill -= h; g.tar -= h; g.dizzy -= h; const ice = g.chill > 0 || g.frozen > 0;
    if (g.lit !== undefined && (g.lit -= h) < 0) { delete g.lit; g.tar = 0; this.blast({ x: p.x, y: p.y, z: p.z }, 2.3, 9); if (g.dead) return; }
    const n = W.near(p.x, p.z, g.st === FALL ? -1 : g.st === WALK ? g.s : -1); g.near = n; g.ry = n.y; const foot = FEET * g.sc;
    if (g.st !== FALL && g.st !== FLOAT) { g.s = n.s; g.ground = Math.abs(n.lat) < HALF + 0.15 && p.y - n.y < foot + 0.28 && p.y > n.y - 0.3; if (g.ground) { g.lx = p.x; g.lz = p.z; } }
    const heavy = K.boss ? 1.7 : 3;
    if (dv > heavy && g.age > 0.2 && g.st !== FALL && !(g.windy > this.t) && (g.block > 0 || g.bcd > 0)) { if (g.block > 0) this.guard(g); g.b.setLinvel({ x: v.x * 0.15, y: Math.min(v.y, 1), z: v.z * 0.15 }, true); g.vx = v.x * 0.15; g.vy = Math.min(v.y, 1); g.vz = v.z * 0.15; return; }
    if (dv > heavy && g.age > 0.2 && g.st === WALK && g.shell > 0 && g.bcd <= 0) { g.bcd = 0.4; if (--g.shell <= 0) this.#melt(g); else { sfx('block'); g.b.setLinvel({ x: v.x * 0.4, y: Math.min(v.y, 1), z: v.z * 0.4 }, true); g.vx = v.x * 0.4; g.vy = Math.min(v.y, 1); g.vz = v.z * 0.4; return; } }
    if (dv > heavy && g.age > 0.2 && g.st !== FALL) { g.w = Math.min(g.w + dv * 0.012, 4); g.sq = Math.min(0.45, dv * 0.03); if (dv > 5) g.flash = 0.8; this.topple(g, dv / 6); if (g.dead) return; sfx('thud', clamp(1.5 / g.sc, 0.4, 1.6)); if (dv > 7 && g.cd < 0) { fx.dust(p, 4, 0.8 * g.sc); g.cd = 0.15; } if (K.boss) this.shake = Math.max(this.shake, 0.25); }
    { const f = g.st === DOWN || g.st === RISE ? (ice ? 0.02 : 0.42) : 0; if (f !== g.fr) { g.fr = f; g.c.setFriction(f); } }
    let nx = v.x, ny = v.y, nz = v.z;
    if (g.fuse !== undefined && (g.fuse -= h) < 0) { delete g.fuse; g.bits &= ~BIT.barrel; this.blast({ x: p.x, y: p.y, z: p.z }, 2.9, 8.5); if (g.dead) return; }
    // A gnome that makes no progress for 8 s walks through obstacles for 3 s.
    if (g.slip > 0 && (g.slip -= h) <= 0 && !g.sunk && g.st !== DIG && !g.k.ghost) g.c.setCollisionGroups(SOLID);
    if (g.st === WALK) {
      const c = W.at(g.s); g.rush = (g.rush || 0) - h; g.rally = (g.rally || 0) - h;
      const back = g.dizzy > 0 && g.s > 1.5 ? -0.8 : 1, hot = g.burn > 0, sp = g.speed * (g.frozen > 0 ? 0 : 1) * (hot ? 1.35 : 1) * (g.rush > 0 ? 1.6 : 1) * (g.rally > 0 ? 1.4 : 1) * (g.tar > 0 ? 0.5 : 1) * (this.wt > 26 ? 2.4 : this.wt > 20 ? 1.5 : 1) * back, lat = clamp(((hot ? Math.sin(this.t * 3.6 + g.r0) * (HALF + 0.12) : g.lane) - n.lat) * (hot ? 3 : 1.6), hot ? -3.4 : -1.4, hot ? 3.4 : 1.4) * (g.frozen > 0 ? 0 : 1), a = (g.frozen > 0 ? 0.6 : ice ? 3 : this.tilt > 0 ? 5 : 16) * (K.grip ? 1.9 : 1) * 0.75 ** (this.perk.grip || 0) * (g.stall > 5 ? 4 : 1) * h; if (back < 0 || g.s > (g.top ?? 0) + 1 || g.stall > 8) { if (g.stall > 8 && back > 0) { g.slip = 3; g.c.setCollisionGroups(GHOST); } g.top = g.s; g.stall = 0; } else if (!this.held(g) && g.frozen <= 0) g.stall = (g.stall || 0) + h;
      let dx = c.t.x * sp + c.r.x * lat - v.x, dz = c.t.z * sp + c.r.z * lat - v.z; const l = Math.hypot(dx, dz), m = l > a ? a / l : 1; nx += dx * m; nz += dz * m;
      if (K.pogo && g.ground && (g.hop -= h) < 0 && g.frozen <= 0) { g.hop = K.pogo; ny = 7.4; g.sq = 0.3; } else if (g.ground && ny > 0.6 && !K.pogo) ny = 0.6;
      g.yaw += Math.atan2(Math.sin(Math.atan2(c.t.x * back, c.t.z * back) - g.yaw), Math.cos(Math.atan2(c.t.x * back, c.t.z * back) - g.yaw)) * Math.min(1, h * 9);
      g.b.setRotation(Q.setFromAxisAngle(UP, g.yaw), true); g.phase += h * Math.abs(sp) * 4.2 / g.sc; if (g.dizzy > 0 && Math.random() < h * 7) { const q = this.t * 6 + g.phase; fx.emit({ x: p.x + Math.cos(q) * 0.4, y: p.y + 1.25 * g.sc, z: p.z + Math.sin(q) * 0.4, size: 0.1, life: 0.5, color: [3, 2.4, 0.6], type: 1, add: 1 }); } g.flail = damp(g.flail, ice ? 0.6 : 0, 8, h);
      if (Math.abs(n.lat) > HALF + 0.05) this.topple(g); if (g.dead) return;
      if (g.s > W.len - 0.9) return this.#arrive(g);
      if (g.dead) return;
      if (g.stomp !== undefined && g.s > 3 && (g.stomp -= h) < 0) { g.stomp = K.stomp; g.sq = 0.35; sfx('stomp'); this.shake = 0.7; const e = v3(p.x, n.y, p.z); fx.ring(e, 7, 0xff8a7a, 0.6, 1.8); fx.dust(e, 18, 2); this.gfx.wave(p, 0.7, 0.4); for (const t of this.towers) if (Math.hypot(t.pad.x - p.x, t.pad.z - p.z) < 6.5) t.stun = Math.max(t.stun, 2.5); for (const o of this.g) if (o !== g && Math.hypot(o.x - p.x, o.z - p.z) < 8) o.rush = 2.5; }
      if (g.rb !== undefined && (g.rb -= h) < 0) { g.rb = K.reblock; if (g.block < 3) { g.block++; sfx('block'); } }
      if (g.call !== undefined && g.s > 2 && (g.call -= h) < 0) { g.call = K.calls; for (let i = 0; i < 2; i++) { const e = this.spawn(i ? 'gnome' : pick(['gnome', 'runner', 'shield']), 0.4); if (e) e.rush = 3; } }
      if (g.kind === 'piper') { for (const o of this.g) if (o !== g && !o.dead && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 26) o.rally = 0.25; if (Math.random() < h * 5) fx.emit({ x: p.x, y: p.y + 0.9, z: p.z, vx: rand(-1, 1), vy: 1.6, vz: rand(-1, 1), size: 0.13, life: 0.8, color: [3, 1.5, 0.4], type: 1, add: 1, drag: 0.5 }); }
      if (K.dig && (K.redig ? (g.rd -= h) < 0 && g.s > 2 : g.s > g.digAt) && g.ground && g.s < W.len - 7) return this.#dig(g);
      if (K.ward) { for (const o of this.g) if (!o.dead && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < K.ward ** 2) o.warded = this.t + 0.25; if ((g.wr = (g.wr || 0) - h) < 0) { g.wr = 1.5; fx.ring(v3(p.x, n.y, p.z), K.ward, 0xb48cff, 1.2, 0.7); } }
      if (K.sweeps) { const c0 = v3(p.x, n.y, p.z); if (!g.swept) for (const t of this.traps) if (Math.abs((t.tail ?? t.s) - g.s) < 1.5) { g.swept = true; t.kill(); fx.dust(c0, 12, 1.4); sfx('whoosh'); break; } for (const o of this.act) if (o.zone && o.patch && !o.dead && Math.hypot(o.x - p.x, o.z - p.z) < o.r) { o.dead = true; fx.dust(c0, 8, 1.2); sfx('whoosh'); } }
      if (g.ab > 0 && !K.phase && (g.ab -= h) <= 0) this.#ability(g, n);
      if (K.saps && !g.used) for (const t of this.towers) if (t.stun <= 0 && Math.hypot(t.pad.x - p.x, t.pad.z - p.z) < PAD_OFF + 0.9) { g.used = true; g.bits &= ~BIT.pack; t.stun = 99; sfx('jam'); fx.sparks({ x: t.pad.x, y: t.pad.y + 1.4, z: t.pad.z }, 16, 0.8); fx.ring(t.pad, 2.6, 0xff6a5a, 0.5); this.hooks.jam?.(t); break; }
    } else if (g.st === DOWN) {
      g.t += h; g.flail = damp(g.flail, 1, 14, h); g.rally = (g.rally || 0) - h; const sp = Math.hypot(v.x, v.z), wait = (K.boss ? 1.0 : 0.75) * (g.rally > 0 ? 0.2 : 1) * (1 + 0.4 * (this.perk.daze || 0)) * (ice ? 1.6 : 1);
      if (g.ground && !ice) { const d = Math.exp(-h * 1.5); nx *= d; nz *= d; }
      if (g.t > wait && g.ground && !g.sunk && sp < (ice ? 2.4 : 1.5) && Math.abs(v.y) < 1) { g.st = RISE; g.t = 0; g.downT = 0; const q = g.b.rotation(); g.q0 = new THREE.Quaternion(q.x, q.y, q.z, q.w); g.b.lockRotations(true, true); g.b.setAngvel({ x: 0, y: 0, z: 0 }, true); const c = W.at(g.s); g.yaw = Math.atan2(c.t.x, c.t.z); g.lane = clamp(n.lat, -1.2, 1.2); }
      // Wedged for too long: it drops through the road. Bosses are put back on their feet.
      if ((g.downT = (g.downT || 0) + h) > 7 && !g.sunk) { if (K.boss) { g.downT = 0; g.b.setLinvel({ x: 0, y: 0, z: 0 }, true); const c = W.at(g.s); g.b.setTranslation({ x: c.x, y: c.y + foot + 0.1, z: c.z }, true); } else { g.sunk = true; g.c.setCollisionGroups(0); } }
      // Resting on a pad or wedged: hop off.
      if (!g.ground && Math.hypot(v.x, v.y, v.z) < 1) { if ((g.stuck += h) > 0.5) { g.stuck = 0; const s = Math.sign(n.lat) || 1, r = W.right[n.i]; ny += 4; nx += r.x * s * 3.5; nz += r.z * s * 3.5; } } else g.stuck = 0;
      if (p.y < n.y - 1.5) this.#fell(g);
    } else if (g.st === RISE) {
      g.t += h; const k = smooth(0, 0.35, g.t); g.b.setRotation(Q.copy(g.q0).slerp(Q2.setFromAxisAngle(UP, g.yaw), k), true); g.flail = 1 - k; if (g.t > 0.35) { g.st = WALK; }
      if (Math.abs(n.lat) > HALF + 0.05) this.topple(g);
    } else if (g.st === FLOAT) {
      g.t += h; const c = W.at(g.s), k = 3.4 * h; nx += (clamp(c.x - p.x, -3, 3) - v.x) * k; nz += (clamp(c.z - p.z, -3, 3) - v.z) * k; ny += (clamp(c.y + 2.6 - p.y, -4, 4) - v.y) * k; g.flail = 0.5;
      if ((g.t > 1 && Math.abs(n.lat) < 0.6 && p.y > n.y + 1.6) || g.t > 5) { g.balloon--; g.sunk = false; g.downT = 0; g.c.setCollisionGroups(K.ghost ? GHOST : SOLID); g.b.setGravityScale(1, true); g.b.lockRotations(false, true); g.st = DOWN; g.t = 0; sfx('pop'); fx.burst(10, { x: p.x, y: p.y + 1.4, z: p.z }, (x, y, z) => ({ vx: x * 5, vy: y * 5, vz: z * 5, size: 0.1, life: 0.5, color: [1.8, 0.4, 0.6], type: 3, g: 9 })); }
    } else {
      g.flail = 1; ny = Math.max(ny, -24);
      if (p.y < CLOUD_TOP - 2.5 && !g.puffed) { g.puffed = true; fx.cloudPuff(p.x, p.z, clamp(g.sc, 0.8, 2.6), CLOUD_TOP - 3); sfx('poof'); this.hooks.flight?.(Math.hypot(p.x - g.lx, p.z - g.lz)); }
      if (p.y < -31) { this.#remove(g); return; } g.ft = (g.ft || 0) + h; if (g.ft > 2.5) for (const r of this.ropes) if (!r.cut && (r.a === g || r.b === g)) { r.cut = true; this.phys.removeImpulseJoint(r.j, true); }
    }
    if (g.dead) return;
    { const l = Math.hypot(nx, nz); if (l > 24) { nx *= 24 / l; nz *= 24 / l; } ny = Math.min(ny, 19); }
    if (nx !== v.x || ny !== v.y || nz !== v.z) g.b.setLinvel({ x: nx, y: ny, z: nz }, true);
    g.vx = nx; g.vy = ny + this.phys.gravity.y * h * g.b.gravityScale(); g.vz = nz;
    g.flash = Math.max(0, g.flash - h * 5); g.sq = damp(g.sq, 0, 9, h);
  }
  // Timed powers of smiths and bosses.
  #ability(g, n) {
    const K = g.k, fx = this.fx, p = v3(g.x, n.y, g.z), near = (r, f) => { for (const o of [...this.g]) if (o !== g && !o.dead && o.st !== FALL && o.st !== DIG && Math.hypot(o.x - g.x, o.z - g.z) < r) f(o); }, tower = () => this.towers.filter(t => t.stun <= 0).sort((a, b) => Math.hypot(a.pad.x - g.x, a.pad.z - g.z) - Math.hypot(b.pad.x - g.x, b.pad.z - g.z))[0];
    if (K.forge) { g.ab = K.forge; let b = null, d = 5.5; near(d, o => { const q = Math.hypot(o.x - g.x, o.z - g.z); if (!o.block && !o.k.boss && !o.k.ghost && q < d) { d = q; b = o; } }); if (b) { b.block = 1; sfx('block'); fx.ring(b, 1.8, 0x9fd0ff, 0.4); fx.sparks(b, 6, 0.5); g.sq = 0.2; } }
    else if (K.flood) { g.ab = K.flood; g.sq = 0.3; sfx('splash'); fx.ring(p, 11, 0x6fd0f0, 0.9, 1.8); this.gfx.wave(p, 0.6, 0.4); for (const o of this.g) if (!o.dead) { o.chill = Math.min(o.chill, 0); o.frozen = 0; this.soak(o, 5); } }
    else if (K.reshell) { g.ab = K.reshell; if (g.shell <= 0) { g.shell = K.shell; sfx('freeze'); fx.ring(p, 3.5, 0xa8f0ff, 0.5); } }
    else if (K.scorch) { g.ab = K.scorch; const t = tower(); if (t && g.wet <= 0) { t.stun = 3.5; g.sq = 0.3; sfx('jam'); fx.explode({ x: t.pad.x, y: t.pad.y + 1, z: t.pad.z }, 0.6); this.hooks.jam?.(t); } }
    else if (K.bolt) { g.ab = K.bolt; const t = tower(); if (t) { t.stun = 4; sfx('zap'); this.bolt({ x: t.pad.x, y: t.pad.y + 12, z: t.pad.z }, { x: t.pad.x, y: t.pad.y + 1.2, z: t.pad.z }); this.gfx.flash = 0.25; this.hooks.jam?.(t); } }
  }
  #fell(g) {
    for (const r of this.ropes) if (!r.cut && (r.a === g || r.b === g)) { const o = r.a === g ? r.b : r.a; if (o.dead || o.st === FALL) continue; const dx = g.x - o.x, dz = g.z - o.z, l = Math.hypot(dx, dz) || 1; this.topple(o); if (!o.dead) { o.b.applyImpulse({ x: dx / l * 6 * o.mass, y: 1.5 * o.mass, z: dz / l * 6 * o.mass }, true); o.t = -0.8; } }
    if (g.balloon > 0) { g.st = FLOAT; g.t = 0; g.b.setGravityScale(0, true); g.b.lockRotations(true, true); g.b.setRotation(Q.setFromAxisAngle(UP, g.yaw), true); return; }
    g.st = FALL; const j = 0.5 * g.mass * g.sc * g.sc * 0.3; g.b.applyTorqueImpulse({ x: rand(-j, j), y: 0, z: rand(-j, j) }, true); this.hooks.fell(g);
  }
  sound(chain, g) { fallSound(chain, g.sc); }
  #arrive(g) { this.fx.dust(g, 10, 1.4); this.fx.ring(g, 3, 0xd22b2f, 0.4); sfx('leak'); this.shake = Math.max(this.shake, 0.4); this.#remove(g); this.hooks.leak(g); }
  #remove(g) { g.dead = true; this.phys.removeRigidBody(g.b); }
  blast(p, r, J) {
    if (this.opt.kit === 'pyro') r *= 1.25; for (const g of this.g) if (g.tar > 0 && Math.hypot(g.x - p.x, g.z - p.z) < r + 0.4) this.ignite(g);
    this.fx.explode(p, r / 3.6); sfx('boom'); this.shake = Math.max(this.shake, 0.35 + r * 0.1); this.gfx.ca = Math.max(this.gfx.ca, 0.007);
    this.radial(p, r, J, 0.75, 'blast');
  }
  radial(p, r, J, up = 0.6, type = 'impact') { for (const g of [...this.g]) { if (g.dead) continue; const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, g.y - p.y, dz); if (d > r + 0.3 * g.sc) continue; const k = J * (1 - 0.55 * d / r), l = Math.hypot(dx, dz) || 1; this.push(g, dx / l * k, k * up, dz / l * k, 0.22, type); } for (const o of this.props) { if (o.dead) continue; const q = o.b.translation(), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < r && d > 0.05) o.b.applyImpulse({ x: dx / d * J, y: J * 0.5, z: dz / d * J }, true); } }

  /* ---------- Loose bodies: boulders, cannonballs, dominoes, ducks ---------- */
  prop(o, desc, collider, life, each) { const b = this.phys.createRigidBody(desc), c = this.phys.createCollider(collider.setCollisionGroups(SOLID), b); this.root.add(o); const p = { o, b, c, life, t: 0, each, src: this.src, s0: o.scale.x }; this.props.push(p); return p; }
  #props(h) {
    for (const p of this.props) { p.t += h; const q = p.b.translation(), r = p.b.rotation(); this.src = p.src; p.each?.(p, q, h); p.o.position.set(q.x, q.y, q.z); p.o.quaternion.set(r.x, r.y, r.z, r.w); const k = clamp((p.life - p.t) * 3); p.o.scale.setScalar(Math.max(k, 0.01) * p.s0);
      if (q.y < CLOUD_TOP - 3 && !p.puff) { p.puff = true; this.fx.cloudPuff(q.x, q.z, 1.3, CLOUD_TOP - 3); } if (p.t > p.life || q.y < -34) { p.dead = true; p.o.removeFromParent(); this.phys.removeRigidBody(p.b); } }
    this.props = this.props.filter(p => !p.dead);
  }
  kinematic(x, y, z, collider) { const b = this.phys.createRigidBody(this.R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z)); this.phys.createCollider(collider.setCollisionGroups(SOLID), b); return b; }

  /* ---------- Towers ---------- */
  addTower(pad, card) {
    if (pad.tower) { const t = pad.tower; t.cards.push(card); t.lv = Math.min(t.cards.reduce((a, c) => a + (c.up ? 2 : 1), 0), 3); this.#level(t); return t; }
    const m = build[card.id](), t = { id: card.id, pad, m, cards: [card], lv: card.up ? 2 : 1, cd: 0.5, t: rand(TAU), stun: 0, born: 0, f: pad.fwd, r: v3(pad.fwd.z, 0, -pad.fwd.x) };
    m.group.position.set(pad.x, pad.y, pad.z); m.group.rotation.y = pad.yaw; this.root.add(m.group); pad.tower = t; this.towers.push(t);
    const C = this.R.ColliderDesc; t.block = this.kinematic(pad.x, pad.y + 0.9, pad.z, C.cylinder(0.9, 0.62).setFriction(0));
    const c = pad.road; if (card.id === 'wrecker') t.k = this.kinematic(c.x, c.y + 3, c.z, C.ball(0.92).setRestitution(0.2)); if (card.id === 'spinner') t.k = this.kinematic(pad.x, pad.y + 0.95, pad.z, C.capsule(2.75, 0.25).setTranslation(0, 0, 3.2).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setRestitution(0.3));
    if (card.id === 'frost') { t.ice = this.#zone(c.x, c.z, 3.2); }
    if (card.id === 'pump') t.ice = this.#zone(c.x, c.z, 3.2, Infinity, TAR);
    this.#level(t); this.fx.dust(v3(pad.x, pad.y, pad.z), 14, 1.4); return t;
  }
  #level(t) { t.born = 0; t.badge?.removeFromParent(); const b = t.badge = new THREE.Group(); for (let i = 0; i < t.lv; i++) b.add(mesh(new THREE.OctahedronGeometry(0.13), mat(0xffcf4a, 0.3, 0.6, 0.5), Math.cos(Math.PI / 2 + (i - (t.lv - 1) / 2) * 0.5) * 1.0, 0.16, -Math.sin(Math.PI / 2 + (i - (t.lv - 1) / 2) * 0.5) * 1.0)); t.m.group.add(b); if (t.ice) t.ice.r = 2.7 + t.lv * 0.75; this.fx.ring(v3(t.pad.x, t.pad.y, t.pad.z), 2.4, 0xffdf9a, 0.5); }
  removeTower(t) { t.pad.tower = null; t.m.group.removeFromParent(); this.phys.removeRigidBody(t.block); if (t.k) this.phys.removeRigidBody(t.k); if (t.ice) t.ice.dead = true; this.towers = this.towers.filter(x => x !== t); this.fx.dust(v3(t.pad.x, t.pad.y, t.pad.z), 12, 1.3); }
  #tower(t, h) {
    const p = t.pad, pw = POWER[t.lv - 1], rate = (1 + 0.2 * (this.perk.drill || 0)) * this.over * (this.towers.some(o => o.id === 'metro' && o !== t && o.stun <= 0 && Math.hypot(o.pad.x - p.x, o.pad.z - p.z) < 9.5) ? 1.4 : 1), m = t.m, fx = this.fx; t.born += h; t.stun -= h;
    const pop = t.born < 0.5 ? 1 + Math.sin(t.born * 26) * 0.22 * (1 - t.born / 0.5) : 1; m.group.scale.set(2 - pop, pop, 2 - pop);
    if (t.ice) t.ice.off = t.stun > 0;
    if (t.stun > 0) { if (Math.random() < h * 8) fx.emit({ x: p.x, y: p.y + 1.8, z: p.z, vy: 1.5, size: 0.3, grow: 0.5, life: 0.8, color: [0.4, 0.38, 0.4], a: 0.5 }); if (t.id !== 'wrecker' && t.id !== 'spinner') return; }
    const H = h * rate, loc = g => { const x = g.x - p.x, z = g.z - p.z; return [x * t.f.x + z * t.f.z, x * t.r.x + z * t.r.z, g.y - p.y]; }; t.t += t.stun > 0 ? 0 : H;
    if (t.id === 'fan') {
      m.spin.rotation.z += h * 24; for (const g of this.g) { if (g.dead || g.st === FALL) continue; const [f, l, y] = loc(g); if (f < 0.6 || f > 8.5 || Math.abs(l) > 1.35 + f * 0.09 || Math.abs(y) > 2.6) continue; if (g.st === DIG) continue; const wr = this.mult(g, 'wind'); this.eff(g, 'wind', wr); const mm = g.mass * (g.light ? 0.5 : 1), F = 20.5 * this.tire(g, h) * pw * rate * this.force() * wr * (g.shell > 0 ? 0.4 : 1) * (g.chill > 0 && this.opt.kit === 'frost' ? 1.4 : 1) * (mm > 1 ? mm ** 0.4 : 1) * (1 + g.w * 0.5) * (1 - 0.35 * f / 8.5) * h; const q = this.world.right[g.near?.i ?? 0], c = (t.f.x * q.x + t.f.z * q.z) * F * 0.85, o = F * 0.15; g.b.applyImpulse({ x: q.x * c + t.f.x * o, y: 0, z: q.z * c + t.f.z * o }, true); g.w += h * 0.08; }
      if (Math.random() < h * 26) { const l = rand(-1, 1); fx.emit({ x: p.x + t.f.x * 0.8 + t.r.x * l, y: p.y + rand(0.7, 2.1), z: p.z + t.f.z * 0.8 + t.r.z * l, vx: t.f.x * 15, vz: t.f.z * 15, size: 0.07, life: 0.5, color: [1.2, 1.25, 1.2], a: 0.42, type: STREAK, stretch: 0.8, drag: 0.8 }); }
    } else if (t.id === 'glove') {
      t.cd -= H; if (t.cd < 0) { let hit = null; for (const g of this.g) { if (g.dead || g.st === FALL) continue; const [f, l, y] = loc(g); if (f > 1 && f < 6.1 && Math.abs(l) < 0.75 && Math.abs(y) < 2 && !g.balloonHit) { hit = g; break; } } if (hit) { t.cd = t.lv > 1 ? 1.9 : 2.6; t.ex = 0.0001; t.hit = new Set(); sfx('whoosh'); } }
      let e = 0; if (t.ex) { t.ex += h; e = t.ex < 0.1 ? t.ex / 0.1 : Math.max(0, 1 - (t.ex - 0.16) / 0.5); if (t.ex < 0.17) for (const g of this.g) { if (g.dead || t.hit.has(g)) continue; const [f, l, y] = loc(g); if (f > 0.4 && f < 1.2 + e * 5 && Math.abs(l) < 0.95 + 0.3 * g.sc && Math.abs(y) < 2.2) { t.hit.add(g); this.push(g, t.f.x * 11, 4, t.f.z * 11, 0.25); sfx('punch'); fx.sparks(g, 7, 0.8, [5, 4, 2]); this.shake = Math.max(this.shake, 0.18); } } if (t.ex > 0.66) t.ex = 0; }
      m.hand.position.z = 0.72 + e * 4.6; m.spring.scale.z = 0.12 + e * 4.6;
    } else if (t.id === 'wrecker') {
      const a = Math.sin(t.t * 1.95) * 0.74, L = 6; m.arm.rotation.x = -a; const c = p.road, d = Math.sin(a) * L; t.k.setNextKinematicTranslation({ x: c.x + t.f.x * d, y: c.y + 7 - Math.cos(a) * L, z: c.z + t.f.z * d });
    } else if (t.id === 'spinner') {
      const a = p.yaw + t.t * (1.45 + 0.35 * t.lv); m.arm.rotation.y = a - p.yaw; t.k.setNextKinematicRotation(Q.setFromAxisAngle(UP, a));
    } else if (t.id === 'cannon') {
      let best = null, bs = -1; for (const g of this.g) if (!g.dead && g.st !== FALL && g.s > bs && Math.hypot(g.x - p.x, g.z - p.z) < 12.5) { best = g; bs = g.s; }
      t.kick = Math.max(0, (t.kick || 0) - h * 5); m.gun.position.z = -t.kick * 0.35;
      if (best) { const d = Math.hypot(best.x - p.x, best.z - p.z), tm = d / 27, dx = best.x + best.vx * tm - p.x, dz = best.z + best.vz * tm - p.z, y = Math.atan2(dx, dz) - p.yaw, cur = m.turret.rotation.y; m.turret.rotation.y += Math.atan2(Math.sin(y - cur), Math.cos(y - cur)) * Math.min(1, h * 12);
        if ((t.cd -= H) < 0) { t.cd = 1.8; t.kick = 1; const l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, x = p.x + ux * 1.35, z = p.z + uz * 1.35, y0 = p.y + 1.2, vy = (best.y + 0.1 - y0) / tm + 11 * tm; sfx('cannon'); fx.sparks({ x, y: y0, z }, 8, 0.7); fx.burst(7, { x, y: y0, z }, (a, b, c) => ({ vx: ux * 5 + a * 2, vy: b * 2, vz: uz * 5 + c * 2, size: 0.3, grow: 1.3, life: 0.6, color: [0.9, 0.86, 0.8], a: 0.5, drag: 4 }));
          const R = this.R, sh = this.prop(mesh(new THREE.SphereGeometry(0.34, 16, 12), mat(0x22272c, 0.3, 0.8)), R.RigidBodyDesc.dynamic().setTranslation(x, y0, z).setLinvel(ux * 27, vy, uz * 27).setCcdEnabled(true), R.ColliderDesc.ball(0.34).setMass(1.05 * pw * this.force()).setRestitution(0.35).setFriction(0.3), 3.2); sh.o.castShadow = true; } } else t.cd = Math.max(t.cd - H, 0.15);
    } else if (t.id === 'magnet') {
      const c = t.t % 3.2, on = c > 2.1; if (on && !t.on) { sfx('magnet'); fx.ring(v3(p.x, p.y + 0.6, p.z), 6.5, 0xff6a5a, 0.9, 0.9); } t.on = on; m.head.rotation.x = on ? Math.sin(t.t * 60) * 0.05 : 0;
      if (on) { for (const g of this.g) { if (g.dead || g.st === FALL) continue; const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz); if (d > 7 || d < 0.4) continue; if (g.st === DIG) continue; const mr = this.mult(g, 'magnet'); this.eff(g, 'magnet', mr); if (!mr) continue; if (g.block > 0 && !g.k.boss) { g.block = 0; sfx('block'); fx.sparks(g, 5, 0.5, [2, 3, 5]); } const F = 27 * pw * mr * this.force() * (1 + g.w * 0.5) * (1 - 0.4 * d / 7) * h; g.b.applyImpulse({ x: dx / d * F, y: 0, z: dz / d * F }, true); g.w += h * 0.15; } if (Math.random() < h * 50) { const a = Math.atan2(t.f.x, t.f.z) + rand(-0.8, 0.8), d = rand(4, 6.5); fx.emit({ x: p.x + Math.sin(a) * d, y: p.y + rand(0.4, 1.8), z: p.z + Math.cos(a) * d, vx: -Math.sin(a) * 9, vz: -Math.cos(a) * 9, size: 0.07, life: 0.5, color: [2.4, 0.5, 0.35], a: 0.8, type: STREAK, add: 0.7, stretch: 0.5, drag: 0 }); } }
    } else if (t.id === 'hose' || t.id === 'torch') {
      const wet = t.id === 'hose', R = wet ? 7.6 : 5; m.head.rotation.x = Math.sin(this.t * 30) * 0.02; let any = false;
      for (const g of this.g) { if (g.dead || g.st === FALL || g.st === DIG) continue; const [f, l, y] = loc(g); if (f < 0.6 || f > R || Math.abs(l) > (wet ? 1.05 : 0.9) + f * (wet ? 0.05 : 0.16) || Math.abs(y) > 2.6) continue; any = true;
        if (!wet) { if (g.burn < (t.lv > 1 ? 4 : 2.5) - 0.5) this.burn(g, t.lv > 1 ? 4 : 2.5); if (g.dead) continue; const F = 4 * pw * h * g.mass; g.b.applyImpulse({ x: t.f.x * F, y: 0, z: t.f.z * F }, true); continue; }
        const wr = this.mult(g, 'water'); this.eff(g, 'water', wr); if (wr <= 0) continue; this.soak(g, 4); const mm = g.mass * (g.light ? 0.5 : 1), F = 21 * this.tire(g, h) * pw * rate * wr * this.force() * (g.shell > 0 ? 0.4 : 1) * (mm > 1 ? mm ** 0.42 : 1) * (1 + g.w * 0.5) * (this.opt.kit === 'storm' ? 1.4 : 1) * h; g.windy = this.t + 0.12; g.b.applyImpulse({ x: t.f.x * F, y: 0, z: t.f.z * F }, true); g.w += h * 0.08; }
      if (any || !wet || Math.random() < 0.4) for (let i = 0; i < 2; i++) if (Math.random() < h * (wet ? 55 : any ? 45 : 8)) { const v = wet ? 16 : 11, s = wet ? 0.05 : 0.12; fx.emit({ x: p.x + t.f.x * 1.1, y: p.y + (wet ? 1.35 : 1.15), z: p.z + t.f.z * 1.1, vx: t.f.x * v + t.r.x * rand(-v, v) * s, vy: rand(-0.5, 1), vz: t.f.z * v + t.r.z * rand(-v, v) * s, size: wet ? 0.14 : 0.3, grow: wet ? 0.3 : 1, life: wet ? 0.5 : 0.42, color: wet ? [0.7, 1.4, 1.9] : [6, 2.3, 0.45], a: wet ? 0.6 : 0.75, type: wet ? STREAK : GLOW, add: wet ? 0.3 : 0.9, g: wet ? 5 : 0, stretch: 0.25, drag: wet ? 0.6 : 1.8 }); }
    } else if (t.id === 'hammer') {
      const c = p.road; if ((t.cd -= H) < 0 && this.g.some(g => !g.dead && g.st !== FALL && Math.hypot(g.x - c.x, g.z - c.z) < 2.2 + 0.2 * g.sc)) { t.cd = t.lv > 1 ? 2.6 : 3.4; t.ex = 0.0001; }
      let e = 0; if (t.ex) { const o = t.ex; t.ex += h; e = t.ex < 0.22 ? -0.25 * Math.sin(t.ex / 0.22 * Math.PI) : t.ex < 0.32 ? (t.ex - 0.22) / 0.1 : Math.max(0, 1 - (t.ex - 0.4) / 0.7); if (o < 0.32 && t.ex >= 0.32) { sfx('stomp'); this.shake = Math.max(this.shake, 0.4); fx.ring(v3(c.x, c.y, c.z), 3, 0xffe2b8, 0.35); fx.dust(v3(c.x, c.y, c.z), 10, 1.4); for (const g of [...this.g]) { if (g.dead || g.st === FALL) continue; const dx = g.x - c.x, dz = g.z - c.z, d = Math.hypot(dx, dz); if (d > 2.5 + 0.2 * g.sc) continue; const q = this.world.right[g.near?.i ?? 0], sd = Math.sign(g.near?.lat || rand(-1, 1)); this.push(g, q.x * sd * 5.2 * pw, 8.5 * pw, q.z * sd * 5.2 * pw, 0.25, 'launch'); } } if (t.ex > 1.1) t.ex = 0; }
      m.arm.rotation.x = e * 1.32;
    } else if (t.id === 'tesla') {
      m.top.rotation.y += h * 2; if (Math.random() < h * 5) fx.emit({ x: p.x + rand(-0.4, 0.4), y: p.y + 2.5 + rand(-0.3, 0.3), z: p.z + rand(-0.4, 0.4), size: 0.12, life: 0.15, color: [3, 5, 10], type: GLOW, add: 1 });
      if ((t.cd -= H) < 0) { let b = null, d = 8.5; for (const g of this.g) { if (g.dead || g.st === FALL || g.st === DIG) continue; const q = Math.hypot(g.x - p.x, g.z - p.z) - (g.wet > 0 || g.k.iron ? 3 : 0) + (this.mult(g, 'spark') <= 0 ? 99 : 0); if (q < d) { d = q; b = g; } } if (b) { t.cd = 2.4; this.zap(b, 8.5 * pw, (t.lv > 1 ? 5 : 3) + (this.perk.wire ? 2 : 0), false, { x: p.x, y: p.y + 2.5, z: p.z }); } else t.cd = 0.15; }
    } else if (t.id === 'harpoon') {
      let b = null, bs = -1; for (const g of this.g) if (!g.dead && g.st !== FALL && g.st !== DIG && g.st !== FLOAT && g.s > bs && Math.hypot(g.x - p.x, g.z - p.z) < 14 && this.mult(g, 'impact') > 0) { b = g; bs = g.s; }
      if (b) { const y = Math.atan2(b.x - p.x, b.z - p.z) - p.yaw, cur = m.turret.rotation.y; m.turret.rotation.y += Math.atan2(Math.sin(y - cur), Math.cos(y - cur)) * Math.min(1, h * 10); if ((t.cd -= H) < 0) { t.cd = t.lv > 1 ? 2.8 : 3.6; t.line = { g: b, t: 0 }; sfx('whoosh'); } } else t.cd = Math.max(t.cd - H, 0.15);
      const L = t.line; m.spear.visible = !L; if (L) { L.t += h; if (L.g.dead) t.line = null; else { if (L.t > 0.12 && !L.hit) { L.hit = true; const g = L.g, dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz) || 1, q = this.world.right[g.near?.i ?? 0], sd = Math.sign(dx * q.x + dz * q.z) || 1, J = 10.5 * pw; this.push(g, (dx / d * 0.35 + q.x * sd * 0.65) * J, 3.6 * pw, (dz / d * 0.35 + q.z * sd * 0.65) * J, 0.35); sfx('punch'); fx.sparks(g, 7, 0.8, [5, 4, 2]); } if (L.t > 0.45) t.line = null; } }
    } else if (t.id === 'catapult') {
      if ((t.cd -= H) < 0) { let b = null, n = 0; for (const g of this.g) { if (g.dead || g.st === FALL || g.st === DIG || Math.hypot(g.x - p.x, g.z - p.z) < 4 || g.s < 4) continue; let k = 0; for (const o of this.g) if (!o.dead && o.st !== FALL && Math.hypot(o.x - g.x, o.z - g.z) < 2.4) k += Math.min(o.k.cost || 5, 4) * Math.min(this.res(o, 'blast'), 1.6); if (k > n) { n = k; b = g; } }
        if (b) { t.cd = t.lv > 1 ? 4 : 5; t.kick = 1; const T = 1.05, c = this.world.at(Math.max(b.s + b.speed * 0.9, 1)), m2 = build.bomb().group, src = this.src, x0 = p.x, y0 = p.y + 1.8, z0 = p.z; m2.scale.setScalar(0.62); this.root.add(m2); sfx('spring'); let q = 0; this.act.push({ src, step: h => { q += h; const k = q / T; m2.position.set(lerp(x0, c.x, k), lerp(y0, c.y + 0.4, k) + 26 * k * (1 - k), lerp(z0, c.z, k)); m2.rotation.x += h * 6; if (k < 1) return true; this.blast({ x: c.x, y: c.y + 0.3, z: c.z }, 2.3 + t.lv * 0.2, 9.5 * pw); return false; }, end: () => m2.removeFromParent() }); } else t.cd = 0.2; }
      t.kick = Math.max(0, (t.kick || 0) - h * 1.4); m.arm.rotation.x = -0.9 + Math.sin(Math.min(t.kick, 1) * Math.PI * 0.5) * 1.7;
    } else if (t.id === 'hive') {
      if (Math.random() < h * 12) { const a = rand(TAU), r = rand(0.7, 1.2); fx.emit({ x: p.x + Math.cos(a) * r, y: p.y + rand(1, 2.2), z: p.z + Math.sin(a) * r, vx: -Math.sin(a) * 3, vz: Math.cos(a) * 3, size: 0.06, life: 0.5, color: [1.6, 1.1, 0.1], type: 3 }); }
      if ((t.cd -= H) < 0) { let b = null, bs = -1; for (const g of this.g) if (!g.dead && g.st === WALK && g.dizzy <= 0 && (g.stung || -99) < this.t - 8 && g.s > bs && Math.hypot(g.x - p.x, g.z - p.z) < 8) { b = g; bs = g.s; } if (b) { t.cd = 3; b.stung = this.t; b.dizzy = b.k.boss ? 0.9 : t.lv > 1 ? 3 : 2; sfx('buzz'); for (let i = 0; i < 12; i++) { const k = i / 12; fx.emit({ x: lerp(p.x, b.x, k) + rand(-0.3, 0.3), y: lerp(p.y + 1.6, b.y + 0.6, k) + rand(-0.3, 0.3), z: lerp(p.z, b.z, k) + rand(-0.3, 0.3), vx: (b.x - p.x) * 1.4, vz: (b.z - p.z) * 1.4, size: 0.07, life: 0.5, color: [1.8, 1.2, 0.1], type: 3 }); } } else t.cd = 0.2; }
    } else if (t.id === 'metro') { m.arm.rotation.z = Math.sin(this.t * 5) * 0.55; if ((t.cd -= h) < 0) { t.cd = 1.26; fx.ring(v3(p.x, p.y, p.z), 9.5, 0xffdf9a, 0.8, 0.35); }
    } else if (t.id === 'wheel') { m.spin.rotation.z += h * 1.6;
    } else if (t.id === 'pump') { m.handle.rotation.x = Math.sin(t.t * 5) * 0.3; if (Math.random() < h * 5) { const c = p.road, a = rand(TAU), d = rand(2.6); fx.emit({ x: c.x + Math.sin(a) * d, y: c.y + 0.12, z: c.z + Math.cos(a) * d, vy: 0.4, size: 0.12, life: 0.7, color: [0.03, 0.03, 0.04], a: 0.9, drag: 1 }); }
    } else if (t.id === 'frost') { m.crystal.rotation.y += h * 0.6; if (Math.random() < h * 9) { const c = p.road, a = rand(TAU), d = rand(3); fx.emit({ x: c.x + Math.sin(a) * d, y: c.y + 0.1, z: c.z + Math.cos(a) * d, vy: 0.7, size: 0.05, life: 1.2, color: [1.5, 2.4, 2.8], type: GLOW, add: 1, drag: 0.4 }); } }
  }
  // Every tower with a timer strikes at once.
  crank() { for (const t of this.towers) { t.cd = Math.min(t.cd, -0.01); if (t.id === 'magnet') t.t = 2.11; this.fx.ring(t.pad, 2.4, 0xffdf9a, 0.4); } }
  #zone(x, z, r, life = Infinity, type = ICE) { const o = { x, z, r, life, type, patch: life !== Infinity, t: 0, k: 0, zone: true, step: h => { o.t += h; o.k = type * 2 + Math.min(clamp(o.t * 3), clamp((o.life - o.t) * 1.5)) * (o.off ? 0.01 : 0.999); if (type === FIRE && Math.random() < h * 14 * o.k % 2) { const a = rand(TAU), d = Math.sqrt(Math.random()) * r * 0.85, e = this.world.near(x + Math.cos(a) * d, z + Math.sin(a) * d); this.fx.emit({ x: x + Math.cos(a) * d, y: e.y + 0.1, z: z + Math.sin(a) * d, vy: rand(0.6, 1.8), size: rand(0.1, 0.22), life: 0.5, color: [6, 2, 0.35], a: 0.7, type: GLOW, add: 0.9 }); } return !o.dead && o.t < o.life; } }; this.act.push(o); return o; }
  held(g) { for (const t of this.traps) if (t.wall && t.s > g.s && t.s - g.s < 6) return true; return false; }
  near(s, lat, r) { const c = this.world.at(s, lat); return this.g.filter(g => !g.dead && g.st !== FALL && Math.hypot(g.x - c.x, g.z - c.z) < r + 0.2 * g.sc); }

  /* ---------- Traps ---------- */
  trapFree(s, id) { const w = id === 'domino' ? 4 : 1.7; return !this.traps.some(t => Math.abs(t.s - s) < (t.id === 'domino' ? 4 : 1.7) * 0.5 + w * 0.5); }
  addTrap(card, at) {
    const { world: W, fx } = this, id = card.id, s = at.s, up = card.up, C = this.R.ColliderDesc, scene = this.root, more = this.perk.parts ? 2 : 0;
    const patch = { ice: [3.4, ICE, 'freeze', 0xa8f0ff], tar: [3.2, TAR, 'poof', 0x3a3440], puddle: [3.2, WET, 'splash', 0x6fd0f0], coals: [2.8, FIRE, 'whoosh', 0xff8a3a] }[id]; if (patch) { const c = W.at(s); this.#zone(c.x, c.z, patch[0], 1e4, patch[1]); sfx(patch[2]); fx.ring(c, 4, patch[3], 0.6, 1.4); return; }
    const spot = id === 'banana' || id === 'mine' || id === 'door' || id === 'bumper', lat = spot && id !== 'mine' ? clamp(at.lat, -HALF + 0.9, HALF - 0.9) : 0, c = W.at(s, lat), m = id === 'domino' ? null : id === 'wall' ? build.wall(HALF * 2 - 0.1) : build[id](), t = { id, s, card, uses: 0, t: 0, lat: at.lat }, sd = at.lat >= 0 ? 1 : -1;
    if (m) { m.group.position.set(c.x, c.y, c.z); m.group.rotation.y = Math.atan2(-c.t.x, -c.t.z); scene.add(m.group); fx.dust(c, 6); } sfx('play'); this.traps.push(t);
    const on = (g, r) => !g.dead && g.st !== FALL && g.st !== FLOAT && g.st !== DIG && !g.k.nimble && !(g.k.ghost && !this.prism) && g.y - c.y < 1.7 * g.sc && Math.hypot(g.x - c.x, g.z - c.z) < r + 0.15 * g.sc;
    const done = () => { t.dead = true; this.traps = this.traps.filter(x => x !== t); }; t.end = () => { m?.group.removeFromParent(); if (t.body) { this.phys.removeRigidBody(t.body); t.body = null; } };
    let sq = 0;
    if (id === 'spring') { t.uses = (up ? 7 : 4) + more; t.step = h => { t.t += h; sq = damp(sq, 0, 7, h); m.top.position.y = Math.sin(t.t * 40) * sq * 0.25; for (const g of [...this.g]) if (t.uses > 0 && on(g, 1.3) && (g.sprung || -9) < this.t - 0.6) { g.sprung = this.t; this.push(g, -c.r.x * sd * 7, 9.5, -c.r.z * sd * 7, 0.25, 'launch'); t.uses--; sq = 1; sfx('spring'); fx.ring(c, 2.2, 0xffffff, 0.3); } return t.uses > 0; }; }
    else if (id === 'banana') { t.uses = (up ? 4 : 2) + more; t.step = h => { for (const g of [...this.g]) if (t.uses > 0 && g.st === WALK && on(g, 0.75)) { t.uses--; g.dizzy = 3.2; const q = Math.sign(g.near?.lat || rand(-1, 1)) * 4.2; this.push(g, c.r.x * q, 3, c.r.z * q, 0.2); this.topple(g); sfx('spring'); } return t.uses > 0; }; }
    else if (id === 'mine') { t.step = h => { if (this.g.some(g => on(g, 1))) { this.blast({ x: c.x, y: c.y + 0.2, z: c.z }, up ? 4 : 3.1, up ? 15 : 12); return false; } return true; }; }
    else if (id === 'door') { t.uses = (up ? 5 : 3) + more; t.step = h => { for (const g of [...this.g]) if (t.uses > 0 && !g.k.heavy && !g.sunk && on(g, 1)) { t.uses--; this.topple(g); if (g.dead) continue; g.sunk = true; g.c.setCollisionGroups(0); g.b.setLinvel({ x: 0, y: -5, z: 0 }, true); g.vx = g.vz = 0; g.vy = -5; sfx('crack'); fx.dust(c, 4); } return t.uses > 0; }; }
    else if (id === 'wall') { t.wall = true; const y = Math.atan2(c.t.x, c.t.z); t.body = this.kinematic(c.x, c.y + 1.4, c.z, C.cuboid(HALF + 0.25, 1.5, 0.16).setFriction(0)); t.body.setRotation(Q.setFromAxisAngle(UP, y), true); const life = up ? 6 : 4; t.step = h => { const q = this.g.filter(g => !g.dead && g.st === WALK && !g.k.ghost && s - g.s < 1.1 + 0.4 * g.sc && s - g.s > -0.5); if (t.t > 0 || q.length) t.t += h * (q.some(g => g.k.boss) ? 5 : 1); if (t.t > 0) { m.group.position.x = c.x + Math.sin(this.t * 50) * 0.03 * (t.t / life); m.group.scale.y = 1 - 0.12 * (t.t / life); } if (t.t < life) return true; sfx('crack'); fx.dust(c, 14, 1.6); fx.burst(14, { x: c.x, y: c.y + 1, z: c.z }, (x, y, z) => ({ vx: x * 6, vy: Math.abs(y) * 6 + 2, vz: z * 6, size: 0.16, life: 1.1, color: [0.62, 0.38, 0.2], type: 3, g: 14, spin: 6 })); return false; }; }
    else if (id === 'bumper') { t.uses = up ? 10 : 6; t.body = this.kinematic(c.x, c.y + 0.6, c.z, C.cylinder(0.6, 0.5).setFriction(0)); t.step = h => { sq = damp(sq, 0, 8, h); m.top.scale.set(1 + sq * 0.35, 1 - sq * 0.3, 1 + sq * 0.35); for (const g of [...this.g]) if (t.uses > 0 && on(g, 0.92) && (g.bumped || -9) < this.t - 0.4) { g.bumped = this.t; const dx = g.x - c.x, dz = g.z - c.z, q = c.r.x * dx + c.r.z * dz, sd = Math.sign(q) || 1, l = Math.hypot(dx, dz) || 1; this.push(g, dx / l * 5 + c.r.x * sd * 7, 3.4, dz / l * 5 + c.r.z * sd * 7, 0.25); t.uses--; sq = 1; sfx('spring'); fx.ring(c, 2, 0xffffff, 0.25); fx.sparks({ x: c.x, y: c.y + 0.8, z: c.z }, 5, 0.6); } return t.uses > 0; }; }
    else if (id === 'geyser') { t.forever = true; const T = up ? 3.5 : 5; t.t = T * 0.6; t.step = h => { if (this.live) t.t += h; if (Math.random() < h * (t.t > T - 0.8 ? 30 : 4)) fx.emit({ x: c.x + rand(-0.4, 0.4), y: c.y + 0.2, z: c.z + rand(-0.4, 0.4), vy: rand(1, 3), size: 0.14, grow: 0.3, life: 0.6, color: [0.85, 0.95, 1], a: 0.5 }); if (t.t < T) return true; t.t = 0; sfx('splash'); this.shake = Math.max(this.shake, 0.25); fx.ring(c, 3, 0x9fe0ff, 0.4); fx.burst(34, { x: c.x, y: c.y + 0.3, z: c.z }, (x, y, z) => ({ vx: x * 2.2, vy: rand(6, 15), vz: z * 2.2, size: rand(0.15, 0.4), grow: 0.5, life: rand(0.5, 1), color: [0.8, 1.2, 1.5], a: 0.6, g: 16, drag: 0.6 })); for (const g of [...this.g]) if (on(g, 1.9)) { const sd = Math.sign(g.near?.lat || rand(-1, 1)); this.push(g, c.r.x * sd * 5.5, 9.5, c.r.z * sd * 5.5, 0.25, 'launch'); this.soak(g); } return true; }; }
    else if (id === 'domino') { this.#dominoes(t, s, up ? 8 : 6); }
    const step = t.step; this.act.push({ src: 'trap', step: h => { if (t.dead) return false; if (step(h)) return true; done(); return false; }, end: t.end });
    t.kill = () => { done(); };
  }
  #dominoes(t, s, N) {
    const { world: W, fx, R } = this, D = R.RigidBodyDesc, C = R.ColliderDesc, list = []; let go = 0, tail = s;
    for (let i = 0; i < N; i++) { const q = s - i * 1.2; if (q < 1.5) break; tail = q; const e = W.at(q), yaw = Math.atan2(-e.t.x, -e.t.z), p = this.prop(build.domino(i).group, D.dynamic().setTranslation(e.x, e.y + 1.36, e.z).setRotation(Q.setFromAxisAngle(UP, yaw)).setAdditionalSolverIterations(4).setLinearDamping(0.1), C.cuboid(1.3, 1.35, 0.21).setMass(9).setFriction(0.55), Infinity, (p, q2) => {
      if (go && !p.fell && q2.y < e.y + 0.8) { p.fell = 1; this.shake = Math.max(this.shake, 0.3); sfx('stomp'); fx.dust(v3(q2.x, e.y, q2.z), 8, 1.5); this.radial(v3(q2.x - e.t.x * 1.2, e.y, q2.z - e.t.z * 1.2), 2.1, 9, 0.8); } }); list.push([p, e]); }
    t.tail = tail; t.step = h => { if (!go) { const first = list.find(([p]) => !p.dead); if (!first) return false; if (this.g.some(g => !g.dead && g.st !== FALL && g.st !== DIG && !g.k.nimble && !g.k.ghost && g.s > tail - 2.6 && g.s < s)) { go = 0.01; const [p, e] = first, q = p.b.translation(); p.b.applyImpulseAtPoint({ x: -e.t.x * 42, y: 0, z: -e.t.z * 42 }, { x: q.x, y: q.y + 1.2, z: q.z }, true); } return true; } go += h; return go < 3; };
    t.end = () => { for (const [p] of list) p.life = p.t + 0.4; };
  }

  /* ---------- Spells ---------- */
  // pw: strength multiplier from Combo and upgrades decided by the caller.
  cast(card, at, boost = 1) { const was = this.src; this.src = 'spell'; this.#cast(card, at, boost); for (const a of this.act) a.src ??= 'spell'; this.src = was; }
  #cast(card, at, boost) {
    const id = card.id, up = card.up, pw = (up && !['dizzy', 'blizzard', 'moon', 'twister', 'tilt', 'hole', 'feather', 'match', 'poke', 'flame', 'lightning', 'meteor'].includes(id) ? 1.4 : 1) * boost, { world: W, fx, R } = this, s = at?.s ?? 0, c = W.at(s), side = (at?.lat ?? 0) >= 0 ? 1 : -1, D = R.RigidBodyDesc, C = R.ColliderDesc, scene = this.root;
    if (id === 'shove') {
      // Hand enters on the pointer's side and sweeps to the other.
      const m = build.hand().group, hit = new Set(), T = 0.34, dx = -c.r.x * side, dz = -c.r.z * side; let t = 0; m.scale.setScalar(1.12); m.rotation.y = Math.atan2(dx, dz); scene.add(m); sfx('shove');
      this.act.push({ step: h => { t += h; const k = clamp(t / T), e = k * k * (3 - 2 * k), d = lerp(-5.2, 3.6, e), y = c.y + 1.5 + Math.max(0, k - 0.75) * 5; m.position.set(c.x + dx * d, y, c.z + dz * d); m.rotation.z = 0; m.rotation.x = lerp(-0.5, 0.45, e); m.scale.setScalar(1.12 * clamp((T + 0.2 - t) * 6)); if (Math.random() < h * 90) fx.emit({ x: m.position.x + c.t.x * rand(-1.6, 1.6), y: y + rand(-1, 1.5), z: m.position.z + c.t.z * rand(-1.6, 1.6), vx: dx * 9, vz: dz * 9, size: 0.08, life: 0.35, color: [1.4, 1.2, 1], a: 0.6, type: STREAK, stretch: 0.6 });
        for (const g of [...this.g]) { if (g.dead || hit.has(g)) continue; const x = g.x - c.x, z = g.z - c.z, f = x * dx + z * dz, l = Math.abs(x * c.t.x + z * c.t.z); if (l < 1.85 + 0.3 * g.sc && f < d + 0.75 && f > d - 2.2 && Math.abs(g.y - c.y) < 3.2) { hit.add(g); const J = 12.5 * pw; this.push(g, dx * J + rand(-1, 1), 4.2 * pw, dz * J + rand(-1, 1), 0.3); sfx('punch'); this.shake = Math.max(this.shake, 0.3); } } return t < T + 0.2; }, end: () => m.removeFromParent() });
    } else if (id === 'poke') {
      let g = null, b = 2.6; for (const o of this.g) { if (o.dead || o.st === FALL) continue; const q = Math.hypot(o.x - at.x, o.z - at.z) - 0.3 * o.sc; if (q < b) { b = q; g = o; } } const J = (up ? 17 : 11.5) * boost;
      if (g) { const q = this.world.near(g.x, g.z), d = Math.abs(q.lat) > 0.25 ? Math.sign(q.lat) : side, r = W.right[q.i]; fx.sparks({ x: g.x, y: g.y + 0.3, z: g.z }, 10, 0.8, [5, 4, 2]); fx.ring(g, 1.8, 0xffffff, 0.3); this.push(g, r.x * d * J, 4, r.z * d * J, 0.45); } sfx('punch'); this.shake = Math.max(this.shake, 0.2);
    } else if (id === 'gust') {
      const L = 4.5; let t = 0; const hit = new Set(); sfx('wind'); this.act.push({ step: h => { t += h; for (let i = 0; i < 3; i++) if (Math.random() < h * 60) { const e = W.at(clamp(s + rand(-L, L), 0, W.len), side * (HALF + 1)); fx.emit({ x: e.x, y: e.y + rand(0.2, 1.8), z: e.z, vx: -e.r.x * side * 17, vz: -e.r.z * side * 17, size: 0.09, life: 0.45, color: [1.3, 1.3, 1.25], a: 0.6, type: STREAK, stretch: 0.9, drag: 0.4 }); }
        const f = lerp(HALF + 1, -HALF, clamp(t / 0.3)); for (const g of [...this.g]) { if (g.dead || hit.has(g) || g.st === FALL || Math.abs(g.s - s) > L || !g.near || g.near.lat * side < f) continue; hit.add(g); const r = W.right[g.near.i]; this.push(g, -r.x * side * 7.6 * pw, 2 * pw, -r.z * side * 7.6 * pw, 0.18, 'wind'); } return t < 0.4; } });
    } else if (id === 'dizzy') { fx.ring(c, 4.4, 0xffd04a, 0.5, 1.8); sfx('spring'); for (const g of this.near(s, 0, 3.6)) if (!g.k.boss) g.dizzy = Math.max(g.dizzy, (up ? 5 : 3) * boost); else g.dizzy = 1.2;
    } else if (id === 'feather') { fx.ring(c, 4.4, 0xfff6e4, 0.5, 1.6); sfx('poof'); for (const g of this.near(s, 0, 3.8)) this.lighten(g);
    } else if (id === 'match') { let n = 0; for (const g of this.g) { if (this.ignite(g, 0.1 + n * 0.09)) n++; else if (g.boom && !g.dead && g.wet <= 0) { g.boom = false; g.fuse = 0.1 + n++ * 0.09; } } sfx(n ? 'whoosh' : 'deny');
    } else if (id === 'blizzard') { sfx('freeze'); this.gfx.flash = 0.2; for (const g of [...this.g]) if (g.st !== FALL && g.st !== DIG) { this.freeze(g, (up ? 7 : 4) * boost); fx.burst(3, g, (x, y, z) => ({ vx: x * 3, vy: Math.abs(y) * 3, vz: z * 3, size: 0.09, life: 0.8, color: [1.5, 2.6, 3], type: GLOW, add: 1 })); }
    } else if (id === 'splash') {
      const m = build.splash().group; let t = 0; scene.add(m); this.act.push({ step: h => { t += h; const k = t / 0.34; m.position.set(c.x, c.y + 0.6 + 8 * Math.max(0, 1 - k * k), c.z); m.rotation.y += h * 6; if (k < 1) return true; sfx('splash'); this.shake = Math.max(this.shake, 0.3); fx.ring(c, 5, 0x8fdcf5, 0.45, 2); this.gfx.wave(c, 0.5); fx.burst(40, { x: c.x, y: c.y + 0.4, z: c.z }, (x, y, z) => ({ vx: x * 9, vy: Math.abs(y) * 8 + 1, vz: z * 9, size: rand(0.1, 0.28), life: rand(0.4, 0.8), color: [0.7, 1.3, 1.7], a: 0.7, type: GLOW, add: 0.3, g: 14 })); this.radial({ x: c.x, y: c.y + 0.3, z: c.z }, 3.4, 10 * pw, 0.45, 'water'); for (const g of this.near(s, 0, 3.6)) this.soak(g); return false; }, end: () => m.removeFromParent() });
    } else if (id === 'flame') { sfx('whoosh'); fx.ring(c, 4.2, 0xff8a3a, 0.5, 2.2); this.gfx.boom(c, 0.5); fx.burst(34, { x: c.x, y: c.y + 0.4, z: c.z }, (x, y, z) => ({ vx: x * 8, vy: Math.abs(y) * 5 + 1, vz: z * 8, size: rand(0.25, 0.55), grow: 0.8, life: rand(0.3, 0.6), color: [6, 2.2, 0.4], a: 0.8, type: GLOW, add: 0.9, drag: 3 })); for (const g of this.near(s, 0, 3.4)) this.burn(g, (up ? 5 : 3) * boost);
    } else if (id === 'lightning') { let b = null, d = 3; for (const g of this.g) { if (g.dead || g.st === FALL || g.st === DIG) continue; const q = Math.hypot(g.x - at.x, g.z - at.z) - 0.3 * g.sc; if (q < d) { d = q; b = g; } } this.gfx.flash = 0.35; this.shake = Math.max(this.shake, 0.4); if (b) this.zap(b, 11.5 * pw, (up ? 7 : 4) + (this.perk.wire ? 2 : 0), true); else { const e = W.at(s, at?.lat ?? 0); this.bolt({ x: e.x, y: e.y + 11, z: e.z }, e); sfx('zap'); }
    } else if (id === 'anvil') {
      const e = W.at(s, clamp(at?.lat ?? 0, -HALF, HALF)), m = build.anvil().group; let t = 0; scene.add(m); m.rotation.y = rand(TAU); this.act.push({ step: h => { t += h; const k = t / 0.36; m.position.set(e.x, e.y + 12 * Math.max(0, 1 - k * k), e.z); if (k < 1) return true; if (!m.hit) { m.hit = true; sfx('stomp'); sfx('block'); this.shake = 0.75; fx.ring(e, 3.8, 0xffe2b8, 0.4, 2); fx.dust(e, 16, 1.6); this.gfx.wave(e, 0.6); let b = null, d = 1.7; for (const g of this.g) { if (g.dead || g.st === FALL) continue; const q = Math.hypot(g.x - e.x, g.z - e.z) - 0.2 * g.sc; if (q < d) { d = q; b = g; } } for (const g of [...this.g]) { if (g.dead || g.st === FALL) continue; const dx = g.x - e.x, dz = g.z - e.z, q = Math.hypot(dx, dz) || 1, r = W.right[g.near?.i ?? 0], sd = Math.sign(g.near?.lat || side); if (g === b) this.push(g, r.x * sd * 17 * pw, 4, r.z * sd * 17 * pw, 0.8); else if (q < 3.2) this.push(g, dx / q * 4.5 * pw, 8.5 * pw, dz / q * 4.5 * pw, 0.2, 'launch'); } } m.scale.setScalar(clamp((0.9 - t) * 5)); return t < 0.9; }, end: () => m.removeFromParent() });
    } else if (id === 'flood') {
      let d = Math.min(s + 1, W.len); const end = Math.max(s - 14, 0), hit = new Set(); sfx('splash'); sfx('wind'); this.act.push({ step: h => { d -= h * 14; const e = W.at(d); for (let i = 0; i < 5; i++) { const l = rand(-HALF, HALF), q = W.at(d + rand(0, 0.8), l); fx.emit({ x: q.x, y: q.y + rand(0.1, 1.5), z: q.z, vx: -e.t.x * rand(8, 13), vy: rand(0, 3), vz: -e.t.z * rand(8, 13), size: rand(0.25, 0.6), grow: 0.6, life: rand(0.3, 0.6), color: [0.75, 1.15, 1.35], a: 0.6, drag: 2, g: 5 }); } for (const g of [...this.g]) { if (g.dead || hit.has(g) || g.st === FALL || g.st === DIG || g.s < d - 0.6 || g.s > d + 2.4) continue; hit.add(g); const n = g.near?.lat || rand(-1, 1), r = e.r, l = Math.sign(n) * 6.2 * pw; this.push(g, -e.t.x * 9 * pw + r.x * l, 3 * pw, -e.t.z * 9 * pw + r.z * l, 0.25, 'water'); this.soak(g); } return d > end; } });
    } else if (id === 'meteor') {
      const m = build.meteor().group; let t = 0; scene.add(m); sfx('wind'); this.act.push({ step: h => { t += h; const k = t / 0.7, q = 1 - k; m.position.set(c.x - 9 * q, c.y + 0.6 + 22 * q, c.z - 4 * q); m.rotation.x += h * 5; for (let i = 0; i < 2; i++) fx.emit({ x: m.position.x + rand(-0.6, 0.6), y: m.position.y + rand(-0.6, 0.6), z: m.position.z + rand(-0.6, 0.6), size: rand(0.5, 1.1), grow: 0.6, life: 0.5, color: [6, 2, 0.4], a: 0.8, type: GLOW, add: 0.9 }); if (k < 1) return true; this.shake = 1; this.gfx.flash = 0.35; this.blast({ x: c.x, y: c.y + 0.3, z: c.z }, 4.6, 14.5 * pw); for (const g of this.near(s, 0, 6)) this.burn(g, 3.5); return false; }, end: () => m.removeFromParent() });
    } else if (id === 'cracker') {
      let t = 0; const m = build.cracker().group; scene.add(m); this.act.push({ step: h => { t += h; const k = t / 0.3; m.position.set(c.x, c.y + 0.5 + 6 * Math.max(0, 1 - k * k), c.z); m.rotation.z += h * 14; if (k < 1) return true; this.blast({ x: c.x, y: c.y + 0.3, z: c.z }, 2.7, 10.5 * pw); return false; }, end: () => m.removeFromParent() });
    } else if (id === 'bomb') {
      const m = build.bomb().group; let t = 0; scene.add(m); this.act.push({ step: h => { t += h; const k = t / 0.42; m.position.set(c.x, c.y + 0.6 + 11 * Math.max(0, 1 - k * k), c.z); m.rotation.x += h * 5; fx.emit({ x: m.position.x, y: m.position.y + 1, z: m.position.z, size: 0.12, life: 0.3, color: [6, 3, 0.8], type: GLOW, add: 1 }); if (k < 1) return true; this.blast({ x: c.x, y: c.y + 0.3, z: c.z }, 4.1, 13.5 * pw); return false; }, end: () => m.removeFromParent() });
    } else if (id === 'boulder') {
      const r = 1.3, m = build.boulder(r).group; let d = s, landed = false;
      const o = this.prop(m, D.dynamic().setTranslation(c.x, c.y + 8, c.z).setLinvel(0, -13, 0).setDominanceGroup(1).setCcdEnabled(true), C.ball(r).setMass(26 * pw).setFriction(0.7).setRestitution(0.05), 9, (p, q, h) => {
        const n = W.near(q.x, q.z, d); d = n.s; if (q.y < n.y + r + 0.35 && !landed) { landed = true; this.shake = 0.8; sfx('stomp'); fx.dust(v3(q.x, n.y, q.z), 20, 1.8); fx.ring(v3(q.x, n.y, q.z), 4, 0xffe2b8); this.gfx.wave(q, 0.5); this.radial(v3(q.x, n.y, q.z), 2.4, 7 * pw); }
        if (!landed || n.s < 1 || Math.abs(n.lat) > HALF + 0.3) return; const g = W.at(n.s - 0.7), v = o.b.linvel(), sp = 9.5; let ax = -g.t.x * sp - g.r.x * n.lat * 7, az = -g.t.z * sp - g.r.z * n.lat * 7; const k = Math.min(1, h * 18); o.b.setLinvel({ x: v.x + (ax - v.x) * k, y: v.y, z: v.z + (az - v.z) * k }, true); o.b.setAngvel({ x: v.z / r, y: 0, z: -v.x / r }, true); if (Math.random() < h * 26) fx.dust(v3(q.x, n.y, q.z), 1, 1.3); this.shake = Math.max(this.shake, 0.12); });
    } else if (id === 'duck') {
      const r = 1.75, m = build.duck(r).group; let n = 0; sfx('quack');
      this.prop(m, D.dynamic().setTranslation(c.x, c.y + 15, c.z).setLinvel(0, -16, 0).setDominanceGroup(1).setRotation(Q.setFromAxisAngle(UP, Math.atan2(-c.t.x, -c.t.z))).setCcdEnabled(true), C.ball(r).setMass(20 * pw).setFriction(0.4).setRestitution(0.2), 11, (p, q, h) => {
        const e = W.near(q.x, q.z), v = p.b.linvel(); if (Math.abs(e.lat) < HALF + 0.6 && q.y < e.y + r + (n ? 0.5 : 1.3) && q.y > e.y && n < 7 && (p.cool = (p.cool || 0) - h) < 0) { p.cool = 0.25; const f = W.at(e.s - 2), J = n ? 8 : 15; sfx('quack'); sfx('stomp'); this.shake = Math.max(this.shake, n ? 0.45 : 0.95); fx.ring(v3(q.x, e.y, q.z), n ? 4 : 6, 0xffe27a, 0.45, 2); fx.dust(v3(q.x, e.y, q.z), 14, 1.8); this.gfx.wave(q, n ? 0.45 : 1); this.radial(v3(q.x, e.y + 0.3, q.z), n ? 3.4 : 4.8, J * pw, 0.7);
          const T = 1.0, tx = W.at(Math.max(e.s - 6.5, 0)); p.b.setLinvel({ x: (tx.x - q.x) / T, y: 10.2, z: (tx.z - q.z) / T }, true); p.b.setAngvel({ x: rand(-3, 3), y: rand(-4, 4), z: rand(-3, 3) }, true); n++; } });
    } else if (id === 'moon') { this.moon = (up ? 8 : 5) * boost; sfx('wind'); this.gfx.flash = 0.25; for (const g of this.g) if (g.st === WALK) g.b.applyImpulse({ x: 0, y: 1.5 * g.mass, z: 0 }, true);
    } else if (id === 'tilt') {
      const cr = v3().setFromMatrixColumn(this.gfx.cam.matrixWorld, 0); cr.y = 0; this.tiltDir.copy(cr.normalize()).multiplyScalar(this.tiltSide = Math.random() < 0.5 ? -1 : 1); this.tilt = (up ? 3.2 : 2.4) * boost; this.tiltPow = 17 * pw; sfx('wind'); sfx('stomp');
    } else if (id === 'twister') {
      const m = twisterMesh(); let d = s, t = 0; const life = (up ? 5 : 4) * boost; this.gfx.fx.add(m); sfx('wind');
      this.act.push({ step: h => { t += h; d -= h * 3.6; const e = W.at(d, Math.sin(t * 2.3) * 0.8), k = clamp(t * 3) * clamp((life - t) * 2); m.position.set(e.x, e.y, e.z); m.scale.set(k, k, k); m.material.uniforms.k.value = k;
        for (const g of this.g) { if (g.dead || g.st === FALL) continue; const dx = e.x - g.x, dz = e.z - g.z, q = Math.hypot(dx, dz); if (q > 3.3 || g.y - e.y > 7) continue; const F = 28 * pw * this.force() * h * k * (g.chill > 0 && g.k.heavy ? 1.6 : 1) * Math.min(1.25, 2.2 / g.mass + 0.35) * Math.max(g.mass, 1) * 0.8, l = q || 1; g.b.applyImpulse({ x: (-dz / l * 1.15 + dx / l * 0.55) * F, y: F * (g.y - e.y > 3.4 ? -0.4 : 1.25), z: (dx / l * 1.15 + dz / l * 0.55) * F }, true); if (g.st !== DOWN) this.topple(g); g.t = Math.min(g.t, 0.3); g.w += h * 0.25; }
        if (Math.random() < h * 40) { const a = rand(TAU), q = rand(0.6, 2.4); fx.emit({ x: e.x + Math.cos(a) * q, y: e.y + 0.2, z: e.z + Math.sin(a) * q, vx: -Math.sin(a) * 8, vy: rand(2, 6), vz: Math.cos(a) * 8, size: rand(0.2, 0.5), grow: 0.8, life: 0.8, color: [0.92, 0.84, 0.72], a: 0.4, drag: 1 }); } return t < life && d > 0; }, end: () => m.removeFromParent() });
    } else if (id === 'hole') {
      let t = 0; const T = 2.7, y = c.y + 2.6, r = 7; sfx('vortex');
      this.act.push({ step: h => { t += h; const k = smooth(0, 0.5, t) * (1 - smooth(T - 0.12, T, t)); this.hole = { x: c.x, y, z: c.z, r: 0.95, k }; this.shake = Math.max(this.shake, 0.22 * k);
        for (const g of this.g) { if (g.dead || g.y < c.y - 9) continue; const dx = c.x - g.x, dy = y - g.y, dz = c.z - g.z, q = Math.hypot(dx, dy, dz); if (q > r) continue; if (g.st === WALK || g.st === RISE) this.topple(g); if (g.dead) continue; if (g.st === DOWN) g.t = 0; const m = Math.min(g.mass, 9 * pw), F = 62 * k * h * m, l = Math.max(q, 0.6), v = g.b.linvel(), dr = 1 - h * 2.4 * k; g.b.setLinvel({ x: v.x * dr + (dx / l + dz / l * 0.45) * F / g.mass, y: v.y * dr + (dy / l * F + 19 * m * h * k) / g.mass, z: v.z * dr + (dz / l - dx / l * 0.45) * F / g.mass }, true); }
        for (let i = 0; i < 2; i++) { const a = rand(TAU), d = rand(3, 6); fx.emit({ x: c.x + Math.cos(a) * d, y: y + rand(-1.5, 1.5), z: c.z + Math.sin(a) * d, vx: -Math.cos(a) * 9 - Math.sin(a) * 5, vz: -Math.sin(a) * 9 + Math.cos(a) * 5, size: 0.08, life: 0.5, color: [4, 1.8, 0.7], type: STREAK, add: 1, stretch: 0.35, drag: 0 }); }
        if (t < T) return true; this.hole = null; this.gfx.flash = 0.6; this.gfx.ca = 0.014; sfx('boom'); this.shake = 1; fx.ring({ x: c.x, y: c.y, z: c.z }, 9, 0xffc890, 0.6, 2.4); this.gfx.wave({ x: c.x, y, z: c.z }, 1.4, 0.7); fx.sparks({ x: c.x, y, z: c.z }, 40, 1.8, [6, 3, 1.2]);
        for (const g of [...this.g]) { if (g.dead) continue; const dx = g.x - c.x, dz = g.z - c.z, q = Math.hypot(dx, dz); if (q > r * 0.75) continue; const a = q > 0.4 ? Math.atan2(dz, dx) : rand(TAU), J = 15 * pw * Math.min(Math.max(g.mass, 1), 3); this.push(g, Math.cos(a) * J, J * 0.3, Math.sin(a) * J, 0.5); } return false; }, end: () => { this.hole = null; } });
    }
  }

  /* ---------- Step ---------- */
  step(h) {
    this.t += h; this.wt += h; this.tilt -= h; this.moon -= h; const G = this.phys.gravity, gim = this.opt.gim, g = this.moon > 0 ? -7.5 : gim === 'moon' ? -9 : -22; let k = this.tilt > 0 ? this.tiltPow * clamp(this.tilt * 4) : 0;
    if (gim === 'quake' && this.tilt <= 0) { const cr = v3().setFromMatrixColumn(this.gfx.cam.matrixWorld, 0); cr.y = 0; this.tiltDir.copy(cr.normalize()); this.rock = Math.sin(this.t * 1.25); k = this.rock * 9.5; }
    G.x = this.tiltDir.x * k; G.y = g; G.z = this.tiltDir.z * k; this.phys.gravity = G;
    if (this.born.length) { for (const o of this.born) { const g = this.spawn('gnome', o.s, 0); if (!g) continue; g.k = { ...g.k, pts: 15 }; g.b.setTranslation({ x: o.x, y: o.y, z: o.z }, true); g.b.setLinvel({ x: o.v.x + rand(-1, 1), y: o.v.y, z: o.v.z + rand(-1, 1) }, true); Object.assign(g, { x: o.x, y: o.y, z: o.z, vx: o.v.x, vy: o.v.y, vz: o.v.z, chill: o.q.chill, tar: o.q.tar, w: o.q.w }); if (o.q.light) this.lighten(g); this.topple(g); } this.born.length = 0; }
    this.src = 'tower'; for (const t of this.towers) this.#tower(t, h);
    { const run = this.act; this.act = []; for (const a of run) { this.src = a.src || ''; if (a.step(h)) this.act.push(a); else a.end?.(); } }
    let i = 0; const zones = this.act.filter(a => a.zone); for (const v of shared.ice.value) { const z = zones[i++]; z ? v.set(z.x, z.z, z.r, z.k) : v.set(0, 0, 0, 0); }
    this.phys.timestep = h; this.phys.step();
    this.#props(h); this.src = ''; for (const q of [...this.g]) if (!q.dead) this.#gnome(q, h);
    this.g = this.g.filter(q => !q.dead); if (this.ropes.length) this.ropes = this.ropes.filter(r => !r.cut && !r.a.dead && !r.b.dead);
  }
  // Biome hazards. They only act during waves.
  #hazard(seed) {
    const z = this.opt.haz, W = this.world, fx = this.fx, r = rng(seed ^ 0x7a21), spots = [0.28, 0.52, 0.74].map(k => W.at((k + (r() - 0.5) * 0.1) * W.len)); if (!z) return; let t = 0, side = 1;
    if (z === 'ice' || z === 'tar') for (const c of spots) this.#zone(c.x, c.z, 2.3, Infinity, z === 'ice' ? ICE : TAR);
    if (z === 'vents') spots.forEach((c, i) => { let q = i * 1.9; this.act.push({ src: '', step: h => { if (Math.random() < h * (q > 4.7 ? 30 : 6)) fx.emit({ x: c.x + rand(-0.6, 0.6), y: c.y + 0.1, z: c.z + rand(-0.6, 0.6), vy: rand(0.8, 2), size: rand(0.1, 0.25), life: 0.6, color: [6, 1.8, 0.3], a: 0.8, type: GLOW, add: 0.9 }); if (!this.live || (q += h) < 5.6) return true; q = 0; sfx('whoosh'); fx.ring(c, 2.6, 0xff7a2a, 0.4, 2); this.gfx.boom(c, 0.4); fx.burst(30, { x: c.x, y: c.y + 0.2, z: c.z }, (x, y, z) => ({ vx: x * 2, vy: rand(5, 14), vz: z * 2, size: rand(0.25, 0.5), life: rand(0.4, 0.8), color: [6, 2, 0.35], a: 0.8, type: GLOW, add: 0.9, g: 8 })); for (const g of [...this.g]) if (!g.dead && g.st !== FALL && Math.hypot(g.x - c.x, g.z - c.z) < 1.8) this.burn(g, 2.5); return true; } }); });
    if (z === 'tide') this.act.push({ src: '', step: h => { if (!this.live || (t += h) < 8) return true; t = 0; side = -side; sfx('splash'); for (let s = 0; s < W.len; s += 1.1) { const e = W.at(s, HALF * side); for (let i = 0; i < 2; i++) fx.emit({ x: e.x, y: e.y + rand(0.1, 0.6), z: e.z, vx: -e.r.x * side * rand(5, 10), vy: rand(1, 3), vz: -e.r.z * side * rand(5, 10), size: rand(0.2, 0.45), grow: 0.5, life: rand(0.4, 0.8), color: [0.75, 1.15, 1.35], a: 0.55, g: 7 }); } for (const g of [...this.g]) if (!g.dead && g.st !== FALL) { const q = W.right[g.near?.i ?? 0]; this.push(g, -q.x * side * 3.4, 0.8, -q.z * side * 3.4, 0.08, 'water'); this.soak(g, 4); } return true; } });
    if (z === 'bolt') this.act.push({ src: '', step: h => { if (!this.live || (t += h) < 5.5) return true; t = 0; this.gfx.flash = 0.2; const a = this.towers.filter(q => q.stun <= 0), b = this.g.filter(g => !g.dead && g.st !== FALL && g.st !== DIG && !g.k.boss); if (a.length && Math.random() < 0.3) { const q = pick(a); q.stun = 2.5; sfx('zap'); this.bolt({ x: q.pad.x, y: q.pad.y + 12, z: q.pad.z }, { x: q.pad.x, y: q.pad.y + 1.2, z: q.pad.z }); this.hooks.jam?.(q); } else if (b.length) this.zap(pick(b), 9, 3); return true; } });
  }
  draw(dt) {
    gnomeTime.value += dt; const m = this.mesh, a = m.at; let i = 0, j = 0;
    for (const g of this.g) {
      const r = g.b.rotation(), p = g.b.translation(); Q.set(r.x, r.y, r.z, r.w); const wad = g.st === WALK ? Math.sin(g.phase) : 0; if (wad) Q.multiply(Q2.setFromAxisAngle(P.set(0, 0, 1), wad * 0.11));
      const big = g.k.boss ? 1.05 : 1.24; P.set(0, FEET * g.sc * (big - 1), 0).applyQuaternion(Q); M.compose(P.set(P.x + p.x, P.y + p.y + (g.k.pogo ? 0.3 * g.sc : 0) + Math.abs(wad) * 0.045 * g.sc, P.z + p.z), Q, S.setScalar(g.sc * big)); m.setMatrixAt(i, M);
      // Hat lags behind the body.
      Q2.copy(Q).invert(); P.set(g.vx, g.vy * 0.5, g.vz).applyQuaternion(Q2); g.bx = damp(g.bx, clamp(-P.x * 0.055, -0.9, 0.9) + wad * 0.1, 10, dt); g.bz = damp(g.bz, clamp(-P.z * 0.055, -0.9, 0.9), 10, dt);
      a.iA.setXYZW(i, g.phase, g.flail, g.sq, g.hat ? 0 : 1); a.iB.setXYZW(i, g.bx, g.bz, (g.shell > 0 ? g.bits : g.bits & ~BIT.shards) & (g.out ? ~BIT.flame : ~0) | (g.block > 0 ? BIT.shield : 0) | (g.burn > 0 ? BIT.flame : 0) | (g.k.ghost ? BIT.ghost : 0), g.flash); C1.copy(g.hat ? g.hatC : BALD); C2.copy(g.coat); if (g.chill > 0) { C1.lerp(COLD, 0.6); C2.lerp(COLD, 0.8); } if (g.frozen > 0) { C1.lerp(COLD, 0.92); C2.lerp(COLD, 0.95); } if (g.wet > 0 && g.k.el !== 'water') { C1.lerp(DAMP, 0.45); C2.lerp(DAMP, 0.5); } if (g.burn > 0) { C1.lerp(HOT, 0.5); C2.lerp(HOT, 0.4); } if (g.tar > 0) { C1.lerp(PITCH, 0.85); C2.lerp(PITCH, 0.92); } a.iHat.setXYZ(i, C1.r, C1.g, C1.b); a.iCoat.setXYZ(i, C2.r, C2.g, C2.b); i++;
      if (g.k.totem) for (let u = 1; u < 3 && i < MAXG; u++) { P.set(0, FEET * g.sc * (big - 1) + u * 1.12 * g.sc, 0).applyQuaternion(Q); M.compose(P.set(P.x + p.x, P.y + p.y, P.z + p.z), Q, S.setScalar(g.sc * big * (1 - u * 0.06))); m.setMatrixAt(i, M); a.iA.setXYZW(i, g.phase + u, 0.55, g.sq, 0); a.iB.setXYZW(i, g.bx * 1.5, g.bz * 1.5, 0, g.flash); const h2 = TOTEM[u]; a.iHat.setXYZ(i, h2.r, h2.g, h2.b); const c2 = COATS[(u * 2 + 1) % 6]; a.iCoat.setXYZ(i, c2.r, c2.g, c2.b); i++; }
      for (let u = 0; u < g.balloon && j < 40; u++) { const bs = g.k.boss ? 1.9 : 1.05; M.compose(P.set(p.x + Math.sin(this.t * 1.6 + g.phase + u) * 0.12 + (g.k.boss ? (u - 0.5) * 1.6 : 0), p.y + (g.k.boss ? 4.4 : 2.05 * Math.max(g.sc, 0.8)), p.z), Q.identity(), S.set(bs, bs * 1.14, bs)); this.balloons.setMatrixAt(j++, M); }
    }
    { const L = this.lines; let n = 0; const line = (a, b, w = 1) => { if (n >= 60) return; P.set(b.x - a.x, b.y - a.y, b.z - a.z); const l = P.length() || 0.01; Q.setFromUnitVectors(UP, P.multiplyScalar(1 / l)); L.setMatrixAt(n++, M.compose(P.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), Q, S.set(w, l, w))); }; for (const r of this.ropes) line(r.a, r.b); for (const t of this.towers) if (t.line) { const k = clamp(t.line.t / 0.12), g = t.line.g, a = { x: t.pad.x, y: t.pad.y + 1.3, z: t.pad.z }; line(a, { x: lerp(a.x, g.x, k), y: lerp(a.y, g.y, k), z: lerp(a.z, g.z, k) }, 1.3); } L.count = n; L.instanceMatrix.needsUpdate = true; }
    m.count = i; m.instanceMatrix.needsUpdate = true; for (const k in a) a[k].needsUpdate = true; this.balloons.count = j; this.balloons.instanceMatrix.needsUpdate = true;
    this.world.update(this.t); if (Math.random() < dt * 5) { const p = this.world.house.localToWorld(this.world.chimney.clone()); this.fx.emit({ x: p.x, y: p.y, z: p.z, vx: 0.4, vy: 1.1, size: 0.16, grow: 0.32, life: 2.6, color: [0.95, 0.92, 0.9], a: 0.4, drag: 0.3 }); }
  }
}
const BALD = new THREE.Color(0xe8c49a), COLD = new THREE.Color(0x9fe6fb), PITCH = new THREE.Color(0x100e14), DAMP = new THREE.Color(0x14506e), HOT = new THREE.Color(0xff7a22), C1 = new THREE.Color(), C2 = new THREE.Color(), TOTEM = [0, 0xf4b400, 0x2f6fb0].map(c => new THREE.Color(c));
function twisterMesh() {
  const g = new THREE.CylinderGeometry(2.7, 0.55, 7, 36, 24, true); g.translate(0, 3.5, 0);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ ...premult, side: THREE.DoubleSide, uniforms: { time: shared.time, tNoise: shared.tNoise, tDepth: shared.tDepth, res: shared.res, nf: shared.nf, k: { value: 1 } },
    vertexShader: 'uniform float time; varying vec2 vUv; varying float vZ,vF; void main(){ vUv=uv; vec3 p=position; float h=uv.y; p.x+=sin(time*5.+h*5.)*.55*h; p.z+=cos(time*4.+h*4.)*.55*h; vec4 mv=modelViewMatrix*vec4(p,1.); vZ=-mv.z; vF=abs(normalize(normalMatrix*normal).z); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'precision highp sampler3D; uniform sampler3D tNoise; uniform sampler2D tDepth; uniform vec2 res,nf; uniform float time,k; varying vec2 vUv; varying float vZ,vF; void main(){ float d=texture(tDepth,gl_FragCoord.xy/res).x; float z=nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); float n=texture(tNoise,vec3(vUv.x*2.+time*1.5+vUv.y*.9,vUv.y*.55-time*.35,.2)).g; float a=smoothstep(.36,.68,n)*smoothstep(0.,.08,vUv.y)*smoothstep(1.,.65,vUv.y)*(.25+.75*vF)*k*.85*clamp((z-vZ)*1.5,0.,1.); vec3 c=mix(vec3(.62,.56,.52),vec3(1.35,1.2,1.05),n*1.2-.1); gl_FragColor=vec4(c*a,a); }' }));
}
