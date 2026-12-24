// Authoritative match simulation. Runs on the host (or alone in single player) and in Node for balance tests.
import { BOUNDS, GUNS, GUN_KEYS, MAPS, MODES, SHIPS, SHIP_KEYS, SPECIALS } from './data.js';
import { makeTerrain } from './terrain.js';
import { add, clamp, cross, dirOf, dist, dot, len, lerp, norm, rng, rot, scale, sub, unrot, v3, wrap, yawOf, yawQuat } from './util.js';

export const DT = 1 / 60, G = 9.8, LETHAL = 1.22; // LETHAL scales all gun damage
export const DOCK_R = 48, WELL_R = 46, CRATE_R = 17;
const T_TERRAIN = 1, T_TEAM = [2, 4], group = (member, filter) => (member << 16) | filter;
export const PART = { ARMOUR: 0, HULL: 1, BALLOON: 2, ENGINE: 3, GUN: 5, FIRE: 10 }; // engines 3-4, guns 5-9

export const neutral = () => ({ thr: 0, turn: 0, climb: 0, boost: 0, fire: 0, aim: v3() });

// Directions for every pellet of a shot. Host and clients call this with the same seed.
export function pellets(gun, dir, seed) {
  const r = rng(seed), out = [], n = gun.pellets || 1, side = norm(cross(dir, Math.abs(dir.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0))), up = cross(side, dir);
  for (let i = 0; i < n; i++) { const a = r() * 6.2832, s = Math.sqrt(r()) * gun.spread; out.push(norm(add(add(dir, side, Math.cos(a) * s), up, Math.sin(a) * s))); }
  return out;
}
// Launch direction that drops the shell onto the point.
export function ballistic(gun, from, to) {
  const d = sub(to, from), h = Math.hypot(d.x, d.z), t = Math.hypot(h, d.y) / gun.speed;
  return norm({ x: d.x, y: d.y + 0.5 * G * gun.drop * t * t, z: d.z });
}
export const flight = (gun, d) => d / gun.speed;

export function makeShip(id, team, kind, loadout) {
  const s = { id, team, p: v3(), q: { x: 0, y: 0, z: 0, w: 1 }, v: v3(), w: v3(), dead: true, respawn: 0, thr: 0, turn: 0, climb: 0, boosting: false, spOn: 0, spCd: 0, steam: 1, fire: 0, order: 0, work: 0, broken: 0, armour: 0, hull: 0, balloon: 0, eng: [0, 0], guns: [], carry: false, kills: 0, deaths: 0, dmg: 0, obj: 0, pilot: null, gunner: null, name: '', protect: 0 };
  outfit(s, kind, loadout); return s;
}
export function outfit(s, kind, loadout) {
  s.kind = kind; s.spec = SHIPS[kind]; s.loadout = s.spec.slots.map((sl, i) => { const g = loadout?.[i]; return GUNS[g]?.size === sl.size ? g : s.spec.loadout[i]; });
  s.guns = s.loadout.map((k, i) => ({ key: k, gun: GUNS[k], slot: s.spec.slots[i], hp: s.spec.gunHp, ammo: GUNS[k].clip, reload: 0, cd: 0, yaw: 0, pitch: 0, want: null }));
  s.next = { kind, loadout: s.loadout };
}

// In training the practice ship only appears when the tutorial places it.
const train = (sim, s) => sim.train && s.team === 1;

