// One session covers solo play, hosting and joining. The host simulates. Everyone else sends buttons, predicts their own hero and is
// corrected by snapshots; other units are shown a tenth of a second in the past, so that they move smoothly.
import { DT, Sim } from './sim.js';
import { move } from './move.js';
import { Bots, teamPicks } from './bots.js';
import { GRAV, apply, encode, takeOver } from './snap.js';
import { newCode, openRoom } from './net.js';
import { HEROES, HERO_KEYS } from './data.js';
import { MAP_KEYS, isMap } from './maps.js';
import { clamp, lerp, pick } from './util.js';

const VERSION = 2, SNAP = 1 / 20, MAX = 6, LATE = 0.1;
export const cleanName = n => String(n || '').replace(/[<>&"]/g, '').trim().slice(0, 14) || 'Player';
const cleanMe = p => ({ name: cleanName(p?.name), hero: Object.hasOwn(HEROES, p?.hero) ? p.hero : 'rivet' });
export function cleanPlay(p = {}) { const n = v => clamp(v | 0 || 3, 1, 3); return { map: isMap(p.map) ? p.map : 'any', size: Array.isArray(p.size) ? [n(p.size[0]), n(p.size[1])] : [3, 3], level: clamp(p.level ?? 1, 0, 3) | 0, mods: p.mods && typeof p.mods === 'object' ? p.mods : {}, mission: Number.isInteger(p.mission) ? p.mission : -1, watch: !!p.watch }; }

export class Session {
  // on: { match(world), lobby(), roster(), event(e), status(text), closed(reason), left(name), move(code) }
  constructor(me, on) { this.me = cleanMe(me); this.on = on; this.roster = []; this.isHost = true; this.self = 'me'; this.world = null; this.phase = 'idle'; this.acc = 0; this.seq = 0; this.tick = 0; this.hist = []; this.out = []; this.snapT = 0; this.last = 0; this.err = { x: 0, y: 0 }; this.inputs = () => 0; this.ht = 0; this.speed = 1; }
  get slot() { return this.roster.find(r => r.peer === this.self)?.slot ?? -1; }

  // ---- starting ----
  solo(play) { this.play = cleanPlay(play); this.roster = this.play.watch ? [] : [this.#mine()]; this.start(); }
  async host(play, { open = false, code = newCode() } = {}) { this.play = cleanPlay(play); this.open = open; this.code = code; this.on.status('Connecting'); this.room = await openRoom(code); if (this.dead) return this.room.close(); this.self = this.room.self; this.roster = [this.#mine()]; this.#wire(); this.on.status(''); this.phase = 'lobby'; this.on.lobby(); if (open) this.#advertise(); }
  async join(code, wait = 15000) { this.code = code; this.isHost = false; this.on.status('Connecting'); this.room = await openRoom(code); if (this.dead) return this.room.close(); this.self = this.room.self; this.#wire(); await new Promise(r => { this.joined = r; this.jt = setTimeout(r, wait); }); clearTimeout(this.jt); this.on.status(''); return this.phase !== 'idle'; }
  // Look for an open match; without one, open one that others can find.
  async quick(play) {
    this.on.status('Looking for a match'); const lobby = (this.lob = await openRoom('open-matches')); if (this.dead) return lobby.close(); const ads = new Map(); lobby.onMsg = (d, id) => { if (d?.t === 'ad' && d.v === VERSION) ads.set(id, d); }; lobby.onJoin = id => lobby.send({ t: 'who' }, id);
    for (let i = 0; i < 12 && !this.dead; i++) { await new Promise(r => setTimeout(r, 500)); if (i > 4 && ads.size) break; } if (this.dead) return; const best = [...ads.values()].filter(a => a.n < MAX).sort((a, b) => b.n - a.n || (a.code < b.code ? -1 : 1));
    for (const a of best.slice(0, 2)) { if (await this.join(a.code, 9000)) { lobby.close(); this.lob = null; return; } this.room?.close(); this.room = null; if (this.dead) return; } this.isHost = true; await this.host(play, { open: true });
  }
  #advertise() { const ad = () => ({ t: 'ad', v: VERSION, code: this.code, n: this.roster.length }); (async () => { const l = (this.lob ??= await openRoom('open-matches')); if (this.dead) return l.close(); l.onJoin = id => l.send(ad(), id); // two people who search at the same moment both host: the later one moves over
    l.onMsg = (d, id) => { if (d?.t === 'who') l.send(ad(), id); if (d?.t === 'ad' && d.v === VERSION && this.roster.length === 1 && this.phase === 'lobby' && d.n < MAX && (d.n > 1 || d.code < this.code) && !this.moving) { this.moving = true; this.on.move?.(String(d.code)); } }; l.send(ad()); this.adT = setInterval(() => l.send(ad()), 7000); })().catch(() => {}); }
  #mine() { return { peer: this.self, ...this.me, slot: -1, team: 0 }; }

  // ---- host side ----
  start(over = {}) {
    if (!this.isHost) return; Object.assign(this.play, over); const p = this.play, map = p.map === 'any' ? pick(MAP_KEYS.filter(m => m !== this.cfg?.map)) : p.map, people = [0, 1].map(t => this.roster.filter(r => r.team === t)), size = p.size.map((n, t) => clamp(Math.max(n, people[t].length), 1, 3)); for (const r of this.roster) r.slot = -1; const players = [];
    for (const t of [0, 1]) { const own = people[t].slice(0, 3), fill = teamPicks(Math.max(0, size[t] - own.length), own.map(r => r.hero)); for (let i = 0; i < size[t]; i++) { if (own[i]) own[i].slot = players.length; players.push({ team: t, hero: own[i]?.hero || fill.pop() }); } }
    this.cfg = { map, mods: p.mods, players, level: p.level, even: this.roster.length > 1 || p.watch }; this.world = new Sim(this.cfg); this.bots = new Bots(this.world, p.level); this.phase = 'match'; this.acc = 0; this.q = new Map(); this.room?.send({ t: 'match', cfg: this.cfg, roster: this.roster, v: VERSION, play: p }); this.on.match(this.world);
  }
  toLobby() { if (!this.isHost) return; this.phase = 'lobby'; this.world = null; this.#state(); this.on.lobby(); }
  setPlay(p) { if (!this.isHost) return; this.play = cleanPlay({ ...this.play, ...p }); this.#state(); this.on.lobby(); }
  #state(to) { this.room?.send({ t: 'state', phase: this.phase, play: this.play, roster: this.roster, v: VERSION }, to); }
  setMe(me) { this.me = cleanMe(me); if (this.isHost) this.#me(this.self, this.me); else this.room?.send({ t: 'me', p: this.me }, this.hostId); }
  swap() { if (this.isHost) this.#swap(this.self); else this.room?.send({ t: 'swap' }, this.hostId); }
  buy(n) { if (this.isHost) return this.world?.buy(this.slot, n); this.room.send({ t: 'buy', n }, this.hostId); }
  #swap(id) { if (this.phase !== 'lobby') return; const r = this.roster.find(r => r.peer === id); if (r && this.roster.filter(q => q.team === 1 - r.team).length < 3) r.team = 1 - r.team; this.#state(); this.on.lobby(); }
  #me(id, me) { let r = this.roster.find(q => q.peer === id); if (!r) { if (this.roster.length >= MAX) return; const t = this.roster.filter(q => q.team === 0).length; this.roster.push((r = { peer: id, slot: -1, team: t * 2 > this.roster.length ? 1 : 0 })); } Object.assign(r, me); this.#seat(); this.#state(); this.phase === 'lobby' ? this.on.lobby() : this.on.roster(); }
  // Someone who arrives mid-match takes over a bot.
  #seat() { const w = this.world; if (!w) return; for (const r of this.roster) if (r.slot < 0) { const free = w.heroes.filter(p => !this.roster.some(q => q.slot === p.id)), n = t => this.roster.filter(q => q.slot >= 0 && w.heroes[q.slot].team === t).length, want = n(0) > n(1) ? 1 : 0, p = free.find(p => p.team === want) || free[0]; if (p) { r.slot = p.id; r.team = p.team; r.hero = p.hero; } } }

  // ---- wire ----
  #wire() {
    const r = this.room; r.onJoin = id => { if (!this.isHost && this.phase === 'idle') r.send({ t: 'hello', p: this.me, v: VERSION }, id); };
    r.onMsg = (d, id) => {
      if (!d || typeof d !== 'object') return; if (this.isHost) {
        if (d.t === 'hello') { if (d.v !== VERSION) return r.send({ t: 'no', why: 'Other game version. Reload the page.' }, id); if (this.roster.length >= MAX) return r.send({ t: 'no', why: 'Match is full' }, id); this.#me(id, cleanMe(d.p)); if (this.world) r.send({ t: 'match', cfg: this.cfg, roster: this.roster, v: VERSION, play: this.play }, id); else this.#state(id); }
        const p = this.roster.find(p => p.peer === id); if (!p) return; if (d.t === 'me' && this.phase === 'lobby') this.#me(id, cleanMe(d.p)); if (d.t === 'swap') this.#swap(id); if (d.t === 'buy' && p.slot >= 0) this.world?.buy(p.slot, clamp(d.n | 0, 0, 11)); return;
      }
      if (d.t === 'no') { this.why = String(d.why); return this.joined?.(); }
      if ((d.t === 'state' || d.t === 'match') && (!this.hostId || id === this.hostId)) { this.hostId = id; this.last = performance.now(); this.play = cleanPlay(d.play); this.roster = d.roster; const first = this.phase === 'idle'; if (d.t === 'match') { this.cfg = d.cfg; this.world = new Sim(d.cfg, false); this.phase = 'match'; this.hist = []; this.ht = 0; this.on.match(this.world); } else { this.phase = d.phase; if (d.phase === 'lobby') { this.world = null; this.on.lobby(); } else this.on.roster(); } if (first) this.joined?.(); return; }
      if (id === this.hostId && d.t === 'ev' && this.world) for (const e of d.e) this.on.event(e);
    };
    r.onRaw = (b, id) => { if (this.isHost) this.#recv(b, id); else if (id === this.hostId && this.world) this.#correct(b); };
    r.onLeave = id => { if (this.dead) return; const gone = this.roster.find(p => p.peer === id); if (this.isHost) { if (!gone) return; this.roster = this.roster.filter(p => p.peer !== id); this.q?.delete(id); this.on.left(gone.name); this.#state(); this.phase === 'lobby' ? this.on.lobby() : this.on.roster(); } else if (id === this.hostId) this.#migrate(gone); };
  }
  // The longest-connected player continues the match from the last state everyone saw.
  #migrate(gone) {
    const left = this.roster.filter(p => p.peer !== this.hostId), next = left.find(p => p.peer === this.self || this.room.peers.has(p.peer)); if (!next) return this.on.closed('The host left'); this.roster = left; if (gone) this.on.left(gone.name); if (next.peer !== this.self) { this.hostId = next.peer; this.last = performance.now(); if (this.world) this.world.seq = 0; return; }
    this.isHost = true; if (this.world) { takeOver(this.world); this.bots = new Bots(this.world, this.play.level); this.q = new Map(); this.acc = 0; this.seq = 1000; } this.#state(); this.phase === 'lobby' ? this.on.lobby() : this.on.roster();
  }
  // Buttons arrive as the last few ticks, so a lost packet costs nothing.
  #recv(b, id) {
    if (b.byteLength < 6 || !this.q) return; const d = new DataView(b); if (d.getUint8(0) !== 3) return; const last = d.getUint32(1), n = d.getUint8(5); if (n > 16 || b.byteLength < 6 + n * 2) return; let q = this.q.get(id); if (!q) this.q.set(id, (q = { ack: last - n, buf: new Map(), b: 0 })); for (let i = 0; i < n; i++) { const s = last - n + 1 + i; if (s > q.ack && q.buf.size < 60) q.buf.set(s, d.getUint16(6 + i * 2)); }
  }
  #take(id) { const q = this.q.get(id); if (!q) return 0; let skip = q.buf.size > 7 ? 2 : 1, any = 0; while (skip-- > 0 && q.buf.size) { let s = q.ack + 1; if (!q.buf.has(s)) s = Math.min(...q.buf.keys()); q.b = q.buf.get(s); q.buf.delete(s); q.ack = s; any |= q.b & 0x700; } return q.b | any; }
  #correct(b) {
    const w = this.world, p = w.heroes[this.slot], was = p && { x: p.x, y: p.y, alive: p.alive }, acks = apply(w, b); if (!acks) return; this.last = performance.now(); if (!this.ht || Math.abs(this.ht - w.t) > 0.5) this.ht = w.t; else this.ht += (w.t - this.ht) * 0.1; if (!p) return;
    if (w.phase !== 'end') for (const h of this.hist) if (h.s > acks[p.id]) move(w, p, w.phase === 'ready' ? h.b & 0xcff : h.b, DT); const dx = was.x - p.x, dy = was.y - p.y, e = this.err; if (Math.hypot(dx, dy) < 3 && was.alive === p.alive) { e.x += dx; e.y += dy; } else e.x = e.y = 0;
  }

  label = i => this.roster.find(r => r.slot === i)?.name || HEROES[this.world.heroes[i].hero].name;
  human(i) { return this.roster.some(r => r.slot === i); }
  // Where to draw something.
  pos = e => {
    if (this.isHost) { const a = this.alpha ?? 1; if (e.px == null || Math.abs(e.x - e.px) + Math.abs(e.y - e.py) > 2.5) return { x: e.x, y: e.y }; return { x: lerp(e.px, e.x, a), y: lerp(e.py, e.y, a) }; }
    if (e.kind === 'hero' && e.id === this.slot) { const a = this.alpha ?? 1, far = e.px == null || Math.abs(e.x - e.px) + Math.abs(e.y - e.py) > 2.5; return { x: (far ? e.x : lerp(e.px, e.x, a)) + this.err.x, y: (far ? e.y : lerp(e.py, e.y, a)) + this.err.y }; }
    if (e.st != null) { if (e.stuck) return { x: e.x, y: e.y }; const d = clamp(this.ht - e.st, 0, 0.15); return { x: e.x + e.vx * d, y: e.y + e.vy * d - (GRAV[e.k] || 0) * d * d * 0.5 }; }
    const h = e.buf; if (!h?.length) return { x: e.x, y: e.y }; const t = this.ht - LATE; for (let i = h.length - 1; i > 0; i--) if (h[i - 1].t <= t) { const a = h[i - 1], b = h[i], k = clamp((t - a.t) / Math.max(1e-3, b.t - a.t), 0, 1.4); return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }; } return h[0];
  };

  update(dt) {
    const w = this.world; if (!w || this.dead) return; if (!this.isHost) return this.#client(w, dt); if (this.paused && !this.room) return; dt *= this.speed;
    this.acc = Math.min(this.acc + dt, 0.2); while (this.acc >= DT) {
      this.acc -= DT; this.tick++; for (const l of [w.heroes, w.creeps, w.shots]) for (const e of l) { e.px = e.x; e.py = e.y; } const inp = w.heroes.map(p => { const r = this.roster.find(q => q.slot === p.id); return !r ? this.bots.input(p, DT) : r.peer === this.self ? this.inputs() : this.#take(r.peer); });
      w.step(inp); for (const e of w.events) this.on.event(e); if (this.room?.peers.size) this.out.push(...w.events); w.events.length = 0;
    } this.alpha = this.acc / DT;
    if (this.room && (this.snapT -= dt) <= 0) { this.snapT = Math.max(this.snapT + SNAP, 0); if (this.out.length) { this.room.send({ t: 'ev', e: this.out }); this.out = []; } if (this.room.peers.size) { const acks = {}; for (const r of this.roster) if (r.slot >= 0) acks[r.slot] = this.q.get(r.peer)?.ack || 0; this.room.raw(encode(w, ++this.seq, acks)); } }
  }
  #client(w, dt) {
    this.lag = performance.now() - this.last; if (this.lag > 14000) return this.on.closed('Connection lost'); this.ht += dt; this.acc = Math.min(this.acc + dt, 0.2); const p = w.heroes[this.slot];
    while (this.acc >= DT) { this.acc -= DT; this.tick++; const b = this.inputs(); this.hist.push({ s: this.tick, b }); if (this.hist.length > 90) this.hist.shift(); if (p && w.phase !== 'end') { p.px = p.x; p.py = p.y; move(w, p, w.phase === 'ready' ? b & 0xcff : b, DT); } if (w.phase !== 'play') w.phaseT = Math.max(0, w.phaseT - DT); else w.t += DT; for (const g of w.walls) g.t -= DT; for (const q of w.heroes) if (q !== p) for (const k of ['qcd', 'ecd', 'wait']) if (q[k] > 0) q[k] -= DT; if (p && !p.alive && p.wait > 0) p.wait -= DT;
      if (this.tick % 2 === 0) { const h = this.hist.slice(-8), m = new ArrayBuffer(6 + h.length * 2), d = new DataView(m); d.setUint8(0, 3); d.setUint32(1, this.tick); d.setUint8(5, h.length); h.forEach((x, i) => d.setUint16(6 + i * 2, x.b)); this.room.raw(m, this.hostId); } }
    this.alpha = this.acc / DT; const f = Math.exp(-dt * 12); this.err.x *= f; this.err.y *= f;
  }
  leave() { this.dead = true; clearInterval(this.adT); clearTimeout(this.jt); this.room?.close(); this.lob?.close(); this.world = null; }
}
export { HERO_KEYS };
