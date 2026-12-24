// Bot captains and gunners. A bot fills every seat no human has taken.
import { BOUNDS, GUNS, SHIPS, SHIP_KEYS } from './data.js';
import { DOCK_R, PART, WELL_R, ballistic, flight, neutral } from './sim.js';
import { add, clamp, dist, len, lerp, norm, rng, rot, scale, smooth, sub, v3, wrap, yawOf } from './util.js';

const SKILL = [{ err: 0.085, react: 1.3, burst: 0.5, range: 0.75, nerve: 0.5 }, { err: 0.042, react: 0.7, burst: 0.75, range: 0.9, nerve: 0.35 }, { err: 0.018, react: 0.3, burst: 0.95, range: 1, nerve: 0.25 }];
export const BOT_NAMES = ['Ada Copperpot', 'Barnaby Flint', 'Cordelia Vane', 'Dunstan Pike', 'Elspeth Marlow', 'Fergus Tarn', 'Greta Holloway', 'Horatio Brill', 'Ines Calloway', 'Jasper Thorne', 'Kitty Ravenhill', 'Lucius Gage', 'Mabel Sprocket', 'Ned Ashdown', 'Odette Farrow', 'Percy Wick'];
const LOADS = {
  wisp: [['gatling', 'flak', 'mines'], ['scatter', 'burner', 'mines'], ['rifle', 'gatling', 'harpoon'], ['flak', 'gatling', 'gatling']],
  corsair: [['cannon', 'gatling', 'gatling', 'scatter'], ['heavyflak', 'gatling', 'gatling', 'mines'], ['rockets', 'flak', 'gatling', 'mines']],
  mauler: [['gatling', 'carronade', 'gatling'], ['gatling', 'heavyflak', 'gatling'], ['burner', 'carronade', 'harpoon'], ['flak', 'cannon', 'gatling']],
  bulwark: [['harpoon', 'cannon', 'gatling', 'cannon', 'gatling'], ['rifle', 'heavyflak', 'gatling', 'heavyflak', 'gatling'], ['gatling', 'carronade', 'flak', 'rockets', 'gatling']],
};

export class Bots {
  constructor(sim) { this.sim = sim; this.r = rng(sim.seed + 99); this.b = sim.ships.map(() => ({ think: this.r() * 0.5, tgt: null, goal: v3(), phase: this.r() * 6.28, noise: v3(), side: this.r() < 0.5 ? 1 : -1, alt: this.r() * 24 - 10, head: 0, seen: 0, retreat: false, slot: 0 })); }
  outfit(s) { const l = LOADS[s.next.kind]; s.next.loadout = l[Math.floor(this.r() * l.length)]; }
  // A mixed fleet: the first ships of each team always differ.
  fleet() { const k = SHIP_KEYS, o = Math.floor(this.r() * 4); for (const s of this.sim.ships) if (s.pilot == null) { s.next.kind = k[((s.id >> 1) + o + s.team * 2) % 4]; this.outfit(s); } }