export class Sim {
  constructor(R, { mode, map, size = 4, level = 1, seed = 1, train = false }) {
    this.R = R; this.mode = mode; this.map = map; this.size = size; this.level = level; this.seed = seed; this.train = train;
    this.md = MODES[mode]; this.def = MAPS[map]; this.terrain = makeTerrain(map); this.r = rng(seed);
    this.t = 0; this.time = 0; this.phase = 'warm'; this.phaseT = train ? 0.3 : 5; this.score = [0, 0]; this.winner = -1;
    this.events = []; this.shots = []; this.nextShot = 1; this.tethers = []; this.owner = new Map();
    const w = this.world = new R.World({ x: 0, y: 0, z: 0 }); w.timestep = DT; this.eq = new R.EventQueue(true);
    for (const o of this.terrain.parts) for (const c of o.copies) {
      const b = w.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(c.x, o.y, c.z).setRotation(yawQuat(c.flip > 0 ? 0 : Math.PI)));
      w.createCollider(R.ColliderDesc.trimesh(o.mesh.pos, o.mesh.idx).setFriction(0.5).setRestitution(0.25).setCollisionGroups(group(T_TERRAIN, 0xffff)), b);
    }
    this.wells = mode === 'wells' ? this.def.wells.map(p => ({ p: v3(...p), own: -1, cap: 0, n: [0, 0] })) : [];
    this.crate = mode === 'cargo' ? { p: v3(), v: v3(), by: -1, state: 0, t: 6, spot: 0 } : null;
    this.docks = [0, 1].map(t => v3(this.def.dock.x * (t ? 1 : -1), this.def.dock.y + 20, this.def.dock.z * (t ? 1 : -1)));
    this.wind = v3();
    this.ships = Array.from({ length: size * 2 }, (_, i) => makeShip(i, i % 2, SHIP_KEYS[Math.floor(this.r() * 4)]));
  }
  emit(...e) { this.events.push(e); }

  spawn(s, first) {
    outfit(s, s.next.kind, s.next.loadout);
    const sp = s.spec, d = this.docks[s.team], n = s.id >> 1, sgn = s.team ? 1 : -1, yaw = s.team ? Math.PI / 2 : -Math.PI / 2;
    const off = (n - (this.size - 1) / 2) * 38; s.p = v3(d.x - sgn * 34, d.y + 8 + (n % 2) * 7, d.z + off); s.q = yawQuat(yaw); s.v = v3(); s.w = v3();
    s.dead = false; s.armour = sp.armour; s.hull = sp.hull; s.balloon = sp.balloon; s.eng = [sp.engine, sp.engine]; s.broken = 0; s.fire = 0; s.steam = 1; s.spOn = 0; s.spCd = 0; s.protect = first ? 0 : 4; s.thr = 0; s.carry = false; s.lastHit = -9; s.lastBy = -1; s.lastByT = -99; s.assist = {}; s.workT = 0; s.work = 0;
    this.#body(s); this.emit('spawn', s.id);
  }
  // Swap a ship for a fresh one at the dock without counting a death.
  recall(s) { if (this.crate?.by === s.id) this.#loose(s); this.tethers = this.tethers.filter(t => t.a !== s.id && t.b !== s.id); this.spawn(s, this.phase === 'warm'); }
  // Training only: put a ship somewhere, or take it away without a wreck.
  place(s, fit, p, yaw) { s.next = { kind: fit.kind, loadout: [...fit.loadout] }; this.spawn(s, true); s.p = { ...p }; s.q = yawQuat(yaw); this.#body(s); }
  park(s) { if (s.dead) { s.respawn = Infinity; return; } this.tethers = this.tethers.filter(t => t.a !== s.id && t.b !== s.id); s.dead = true; s.respawn = Infinity; this.#drop(s); }
  // Continue a match from a client's copy, used when the host drops out.
  restore(r) {
    this.started = true; for (const k of ['t', 'time', 'phase', 'phaseT', 'winner']) this[k] = r[k]; this.score = [...r.score]; this.nextShot = 1e6 + Math.floor(r.t * 1000); if (this.crate) Object.assign(this.crate, r.crate, { floor: this.def.wells[r.crate.spot]?.[1] ?? 40, seen: 1 }); this.tethers = r.tethers.map(t => ({ ...t }));
    this.wells.forEach((w, i) => Object.assign(w, { own: r.wells[i].own, cap: r.wells[i].cap }));
    for (const s of this.ships) {
      const o = r.ships[s.id]; outfit(s, o.kind, o.loadout); for (const k of ['p', 'q', 'v', 'w', 'dead', 'respawn', 'thr', 'armour', 'hull', 'balloon', 'broken', 'fire', 'order', 'work', 'steam', 'spOn', 'spCd', 'carry', 'kills', 'deaths', 'obj', 'dmg']) s[k] = o[k]; s.eng = [...o.eng]; s.lastHit = -9; s.lastBy = -1; s.lastByT = -99; s.assist = {}; s.workT = 0;
      s.guns.forEach((g, i) => { const n = o.guns[i]; Object.assign(g, { hp: n.hp, yaw: n.yaw, pitch: n.pitch, ammo: n.ammo, reload: n.reload }); }); if (!s.dead) this.#body(s);
    }
  }
  #body(s) {
    const R = this.R, sp = s.spec, w = this.world, L = sp.len, B = sp.beam, bag = sp.bag, m = sp.mass;
    this.#drop(s);
    const I = v3(m * (L * L + 120) / 14, m * (L * L + B * B) / 12, m * (B * B + 130) / 14); s.I = I;
    const b = s.body = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(s.p.x, s.p.y, s.p.z).setRotation(s.q).setLinvel(s.v.x, s.v.y, s.v.z).setCanSleep(false).setCcdEnabled(true).setAdditionalMassProperties(m, v3(0, 0, 0), I, { x: 0, y: 0, z: 0, w: 1 }));
    const g = group(T_TEAM[s.team], 0xffff), put = (d, part, x, y, z, solid = true) => {
      d.setTranslation(x, y, z).setDensity(0).setFriction(0.3).setRestitution(0.3).setCollisionGroups(solid ? g : group(T_TEAM[s.team], 0x8000));
      if (solid) d.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(m * 25);
      const c = w.createCollider(d, b); this.owner.set(c.handle, { s, part }); return c;
    };
    put(R.ColliderDesc.cuboid(B * 0.5, sp.depth * 0.36, L * 0.32), PART.HULL, 0, -sp.depth * 0.3, L * 0.08);
    put(R.ColliderDesc.cuboid(B * 0.27, sp.depth * 0.34, L * 0.16), PART.HULL, 0, -sp.depth * 0.28, -L * 0.36);
    put(R.ColliderDesc.cuboid(B * 0.24, sp.depth * 0.18, L * 0.36), PART.HULL, 0, -sp.depth * 0.82, 0);
    const caps = bag.n === 2 ? [-bag.x, bag.x] : [0];
    for (const x of caps) put(R.ColliderDesc.capsule(bag.l / 2 - bag.r, bag.r * 0.95).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }), PART.BALLOON, x, bag.y, bag.z);
    sp.engines.forEach((e, i) => put(R.ColliderDesc.cuboid(1, 1, 1.9), PART.ENGINE + i, ...e));
    s.guns.forEach((q, i) => put(R.ColliderDesc.cuboid(0.8, 0.9, 1), PART.GUN + i, q.slot.x, q.slot.y + 0.9, q.slot.z, false));
  }
  #drop(s) { if (!s.body) return; for (let i = 0; i < s.body.numColliders(); i++) this.owner.delete(s.body.collider(i).handle); this.world.removeRigidBody(s.body); s.body = null; }

  // inputs: Map ship id -> { pilot, gunner } filled by the session or the bots.
  step(inputs) {
    this.t += DT; this.phaseT -= DT;
    if (this.phase === 'warm') { if (!this.started) { this.started = true; for (const s of this.ships) if (train(this, s)) s.respawn = Infinity; else this.spawn(s, true); } if (this.phaseT <= 0) { this.phase = 'play'; this.emit('go'); } }
    else if (this.phase === 'play') { this.time += DT; this.#rules(); }
    const wk = this.def.wind; this.wind = v3(Math.sin(this.t * 0.05) * wk, 0, Math.cos(this.t * 0.037) * wk);
    for (const s of this.ships) {
      if (s.dead) { s.respawn -= DT; if (s.respawn <= 0 && this.phase === 'play') this.spawn(s); continue; }
      this.#fly(s, inputs[s.id]?.pilot || neutral());
      if (!s.dead) this.#gunnery(s, inputs[s.id] || {});
      this.#crew(s);
    }
    this.#tether();
    this.world.step(this.eq);
    for (const s of this.ships) if (s.body) { const p = s.body.translation(), q = s.body.rotation(), v = s.body.linvel(), w = s.body.angvel(); s.pp = s.p; s.pq = s.q; s.p = v3(p.x, p.y, p.z); s.q = { x: q.x, y: q.y, z: q.z, w: q.w }; s.v = v3(v.x, v.y, v.z); s.w = v3(w.x, w.y, w.z); }
    this.eq.drainContactForceEvents(e => this.#bump(this.owner.get(e.collider1()), this.owner.get(e.collider2()), e.totalForceMagnitude() * DT, e));
    this.#fly_shots();
  }

  engineEff(s) { return s.eng.map((e, i) => (s.broken & (1 << (PART.ENGINE + i)) ? 0.08 : 0.45 + 0.55 * e / s.spec.engine)); }
  #fly(s, inp) {
    const b = s.body, sp = s.spec, m = sp.mass, frozen = this.phase === 'warm', ax = v => rot(s.q, v);
    s.thr = frozen ? 0 : clamp(inp.thr, -0.5, 1); s.turn = clamp(inp.turn, -1, 1); s.climb = clamp(inp.climb, -1, 1);
    s.spOn = Math.max(0, s.spOn - DT); s.spCd = Math.max(0, s.spCd - DT); s.protect = Math.max(0, s.protect - DT);
    if (inp.special && s.spCd <= 0 && !frozen) { const x = SPECIALS[sp.special]; s.spOn = x.time; s.spCd = x.cd; this.emit('special', s.id); }
    const over = s.spOn > 0 && sp.special === 'overburn', ram = s.spOn > 0 && sp.special === 'ram';
    // Boost burns the steam gauge. An empty gauge has to recover to 25% before it works again.
    s.boosting = !!inp.boost && s.steam > (s.boosting ? 0 : 0.25) && s.thr > 0.1;
    s.steam = clamp(s.steam + (s.boosting ? -DT / 4.5 : DT / 11));
    const mul = (s.boosting ? 1.45 : 1) * (over ? 1.55 : 1) * (ram ? 1.9 : 1) * (s.carry ? 0.78 : 1), eff = this.engineEff(s);
    const fwd = ax(v3(0, 0, -1)), right = ax(v3(1, 0, 0)), up = ax(v3(0, 1, 0));
    b.resetForces(false); b.resetTorques(false);
    const thr = ram ? 1 : s.thr, F = m * sp.accel * thr * mul * 0.5;
    sp.engines.forEach((e, i) => { const at = add(s.p, ax(v3(e[0] * 0.55, 0, e[2]))); b.addForceAtPoint(scale(fwd, F * eff[i]), at, true); });
    // Drag against the moving air, much stronger sideways than ahead.
    const rel = sub(s.v, this.wind), vf = dot(rel, fwd), vs = dot(rel, right), c = sp.accel / (sp.speed * sp.speed);
    let f = add(scale(fwd, -m * (c * Math.abs(vf) * vf + 0.03 * vf)), right, -m * (0.75 * vs + 0.03 * Math.abs(vs) * vs));
    // Lift: the pilot trims it, a torn balloon loses it.
    const pop = !!(s.broken & (1 << PART.BALLOON)), lift = pop ? 0 : 0.45 + 0.55 * s.balloon / sp.balloon, sink = pop ? 5.2 : (1 - lift) * 0.9;
    const climb = (frozen ? 0 : s.climb) * sp.climb * (s.climb > 0 ? lift * (s.carry ? 0.85 : 1) : 1.15), k = pop ? 0.62 : 1.25;
    let ay = (climb - s.v.y) * k - sink; if (pop) ay = -s.v.y * 0.62 - sink + Math.min(s.climb, 0) * 2;
    // World edges push back instead of blocking.
    const R = Math.hypot(s.p.x, s.p.z); if (R > BOUNDS.r) f = add(f, v3(-s.p.x / R, 0, -s.p.z / R), m * Math.min((R - BOUNDS.r) * 0.35, 16));
    if (s.p.y > BOUNDS.top) ay -= Math.min((s.p.y - BOUNDS.top) * 0.4, 14);
    f.y += m * ay; b.addForce(f, true);
    // Attitude: the hull hangs under the balloon, leans into turns and noses into climbs.
    const lw = unrot(s.q, s.w), speedK = clamp(0.45 + 0.55 * Math.abs(vf) / (sp.speed * 0.6)), effA = 0.55 + 0.45 * Math.max(...eff);
    const rate = (frozen ? 0 : s.turn) * sp.turn * speedK * effA * (ram ? 0.35 : 1) * (s.boosting ? 0.8 : 1), yawA = (rate - lw.y) * 2.1;
    const bank = clamp(lw.y * vf * 0.018, -0.22, 0.22), nose = clamp(s.v.y * 0.011 + (thr - vf / sp.speed) * 0.05, -0.2, 0.2);
    const flat = norm(v3(fwd.x, 0, fwd.z)), side = v3(-flat.z, 0, flat.x), want = norm(add(add(v3(0, 1, 0), side, -bank), flat, -nose)), e = unrot(s.q, cross(up, want));
    const acc = v3(e.x * 3.4 - lw.x * 1.5, yawA, e.z * 3.4 - lw.z * 1.5); b.addTorque(rot(s.q, v3(acc.x * s.I.x, acc.y * s.I.y, acc.z * s.I.z)), true);
    if (s.p.y < BOUNDS.floor) { this.harm(s, PART.HULL, (22 + (BOUNDS.floor - s.p.y) * 3) * DT, null, -1, true); if (!s.dead && s.p.y < BOUNDS.crush) this.kill(s, this.t - s.lastByT < 20 ? s.lastBy : -1); }
    // Docked: quick repairs, including the hull.
    const d = this.docks[s.team]; s.docked = dist(s.p, d) < DOCK_R && len(s.v) < 9 && this.t - s.lastHit > 4;
    if (s.docked && !s.dead) { s.hull = Math.min(sp.hull, s.hull + sp.hull * 0.09 * DT); this.fix(s, PART.ARMOUR, sp.armour * 0.09 * DT); this.fix(s, PART.BALLOON, sp.balloon * 0.09 * DT); s.fire = Math.max(0, s.fire - DT * 2); }
  }

  // Which seat controls a gun: on a two-player ship the pilot keeps the helm gun.
  seatOf(s, i) { return s.gunner != null && !(s.pilot != null && s.guns[i].slot.helm) ? 'gunner' : 'pilot'; }
  muzzle(s, i) { const q = s.guns[i].slot; return add(s.p, rot(s.q, v3(q.x, q.y + 1.25, q.z))); }
  // Direction a gun needs, relative to its slot. ok: inside the arc.
  solve(s, i, aim) {
    const q = s.guns[i], d = unrot(s.q, ballistic(q.gun, this.muzzle(s, i), aim)), yaw = Math.atan2(-d.x, -d.z), pitch = Math.asin(clamp(d.y, -1, 1)), rel = wrap(yaw - q.slot.yaw);
    return { rel, pitch, ok: Math.abs(rel) < q.slot.arc && pitch > -0.7 && pitch < 0.75 };
  }
  #gunnery(s, inp) {
    const crewed = s.pilot != null && s.gunner != null;
    s.guns.forEach((q, i) => {
      const down = s.broken & (1 << (PART.GUN + i)), c = inp[this.seatOf(s, i)] || neutral();
      q.cd -= DT; if (q.reload > 0) { if (!down) { q.reload -= DT * (crewed ? 1.12 : 1); if (q.reload <= 0) { q.ammo = q.gun.clip; q.reload = 0; } } }
      else if (c.reload && q.ammo < q.gun.clip) q.reload = q.gun.reload;
      if (down) return;
      const a = this.solve(s, i, c.aim), r = 2.6 * DT; let on = false;
      if (a.ok) { const dy = a.rel - q.yaw, dp = a.pitch - q.pitch; q.yaw += clamp(dy, -r, r); q.pitch += clamp(dp, -r, r); on = Math.abs(dy) < 0.03 && Math.abs(dp) < 0.03; }
      else { q.yaw += clamp(-q.yaw, -r, r); q.pitch += clamp(-q.pitch, -r, r); }
      q.on = on;
      if (!c.fire || !on || q.cd > 0 || q.reload > 0 || this.phase !== 'play') return;
      if (c.hold && c.hold(i)) return;
      q.ammo--; q.cd = q.gun.every; if (q.ammo <= 0) q.reload = q.gun.reload;
      const from = this.muzzle(s, i), dir = rot(s.q, dirOf(q.slot.yaw + q.yaw, q.pitch)), seed = (this.r() * 1e6) | 0; s.protect = 0;
      this.#shoot(s, i, add(from, dir, 1.6), dir, seed); s.body.applyImpulseAtPoint(scale(dir, -q.gun.dmg * (q.gun.pellets || 1) * (q.gun.speed / 300) * 0.05), from, true);
    });
  }
  #shoot(s, i, p, dir, seed) {
    const gun = s.guns[i].gun, id = this.nextShot;
    for (const d of pellets(gun, dir, seed)) this.shots.push({ id: this.nextShot++, gun, by: s.id, team: s.team, p, v: scale(d, gun.speed), from: p, t: 0, life: gun.mine || gun.range / gun.speed });
    this.emit('shot', id, s.id, i, gun.i, seed, ...[p.x, p.y, p.z].map(n => Math.round(n * 100) / 100), ...[dir.x, dir.y, dir.z].map(n => Math.round(n * 1e4) / 1e4));
  }
  #fly_shots() {
    const R = this.R, keep = [];
    for (const o of this.shots) {
      const g = o.gun; o.t += DT;
      if (g.mine) { const k = Math.exp(-DT * 0.75); o.v = scale(o.v, k); } else o.v.y -= G * g.drop * DT;
      const sp = len(o.v), step = sp * DT, dir = sp > 0.01 ? scale(o.v, 1 / sp) : v3(0, 1, 0), armed = dist(o.p, o.from) >= (g.arm || 0);
      const enemies = this.ships.filter(s => !s.dead && s.team !== o.team);
      let hit = null;
      if (g.mine) { if (o.t > 1.5) for (const s of enemies) if (this.near(s, o.p) < 5) { hit = { p: o.p, own: { s, part: PART.HULL } }; break; } }
      if (!hit) {
        const ray = new R.Ray(o.p, dir), h = this.world.castRay(ray, step + 0.05, true, undefined, group(0xffff, T_TERRAIN | T_TEAM[1 - o.team]), undefined, this.ships[o.by].body || undefined);
        if (h) hit = { p: add(o.p, dir, h.timeOfImpact), own: this.owner.get(h.collider.handle) };
        else if (g.prox && armed) for (const s of enemies) if (this.near(s, o.p) < g.prox) { hit = { p: o.p, own: { s, part: PART.HULL }, air: true }; break; }
      }
      if (hit) { this.#impact(o, hit, dir, armed); continue; }
      o.p = add(o.p, dir, step);
      if (o.t < o.life) keep.push(o); else this.emit('end', o.id, ...this.#r(o.p), g.aoe ? 1 : 0);
    }
    this.shots = keep;
  }
  #r(p) { return [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.z * 10) / 10]; }
  // Distance from a point to the skin of a ship.
  near(s, p) {
    const l = unrot(s.q, sub(p, s.p)), sp = s.spec, z = Math.max(Math.abs(l.z) - sp.len * 0.42, 0), h = Math.hypot(Math.max(Math.abs(l.x) - sp.beam / 2, 0), Math.max(Math.abs(l.y + sp.depth / 2) - sp.depth / 2, 0), z), bag = sp.bag;
    return Math.min(h, Math.hypot(Math.max(Math.abs(l.x) - (bag.x || 0), 0), l.y - bag.y, Math.max(Math.abs(l.z - bag.z) - bag.l / 2 + bag.r, 0)) - bag.r);
  }
  #impact(o, hit, dir, armed) {
    const g = o.gun, w = hit.own, s = w?.s, dud = g.arm && !armed ? 0.2 : 1, by = o.by;
    this.emit('hit', o.id, ...this.#r(hit.p), s ? s.id : -1, s ? w.part : -1, by, g.i);
    if (s) {
      const parts = g.aoe && dud === 1 ? 0.75 : 1;
      this.harm(s, w.part, g.dmg * parts * dud, g, by);
      if (!s.dead) { s.body.applyImpulseAtPoint(scale(dir, g.dmg * 0.14), hit.p, true); if (g.fire && this.r() < g.fire && s.protect <= 0) s.fire = Math.min(12, s.fire + 1); }
      if (!s.dead && g.tether) { this.tethers = this.tethers.filter(t => t.a !== by); this.tethers.push({ a: by, b: s.id, t: g.tether, l: Math.max(35, dist(this.ships[by].p, s.p) * 0.55), at: unrot(s.q, sub(hit.p, s.p)) }); }
    }
    if (g.aoe && dud === 1) for (const e of this.ships) {
      if (e.dead || e.team === o.team) continue; const d = this.near(e, hit.p); if (d > g.aoe) continue;
      const k = 1 - Math.max(d, 0) / g.aoe, l = unrot(e.q, sub(hit.p, e.p)), close = (x, y, z) => Math.hypot(l.x - x, l.y - y, l.z - z) < g.aoe;
      if (e !== s) this.harm(e, l.y > e.spec.bag.y - e.spec.bag.r - 1 ? PART.BALLOON : PART.HULL, g.dmg * k * 0.75, g, by);
      if (!e.dead) e.spec.engines.forEach((n, i) => { if (close(...n)) this.harm(e, PART.ENGINE + i, g.dmg * 0.3, g, by); });
      if (!e.dead) e.guns.forEach((q, i) => { if (close(q.slot.x, q.slot.y, q.slot.z)) this.harm(e, PART.GUN + i, g.dmg * 0.3, g, by); });
      if (!e.dead) e.body.applyImpulseAtPoint(scale(norm(sub(e.p, hit.p)), g.dmg * k * 0.25), hit.p, true);
    }
  }

  harm(s, part, dmg, g, by, storm) {
    if (s.dead || this.phase === 'end' || (s.protect > 0 && !storm)) return;
    if (s.spOn > 0 && s.spec.special === 'brace') dmg *= 0.45;
    if (g) dmg *= LETHAL;
    const m = g?.mult || { armour: 1, hull: 1, balloon: 1, parts: 1 }, brk = (p, fn) => { if (!(s.broken & (1 << p))) { s.broken |= 1 << p; s.workT = 0; this.emit('break', s.id, p); fn?.(); } }; let done = 0;
    if (part === PART.HULL || part === PART.ARMOUR) {
      if (storm || s.broken & 1) { done = Math.min(s.hull, dmg * m.hull); s.hull -= done; }
      else { done = Math.min(s.armour, dmg * m.armour); s.armour -= done; if (s.armour <= 0) brk(PART.ARMOUR); }
    } else if (part === PART.BALLOON) { done = Math.min(s.balloon, dmg * m.balloon); s.balloon -= done; if (s.balloon <= 0) brk(PART.BALLOON); }
    else if (part < PART.GUN) { const i = part - PART.ENGINE; done = Math.min(s.eng[i], dmg * m.parts); s.eng[i] -= done; if (s.eng[i] <= 0) brk(part); }
    else { const q = s.guns[part - PART.GUN]; done = Math.min(q.hp, dmg * m.parts); q.hp -= done; if (q.hp <= 0) brk(part); }
    if (done > 0 && !storm) s.lastHit = this.t;
    if (by >= 0 && done > 0) { const a = this.ships[by]; if (a.team !== s.team) { a.dmg += done; s.lastBy = by; s.lastByT = this.t; s.assist[by] = this.t; } }
    if (s.hull <= 0) this.kill(s, this.t - s.lastByT < 20 ? s.lastBy : -1);
  }
  kill(s, by) {
    if (s.dead) return; s.dead = true; s.deaths++; s.respawn = train(this, s) ? Infinity : 7; s.fire = 0;
    this.emit('die', s.id, by, ...this.#r(s.p));
    const helpers = Object.keys(s.assist).filter(k => +k !== by && this.t - s.assist[k] < 12); for (const k of helpers) this.ships[k].obj += 2;
    if (by >= 0) this.ships[by].kills++;
    if (this.phase === 'play') { if (this.mode === 'kills') this.score[1 - s.team]++; if (this.mode === 'wells' && by >= 0) this.score[1 - s.team] += 5; }
    if (this.crate?.by === s.id) this.#loose(s);
    this.tethers = this.tethers.filter(t => t.a !== s.id && t.b !== s.id); s.carry = false; this.#drop(s);
  }
  #bump(a, b, J, e) {
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!x || x.s.dead) continue; const s = x.s, dv = J / s.spec.mass; if (dv < 1.1 || (y && y.s.team === s.team)) continue;
      let dmg = (dv - 0.8) * 26; const foe = y && !y.s.dead ? y.s : null;
      if (foe) { dmg *= foe.spec.ram ? (foe.spOn > 0 ? 3.4 : 2) : 1.1; if (s.spec.ram && unrot(s.q, sub(foe.p, s.p)).z < -6) dmg *= 0.3; }
      if (this.t - (s.bumpT || -9) > 0.25) { s.bumpT = this.t; this.emit('bump', s.id, foe ? foe.id : -1, Math.round(dv * 10) / 10); }
      this.harm(s, x.part === PART.BALLOON ? PART.BALLOON : PART.HULL, Math.min(dmg, 420), null, foe ? foe.id : -1);
    }
  }
  #tether() {
    this.tethers = this.tethers.filter(t => {
      t.t -= DT; const a = this.ships[t.a], b = this.ships[t.b]; if (t.t <= 0 || a.dead || b.dead) return false;
      const pa = add(a.p, rot(a.q, v3(0, 0, -a.spec.len * 0.35))), pb = add(b.p, rot(b.q, t.at)), d = sub(pb, pa), l = len(d); if (l > 260) return false;
      if (l > t.l) { const n = scale(d, 1 / l), va = dot(sub(b.v, a.v), n), F = clamp((l - t.l) * 9 + va * 14, 0, 420); a.body.addForceAtPoint(scale(n, F), pa, true); b.body.addForceAtPoint(scale(n, -F), pb, true); }
      return true;
    });
  }

  // The deckhand works on one part at a time. A broken part has to be rebuilt before it works again.
  fix(s, part, hp) {
    const sp = s.spec, bit = 1 << part;
    if (s.broken & bit) { s.workT += hp / (part === PART.ARMOUR ? sp.armour * 0.36 : part === PART.BALLOON ? sp.balloon * 0.3 : (part < PART.GUN ? sp.engine : sp.gunHp) * 0.55); if (s.workT < 1) return; s.workT = 0; s.broken &= ~bit; hp = 0.4 * this.max(s, part); this.emit('fixed', s.id, part); }
    if (part === PART.ARMOUR) s.armour = Math.min(sp.armour, s.armour + hp); else if (part === PART.BALLOON) s.balloon = Math.min(sp.balloon, s.balloon + hp);
    else if (part < PART.GUN) { const i = part - PART.ENGINE; s.eng[i] = Math.min(sp.engine, s.eng[i] + hp); } else { const q = s.guns[part - PART.GUN]; q.hp = Math.min(sp.gunHp, q.hp + hp); }
  }
  max(s, part) { const p = s.spec; return part === PART.ARMOUR ? p.armour : part === PART.HULL ? p.hull : part === PART.BALLOON ? p.balloon : part < PART.GUN ? p.engine : p.gunHp; }
  hp(s, part) { return part === PART.ARMOUR ? s.armour : part === PART.BALLOON ? s.balloon : part < PART.GUN ? s.eng[part - PART.ENGINE] : s.guns[part - PART.GUN].hp; }
  #crew(s) {
    if (s.dead) return;
    if (s.fire > 0) { const hit = s.lastHit; this.harm(s, PART.BALLOON, s.fire * 2.2 * DT, null, s.lastBy); this.harm(s, PART.HULL, s.fire * 2.4 * DT, null, s.lastBy); s.lastHit = hit; if (s.dead) return; }
    const need = p => (s.broken & (1 << p) ? 1.6 : 1 - this.hp(s, p) / this.max(s, p)), E = [PART.ENGINE, PART.ENGINE + 1], Gs = s.guns.map((_, i) => PART.GUN + i), worst = l => l.reduce((a, b) => (need(b) > need(a) ? b : a));
    let part = [null, PART.ARMOUR, PART.BALLOON, worst(E), worst(Gs), PART.FIRE][s.order], ordered = s.order > 0;
    if (part === PART.FIRE ? s.fire < 0.05 : part != null && need(part) < 0.01) { part = null; ordered = false; }
    if (part == null) {
      const w = [[PART.ARMOUR, 1.25], [PART.BALLOON, 1.3], [worst(E), 0.8], [worst(Gs), 0.75]].map(([p, k]) => [p, need(p) * k + (p === s.work ? 0.15 : 0)]); w.push([PART.FIRE, s.fire > 2 ? s.fire * 0.17 : 0]);
      const top = w.reduce((a, b) => (b[1] > a[1] ? b : a)); part = top[1] > 0.17 ? top[0] : s.work;
      if (top[1] <= 0.17) { s.busy = false; if (s.fire > 0) s.fire = Math.max(0, s.fire - DT * 0.4); return; }
    }
    s.busy = true;
    if (part !== s.work) { s.work = part; s.walk = 0.9; s.workT = 0; }
    if (s.walk > 0) { s.walk -= DT; return; }
    const crewed = s.pilot != null && s.gunner != null, rate = 25 * (s.spec.mass > 40 ? 1.3 : 1) * (ordered ? 1.25 : 1) * (crewed ? 1.35 : 1) * (this.t - s.lastHit > 5 ? 1.5 : 1);
    if (part === PART.FIRE) s.fire = Math.max(0, s.fire - DT * 2.6 * (crewed ? 1.35 : 1)); else this.fix(s, part, rate * DT * (part >= PART.ENGINE ? 0.9 : 1));
  }

  #loose(s) { const c = this.crate; c.by = -1; c.state = 2; c.t = 25; c.p = add(s.p, v3(0, -4, 0)); c.v = scale(s.v, 0.5); s.carry = false; this.emit('crate', 2, s.id); }
  #rules() {
    const held = [0, 1].map(t => this.wells.filter(w => w.own === t).length);
    // The third well adds little and the team holding fewer captures faster, so a lead can be broken.
    if (this.mode === 'wells') for (const t of [0, 1]) this.score[t] += DT * [0, 0.5, 0.9, 1.1][held[t]];
    if (this.mode === 'wells') for (const [i, w] of this.wells.entries()) {
      w.n = [0, 0]; for (const s of this.ships) if (!s.dead && Math.hypot(s.p.x - w.p.x, s.p.z - w.p.z) < WELL_R && Math.abs(s.p.y - w.p.y) < 42) { w.n[s.team]++; s.obj += DT * 0.35; }
      const net = Math.sign(w.n[1] - w.n[0]) * Math.min(Math.abs(w.n[1] - w.n[0]), 3), was = w.own;
      if (net) w.cap = clamp(w.cap + net * DT * (0.09 + 0.035 * Math.abs(net)) * (held[net > 0 ? 1 : 0] < held[net > 0 ? 0 : 1] ? 1.6 : 1), -1, 1); else if (!w.n[0] && !w.n[1]) w.cap = w.own < 0 ? w.cap * (1 - DT * 0.1) : clamp(w.cap + (w.own * 2 - 1) * DT * 0.05, -1, 1);
      if (w.cap >= 1) w.own = 1; else if (w.cap <= -1) w.own = 0; else if (w.own === 1 && w.cap <= 0 || w.own === 0 && w.cap >= 0) w.own = -1;
      if (w.own !== was) this.emit('well', i, w.own, was);
    }
    const c = this.crate;
    if (c) {
      if (c.state === 0) { c.t -= DT; if (c.t <= 0) { const spots = this.def.wells; c.spot = (c.spot + 1 + Math.floor(this.r() * (spots.length - 1))) % spots.length; if (this.score[0] + this.score[1] === 0 && !c.seen) c.spot = 0; c.seen = 1; c.p = v3(...spots[c.spot]); c.p.y += 55; c.v = v3(0, -3, 0); c.state = 1; c.floor = spots[c.spot][1]; this.emit('crate', 1, -1); } }
      else if (c.state === 3) {
        const s = this.ships[c.by]; c.p = add(s.p, rot(s.q, v3(0, -s.spec.depth - 5, 0)));
        if (dist(s.p, this.docks[s.team]) < DOCK_R) { this.score[s.team]++; s.obj += 15; s.carry = false; c.by = -1; c.state = 0; c.t = 5; this.emit('crate', 0, s.id); }
      } else {
        // Parachuting down, or knocked loose and drifting.
        if (c.state === 1) { if (c.p.y > c.floor) c.p.y -= 5 * DT; } else { c.v = scale(c.v, 1 - DT * 0.5); c.v.y = Math.max(c.v.y - 4 * DT, -2.2); const n = add(c.p, c.v, DT); if (this.terrain.dist(n.x, n.y, n.z) > 3) c.p = n; c.t -= DT; if (c.t <= 0 || c.p.y < -8) { c.state = 0; c.t = 3; this.emit('crate', 4, -1); } }
        let best = CRATE_R, by = null; for (const s of this.ships) if (!s.dead) { const d = dist(c.p, add(s.p, v3(0, -2, 0))); if (d < best) { best = d; by = s; } }
        if (by && c.state) { c.by = by.id; c.state = 3; by.carry = true; by.obj += 4; this.emit('crate', 3, by.id); }
      }
    }
    if (this.train) return;
    const [a, b] = this.score, T = this.md.target, over = this.time >= this.md.limit, late = this.time >= this.md.limit + 90;
    if (a >= T || b >= T || (over && Math.floor(a) !== Math.floor(b)) || late) { this.winner = Math.floor(a) === Math.floor(b) ? -1 : a > b ? 0 : 1; this.phase = 'end'; this.phaseT = 14; this.emit('over', this.winner); }
  }
  free() { this.world.free(); this.eq.free(); }
}
