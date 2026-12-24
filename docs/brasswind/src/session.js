// One session covers solo play, hosting and joining. The host simulates; everyone else sends controls and receives snapshots.
import { DT, Sim, neutral } from './sim.js';
import { Bots, BOT_NAMES } from './bots.js';
import { Replica, encode, nlerp } from './snap.js';
import { newCode, openRoom } from './net.js';
import { GUNS, MAP_KEYS, MODE_KEYS, MODES, SHIPS } from './data.js';
import { clamp, lerp, pick, v3 } from './util.js';

const VERSION = 1, SNAP = 0.05, MAX_HUMANS = 12;
const cleanName = n => String(n || 'Captain').replace(/[<>&]/g, '').trim().slice(0, 16) || 'Captain';
const cleanFit = f => { const kind = SHIPS[f?.kind] ? f.kind : 'corsair'; return { kind, loadout: SHIPS[kind].slots.map((s, i) => (GUNS[f?.loadout?.[i]]?.size === s.size ? f.loadout[i] : SHIPS[kind].loadout[i])) }; };

export class Session {
  // on: { match(world), event(e), roster(), chat({from,text,team}), ping({from,p}), status(text), closed(reason) }
  constructor(R, me, on) { this.R = R; this.on = on; this.name = cleanName(me.name); this.fit = cleanFit(me.fit); this.input = neutral(); this.acc = 0; this.snapT = 0; this.inT = 0; this.seq = 0; this.inputs = new Map(); this.roster = []; this.room = null; this.isHost = true; this.self = 'me'; this.world = null; this.out = []; this.last = 0; this.history = []; }