  #visible(s, e) {
    const d = dist(s.p, e.p); if (d > 520) return false; if (d < 60) return true;
    if (e.spOn > 0 && e.spec.special === 'steam' && d > 90) return false;
    const n = scale(sub(e.p, s.p), 1 / d); for (let t = 16; t < d - 10; t += 16) if (this.sim.terrain.dist(s.p.x + n.x * t, s.p.y + n.y * t, s.p.z + n.z * t) < 1) return false;
    for (const [x, y, z, r] of this.sim.def.clouds) for (const f of [1, -1]) { const c = v3(x * f, y, z * f), a = sub(c, s.p), k = clamp((a.x * n.x + a.y * n.y + a.z * n.z), 0, d), p = add(s.p, n, k); if (Math.hypot(p.x - c.x, (p.y - c.y) * 1.9, p.z - c.z) < r * 0.7) return false; }
    return true;
  }
  #think(s, m, L) {
    const sim = this.sim, foes = sim.ships.filter(e => e.team !== s.team && !e.dead);
    let best = null, bs = 1e9; for (const e of foes) { if (!this.#visible(s, e)) continue; const c = dist(s.p, e.p) * (e === m.tgt ? 0.75 : 1) * (e.carry ? 0.4 : 1) * lerp(0.6, 1, e.hull / e.spec.hull) * (e.broken & 1 ? 0.7 : 1); if (c < bs) { bs = c; best = e; } }
    if (best !== m.tgt) { m.tgt = best; m.seen = sim.t; }
    m.tgtD = best ? dist(best.p, s.p) : 1e9;
    const hurt = s.hull / s.spec.hull; m.retreat = m.retreat ? hurt < 0.85 : hurt < L.nerve && !s.carry && !sim.train && sim.time < sim.md.limit - 60;
    const mates = sim.ships.filter(e => e.team === s.team), rank = mates.indexOf(s), dock = sim.docks[s.team];
    m.fight = true; m.hold = 0; const g = m.goal;
    if (m.retreat || s.carry) { Object.assign(g, dock); m.fight = false; m.hold = s.carry ? 0 : 1; return; }
    if (sim.mode === 'wells') {
      let c = 1e9, w = null; for (const [i, x] of sim.wells.entries()) { const d = dist(s.p, x.p), n = mates.filter((e, j) => e !== s && !e.dead && this.b[e.id].slot === i && (e.pilot == null)).length, k = d * 0.6 + n * 170 + (x.own === s.team ? (x.n[1 - s.team] ? 40 : 190) : 0) - (m.slot === i ? 60 : 0); if (k < c) { c = k; w = x; m.slot = i; } }
      const a = m.phase + sim.t * 0.05 * m.side; Object.assign(g, v3(w.p.x + Math.cos(a) * 24, w.p.y + m.alt * 0.6 + 6, w.p.z + Math.sin(a) * 24)); m.hold = 1; m.anchor = w.p;
    } else if (sim.mode === 'cargo') {
      const c = sim.crate; m.anchor = null;
      if (c.state === 3) { const h = sim.ships[c.by]; Object.assign(g, add(h.p, v3(Math.cos(m.phase) * 45, 6, Math.sin(m.phase) * 45))); if (h.team !== s.team) { m.tgt = h; m.fight = true; } }
      else if (c.state === 0) { const p = sim.def.wells[(c.spot + rank) % 3]; Object.assign(g, v3(p[0], p[1] + 14, p[2])); m.hold = 1; }
      else { Object.assign(g, add(c.p, v3(0, 2, 0))); const nearer = mates.filter(e => e !== s && !e.dead && dist(e.p, c.p) < dist(s.p, c.p)).length; if (nearer >= 2 && best) m.fight = true; else m.fight = m.tgtD < 60 && nearer > 0; }
    } else { m.anchor = null; if (best) Object.assign(g, best.p); else { const f = foes.length ? foes.reduce((a, e) => (dist(a.p, s.p) < dist(e.p, s.p) ? a : e)) : null; Object.assign(g, f ? lerpv(s.p, f.p, 0.7) : v3(0, 90, 0)); } }
  }
  // Best heading near the wanted one that stays clear of rock.
  #steer(s, want, m) {
    const T = this.sim.terrain, v = Math.max(len(s.v), 9), far = v * 4.2 + 18, margin = s.spec.len * 0.6 + 7, base = yawOf(s.q); let best = want, bc = 1e9; m.block = 0;
    for (const o of [0, 0.3, -0.3, 0.65, -0.65, 1.1, -1.1, 1.7, -1.7, 2.6, -2.6]) {
      const a = want + o, dx = -Math.sin(a), dz = -Math.cos(a); let c = Math.abs(o) * 0.8 + Math.abs(wrap(a - base)) * 0.12;
      for (const k of [0.25, 0.5, 0.75, 1]) { const t = far * k; let d = 1e3; for (const y of [-5, 9]) d = Math.min(d, T.dist(s.p.x + dx * t, s.p.y + y + s.v.y * k * 1.5, s.p.z + dz * t)); if (d < margin) c += (margin - d) / margin * 4 * (1.3 - k); }
      if (o === 0) m.block = c; if (c < bc) { bc = c; best = a; }
    }
    m.stuckCost = bc; return best;
  }
  pilot(s, dt) {
    const sim = this.sim, m = this.b[s.id], L = SKILL[sim.level], sp = s.spec, i = neutral();
    if ((m.think -= dt) <= 0) { m.think = 0.45 + this.r() * 0.2; this.#think(s, m, L); m.steerT = 0; const n = this.r; m.noise = v3(n() * 2 - 1, n() * 2 - 1, n() * 2 - 1); }
    const e = m.tgt && !m.tgt.dead ? m.tgt : null, d = e ? dist(e.p, s.p) : 1e9, toG = sub(m.goal, s.p), gd = Math.hypot(toG.x, toG.z), yaw = yawOf(s.q), broad = s.kind === 'bulwark';
    let want = Math.atan2(-toG.x, -toG.z), thr = clamp(gd / 70, 0.25, 1), y = m.goal.y;
    const pref = s.kind === 'mauler' ? 55 : broad ? 130 : s.loadout.includes('scatter') || s.loadout.includes('burner') || s.loadout.includes('carronade') ? 75 : s.loadout.includes('rifle') ? 210 : 125;
    const engage = e && m.fight && d < pref + 170 && (!m.anchor || dist(e.p, m.anchor) < 210 || gd < 60);
    if (m.hold && gd < 30 && !engage) thr = clamp(gd / 60, 0, 0.35);
    if (engage) {
      const lead = add(e.p, e.v, d / 200), b = Math.atan2(-(lead.x - s.p.x), -(lead.z - s.p.z));
      if (broad) { // Circle, closing or opening to the preferred range.
        const a = wrap(yaw - b); if (Math.abs(a) > 0.5) m.side = Math.sign(a); want = b + m.side * clamp(1.45 + (pref - d) / 110, 0.7, 2.1); thr = 0.75;
      } else if (d < pref * 0.55 && !sp.ram) { want = b + m.side * 1.0; thr = 0.8; if (this.r() < dt * 0.15) m.side *= -1; }
      else { want = b + Math.sin(sim.t * 0.35 + m.phase) * 0.22; thr = clamp((d - pref) / 90 + 0.35, 0.05, 1); if (sp.ram) thr = 1; }
      if (m.anchor && gd > WELL_R * 0.9) want = b + clamp(wrap(Math.atan2(-toG.x, -toG.z) - b), -0.8, 0.8);
      y = lerp(e.p.y + m.alt * 0.5, m.anchor ? m.goal.y : e.p.y, m.anchor ? 0.6 : 0);
      if (sp.ram && d < 70 && Math.abs(wrap(b - yaw)) < 0.25 && this.r() < dt * 1.5) i.special = 1;
      if (broad && sim.t - s.lastHit < 0.5 && s.broken & 1) i.special = 1;
      if (sp.special === 'steam' && s.hull < sp.hull * 0.55 && sim.t - s.lastHit < 1) i.special = 1;
    }
    if (s.carry || m.retreat) { thr = gd < 45 ? (m.retreat ? 0 : 0.5) : 1; if (gd > 90) i.boost = 1; if (sp.special === 'overburn' && gd > 120) i.special = 1; if (sp.special === 'steam' && e && d < 200) i.special = 1; }
    else if (gd > 150 && !engage) i.boost = 1;
    // Keep off friends, rock and the storm.
    for (const f of sim.ships) if (f !== s && !f.dead && (f.team === s.team || !sp.ram)) { const o = sub(f.p, s.p), r = len(o), safe = (sp.len + f.spec.len) * 0.75; if (r < safe) { const a = Math.atan2(-o.x, -o.z), k = wrap(want - a); if (Math.abs(k) < 1.2) want = a + (k >= 0 ? 1.2 : -1.2); y += o.y > 0 ? -14 : 14; } }
    if (!(m.steerT > 0)) { m.steerT = 0.2; const h = this.#steer(s, want, m); m.off = wrap(h - want); } m.steerT -= dt; want += m.off;
    const under = sim.terrain.dist(s.p.x, s.p.y - sp.depth - 8, s.p.z), over = sim.terrain.dist(s.p.x, s.p.y + sp.bag.y + sp.bag.r + 5, s.p.z);
    if (under < 8) y = Math.max(y, s.p.y + 12); if (over < 6) y = Math.min(y, s.p.y - 12); if (m.stuckCost > 3) { thr = -0.3; y += 25; }
    if (Math.abs(m.off) > 1) thr = Math.min(thr, 0.55); y = clamp(y, 8, BOUNDS.top - 15);
    const er = wrap(want - yaw); i.turn = clamp(er * 2.2 - s.w.y * 1.4, -1, 1); if (Math.abs(er) > 1.4 && !engage) thr = Math.min(thr, 0.5);
    i.thr = thr; i.climb = clamp((y - s.p.y) * 0.12 - s.v.y * 0.05, -1, 1);
    // Panic: reverse out when pinned against something.
    if (len(s.v) < 2 && thr > 0.4) { m.pin = (m.pin || 0) + dt; } else m.pin = Math.max(0, (m.pin || 0) - dt * 0.4); if (m.pin > 1.6) { i.thr = -0.5; i.climb = 1; if (m.pin > 3.5) m.pin = 0; }
    return i;
  }
  gunner(s, dt) {
    const sim = this.sim, m = this.b[s.id], L = SKILL[sim.level], out = neutral(); let e = m.tgt && !m.tgt.dead ? m.tgt : null;
    if (s.pilot != null) { if ((m.think -= dt) <= 0) { m.think = 0.5; this.#think(s, m, L); m.noise = v3(this.r() * 2 - 1, this.r() * 2 - 1, this.r() * 2 - 1); } e = m.tgt; }
    if (!e || e.dead || sim.t - m.seen < L.react) return out;
    const d = dist(e.p, s.p), main = s.guns.find(q => q.on)?.gun || s.guns[0].gun, t = flight(main, d), bag = main.mult.balloon > 1;
    const err = d * L.err; m.en = m.en || v3(); for (const k of ['x', 'y', 'z']) m.en[k] += (m.noise[k] * err - m.en[k]) * dt * 2.5;
    const at = add(e.p, rot(e.q, v3(0, bag ? e.spec.bag.y : -0.5, 0)));
    out.aim = add(add(at, e.v, t), m.en); out.fire = 1; m.pulse = (m.pulse ?? 0) - dt; if (m.pulse < -1) m.pulse = this.r() < L.burst ? 2 : 0; if (m.pulse < 0) out.fire = 0;
    out.hold = i => { const g = s.guns[i].gun; return d > (g.mine ? 120 : g.range * L.range) || (g.arm && !g.mine && d < g.arm) || (g.tether && d < 40); };
    return out;
  }
}
const lerpv = (a, b, t) => add(a, sub(b, a), t);