  // ---- starting ----
  solo(play, coach = null) { this.play = play; this.coach = coach; this.roster = [this.#player(this.self, this.name, this.fit)]; this.#newMatch(); }
  async host(play, { code = newCode(), open = false } = {}) {
    this.code = code; this.play = play; this.open = open; this.room = await openRoom(code); if (this.dead) return this.room.close(); this.self = this.room.self; this.#wire(); this.solo(play); this.on.status('');
    if (open) this.#advertise();
  }
  async join(code, wait = 14000) {
    this.code = code; this.isHost = false; this.on.status('Connecting'); this.room = await openRoom(code); if (this.dead) return this.room.close(); this.self = this.room.self; this.#wire();
    await new Promise(r => { this.joined = r; this.joinTimer = setTimeout(r, wait); }); clearTimeout(this.joinTimer); return !!this.world;
  }
  // Look for an open match; if there is none, start one that others can find.
  async quick(play) {
    this.on.status('Looking for a match'); const lobby = this.lobby = await openRoom('open-matches'); if (this.dead) return lobby.close(); const ads = new Map(); lobby.onMsg = (d, id) => { if (d.t === 'ad' && d.v === VERSION) ads.set(id, d); }; lobby.onJoin = id => lobby.send({ t: 'who' }, id);
    for (let i = 0; i < 12 && !this.dead; i++) { await new Promise(r => setTimeout(r, 500)); if (i > 4 && ads.size) break; } if (this.dead) return;
    const best = [...ads.values()].filter(a => a.n < a.max).sort((a, b) => b.n - a.n || (a.code < b.code ? -1 : 1));
    for (const a of best.slice(0, 2)) { if (await this.join(a.code, 9000)) { lobby.close(); this.lobby = null; return; } this.room?.close(); this.room = null; if (this.dead) return; }
    this.isHost = true; await this.host(play, { open: true });
  }
  #advertise() {
    const ad = () => ({ t: 'ad', v: VERSION, code: this.code, n: this.roster.length, max: Math.min(MAX_HUMANS, this.play.size * 4), age: this.age }); const go = async () => {
      const l = this.lobby ??= await openRoom('open-matches'); if (this.dead) return l.close(); l.onJoin = id => l.send(ad(), id);
      // Two people who search at the same moment both end up hosting: the emptier or later one moves over.
      l.onMsg = (d, id) => { if (d.t === 'who') l.send(ad(), id); if (d.t === 'ad' && d.v === VERSION && this.roster.length === 1 && d.n < d.max && (d.n > 1 || d.code < this.code) && (this.world.t < 25 || this.world.phase === 'end') && !this.moving) { this.moving = true; this.on.move?.(d.code); } };
      l.send(ad()); this.adT = setInterval(() => l.send(ad()), 8000);
    }; go().catch(() => {});
  }
  #player(id, name, fit) { return { id, name, fit, ship: -1, seat: 'pilot' }; }

  // ---- host side ----
  #newMatch() {
    const pick2 = (v, keys, last) => (v !== 'any' ? v : pick(keys.filter(k => k !== last))), c = this.cfg = { mode: pick2(this.play.mode, MODE_KEYS, this.cfg?.mode), map: pick2(this.play.map, MAP_KEYS, this.cfg?.map), size: this.play.size, level: this.play.level, open: !!this.open, train: !!this.play.train, seed: (Math.random() * 1e9) | 0 };
    if (this.world instanceof Sim) this.world.free(); this.world = new Sim(this.R, c); this.bots = new Bots(this.world); this.acc = 0; const names = [...BOT_NAMES].sort(() => Math.random() - 0.5); this.botNames = this.world.ships.map((_, i) => names[i % names.length]);
    for (const p of this.roster) { if (p.ship >= c.size * 2) p.ship = -1; } for (const p of this.roster) if (p.ship < 0) this.#seat(p); this.#apply(); this.bots.fleet(); for (const p of this.roster) if (p.seat === 'pilot') this.world.ships[p.ship].next = { ...p.fit };
    this.room?.send({ t: 'match', cfg: c, roster: this.#pub(), v: VERSION }); this.on.match(this.world); this.on.roster();
  }
  #pub() { return { p: this.roster, b: this.botNames }; }
  // Smaller team first, then an empty ship, then the second seat of a crewed ship.
  #seat(p) {
    const n = this.cfg.size, team = i => i % 2, humans = t => this.roster.filter(q => q.ship >= 0 && team(q.ship) === t).length, t = humans(0) <= humans(1) ? 0 : 1, at = (i, s) => this.roster.some(q => q.ship === i && q.seat === s);
    for (const tm of [t, 1 - t]) for (const seat of ['pilot', 'gunner']) for (let i = tm; i < n * 2; i += 2) if (!at(i, seat) && (seat === 'gunner' || !at(i, 'gunner'))) { p.ship = i; p.seat = seat; return; }
  }
  #apply() { for (const s of this.world.ships) { const f = k => this.roster.find(p => p.ship === s.id && p.seat === k); const a = f('pilot'), b = f('gunner'); s.pilot = a?.id ?? null; s.gunner = b?.id ?? null; s.name = a?.name || b?.name || this.botNames?.[s.id] || ''; s.names = [a?.name, b?.name]; } }
  #changed() { this.#apply(); this.room?.send({ t: 'roster', r: this.#pub() }); this.on.roster(); }
  #act(p, d) {
    const w = this.world, s = w.ships[p.ship];
    if (d.t === 'order' && s) s.order = clamp(d.n | 0, 0, 5);
    if (d.t === 'fit') { p.fit = cleanFit(d.fit); if (p.seat === 'pilot' && s) { s.next = { ...p.fit }; if (s.dead) return; if (w.phase === 'warm' || s.docked || (w.t - s.lastHit > 6 && d.now)) w.recall(s); } }
    if (d.t === 'seat') { const t = w.ships[d.ship |= 0]; if (!t || !['pilot', 'gunner'].includes(d.seat) || this.roster.some(q => q.ship === d.ship && q.seat === d.seat)) return; const was = s; p.ship = d.ship; p.seat = d.seat; if (was && !this.roster.some(q => q.ship === was.id && q.seat === 'pilot')) this.bots.outfit(was); this.#changed(); if (d.seat === 'pilot') { t.next = { ...p.fit }; if (!t.dead && w.t - t.lastHit > 4) w.recall(t); } }
    if (d.t === 'chat') { const m = { t: 'chat', from: p.name, text: String(d.text).slice(0, 140), team: p.ship % 2, all: !!d.all }; for (const q of this.roster) if (d.all || q.ship % 2 === p.ship % 2) q.id === this.self ? this.on.chat(m) : this.room?.send(m, q.id); }
    if (d.t === 'ping' && [d.p?.x, d.p?.y, d.p?.z].every(Number.isFinite)) { const m = { t: 'ping', from: p.name, p: d.p }; for (const q of this.roster) if (q.ship % 2 === p.ship % 2) q.id === this.self ? this.on.ping(m) : this.room?.send(m, q.id); }
  }
  act(d) { if (this.isHost) { const p = this.me(); p && this.#act(p, d); } else this.room?.send({ t: 'act', d }, this.hostId); if (d.t === 'fit') this.fit = cleanFit(d.fit); }

  // ---- wire ----
  #wire() {
    const r = this.room; r.onJoin = id => { if (!this.isHost && !this.world) r.send({ t: 'hello', name: this.name, fit: this.fit, v: VERSION }, id); };
    r.onMsg = (d, id) => {
      if (!d || typeof d !== 'object') return;
      if (this.isHost) {
        if (d.t === 'hello') { if (d.v !== VERSION) return r.send({ t: 'no', why: 'This match runs another version. Reload the page.' }, id); if (this.roster.length >= Math.min(MAX_HUMANS, this.play.size * 4)) return r.send({ t: 'no', why: 'This match is full' }, id); if (!this.roster.some(p => p.id === id)) { const p = this.#player(id, cleanName(d.name), cleanFit(d.fit)); this.roster.push(p); this.#seat(p); const s = this.world.ships[p.ship]; if (p.seat === 'pilot') { s.next = { ...p.fit }; if (!s.dead) this.world.recall(s); } } r.send({ t: 'match', cfg: this.cfg, roster: this.#pub(), v: VERSION }, id); this.#changed(); }
        const p = this.roster.find(q => q.id === id); if (d.t === 'act' && p) this.#act(p, d.d || {});
      } else {
        if (d.t === 'no') { this.why = d.why; this.joined?.(); }
        if (d.t === 'match') { this.hostId = id; this.last = performance.now(); this.cfg = d.cfg; this.roster = d.roster.p; this.botNames = d.roster.b; this.world = new Replica(d.cfg); this.#apply(); this.on.status(''); this.on.match(this.world); this.on.roster(); this.joined?.(); }
        if (id !== this.hostId || !this.world) return;
        if (d.t === 'roster') { this.roster = d.r.p; this.botNames = d.r.b; this.#apply(); this.on.roster(); } if (d.t === 'ev') for (const e of d.e) this.on.event(e); if (d.t === 'chat') this.on.chat(d); if (d.t === 'ping') this.on.ping(d);
      }
    };
    r.onRaw = (b, id) => {
      if (this.isHost) { if (b.byteLength < 17) return; const d = new DataView(b), f = d.getUint8(4); const ax = i => clamp(d.getInt8(i) / 100, -1, 1), at = i => { const v = d.getFloat32(i); return Number.isFinite(v) ? clamp(v, -5000, 5000) : 0; }; this.inputs.set(id, { thr: ax(1), turn: ax(2), climb: ax(3), boost: f & 1, fire: f & 2, special: f & 4, reload: f & 8, aim: v3(at(5), at(9), at(13)) }); }
      else if (id === this.hostId && this.world?.apply(b, performance.now())) this.last = performance.now();
    };
    r.onLeave = id => { if (this.dead || !this.world) return; if (this.isHost) { const p = this.roster.find(q => q.id === id); if (p) { this.roster = this.roster.filter(q => q !== p); this.inputs.delete(id); this.#changed(); this.on.chat({ sys: `${p.name} left` }); } } else if (id === this.hostId) this.#migrate(); };
  }
  // The longest-connected player takes over with the last state everyone saw.
  #migrate() {
    if (!this.world) return this.on.closed('The host left'); const left = this.roster.filter(p => p.id !== this.hostId), next = left.find(p => p.id === this.self || this.room.peers.has(p.id)); if (!next) return this.on.closed('The host left');
    this.roster = left; this.on.chat({ sys: 'The host left. Match continues.' }); if (next.id !== this.self) { this.hostId = next.id; this.last = performance.now(); return; }
    const old = this.world; this.play ??= { mode: 'any', map: 'any', size: this.cfg.size, level: this.cfg.level ?? 1 }; this.isHost = true; this.open = this.cfg.open; this.world = new Sim(this.R, this.cfg); this.world.restore(old); this.bots = new Bots(this.world); this.seq = old.seq + 1000; this.acc = 0; this.#changed(); this.on.swap?.(this.world); if (this.open) this.#advertise();
  }

  me() { return this.roster.find(p => p.id === this.self); }
  myShip() { const p = this.me(); return p && this.world ? this.world.ships[p.ship] : null; }
  pose = id => { const s = this.world.ships[id]; if (!this.isHost) return s.rp ? { p: s.rp, q: s.rq } : { p: s.p, q: s.q }; const a = this.alpha ?? 1, p = s.pp || s.p, q = s.pq || s.q; return Math.hypot(p.x - s.p.x, p.y - s.p.y, p.z - s.p.z) > 8 ? { p: s.p, q: s.q } : { p: v3(lerp(p.x, s.p.x, a), lerp(p.y, s.p.y, a), lerp(p.z, s.p.z, a)), q: nlerp(q, s.q, a) }; };

  update(dt) {
    const w = this.world; if (!w || this.dead) return;
    if (!this.isHost) {
      w.predict(dt, performance.now()); w.phaseT -= dt; if (w.phase === 'play') w.time += dt; const i = this.input;
      if ((this.inT -= dt) <= 0) { this.inT = 1 / 30; const b = new ArrayBuffer(17), d = new DataView(b); d.setUint8(0, 2); d.setInt8(1, Math.round(i.thr * 100)); d.setInt8(2, Math.round(i.turn * 100)); d.setInt8(3, Math.round(i.climb * 100)); d.setUint8(4, (i.boost ? 1 : 0) | (i.fire ? 2 : 0) | (i.special ? 4 : 0) | (i.reload ? 8 : 0)); d.setFloat32(5, i.aim.x); d.setFloat32(9, i.aim.y); d.setFloat32(13, i.aim.z); this.room.raw(b, this.hostId); }
      this.lag = performance.now() - this.last; if (this.lag > 15000) this.on.closed('Connection lost'); return;
    }
    if (this.paused && this.roster.length === 1) return;
    this.acc = Math.min(this.acc + dt, 0.25); this.inputs.set(this.self, this.input);
    while (this.acc >= DT) {
      this.acc -= DT; const inp = {};
      for (const s of w.ships) { if (s.dead || (this.coach && !this.coach.live && s.pilot == null)) continue; const c = inp[s.id] = {}; c.pilot = s.pilot != null ? this.inputs.get(s.pilot) || neutral() : this.bots.pilot(s, DT); if (s.gunner != null) c.gunner = this.inputs.get(s.gunner) || neutral(); else if (s.pilot == null) { const g = this.bots.gunner(s, DT); c.pilot.aim = g.aim; c.pilot.fire = g.fire; c.pilot.hold = g.hold; } }
      w.step(inp); for (const e of w.events) { if (e[0] === 'spawn' || e[0] === 'die') { const p = this.roster.find(q => q.ship === e[1] && q.seat === 'pilot'); if (e[0] === 'die' && !p) { const s = w.ships[e[1]]; if (Math.random() < 0.4) s.next.kind = pick(Object.keys(SHIPS)); this.bots.outfit(s); } if (p) { const i = this.inputs.get(p.id); if (i && p.id !== this.self) i.thr = 0; } } this.on.event(e); } if (this.room?.peers.size) this.out.push(...w.events); w.events.length = 0;
    }
    this.alpha = this.acc / DT;
    if (this.room && (this.snapT -= dt) <= 0) { this.snapT = Math.max(this.snapT + SNAP, 0); if (this.out.length) { this.room.send({ t: 'ev', e: this.out }); this.out = []; } if (this.room.peers.size) this.room.raw(encode(w, ++this.seq)); }
    if (w.phase === 'end' && w.phaseT <= 0) this.#newMatch();
  }
  skip() { if (this.isHost && this.world?.phase === 'end') this.world.phaseT = Math.min(this.world.phaseT, 0.1); }
  leave() { this.dead = true; clearInterval(this.adT); this.room?.close(); this.lobby?.close(); if (this.world instanceof Sim) this.world.free(); this.world = null; }
}
