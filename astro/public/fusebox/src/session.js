// One session covers solo and couch play, hosting and joining. The host simulates. Everyone else sends controls, predicts their own
// runners and is corrected by snapshots.
import { DT, Sim, move, neutral } from './sim.js';
import { Bots, BOT_NAMES } from './bots.js';
import { apply, encode, takeOver } from './snap.js';
import { newCode, openRoom } from './net.js';
import { MODES, MODE_KEYS, RUNNERS, RUNNER_KEYS } from './data.js';
import { ARENAS, ARENA_KEYS, CAMPAIGN } from './maps.js';
import { clamp, lerp, pick, shuffle } from './util.js';

const VERSION = 1, SNAP = 1 / 30;
export const cleanName = n => String(n || '').replace(/[<>&"]/g, '').trim().slice(0, 14) || 'Runner';
const cleanMe = l => (Array.isArray(l) ? l : []).slice(0, 4).map(p => ({ name: cleanName(p?.name), run: RUNNERS[p?.run] ? p.run : 'vex' }));
export function cleanPlay(p = {}) { const mode = p.mode === 'any' || MODES[p.mode] ? p.mode : 'standing'; return { mode, map: p.map === 'any' || ARENAS[p.map] ? p.map : 'any', size: clamp(p.size | 0 || 4, 2, 8), level: clamp(p.level ?? 1, 0, 3) | 0, rounds: clamp(p.rounds | 0 || 3, 1, 5), ghosts: p.ghosts !== false, stage: clamp(p.stage | 0, 0, CAMPAIGN.length - 1), partners: clamp(p.partners | 0, 0, 3), bots: p.bots !== false }; }

export class Session {
  // on: { match(world), lobby(), roster(), event(e), status(text), closed(reason), left(name), move(code) }
  constructor(locals, on) { this.locals = cleanMe(locals); this.on = on; this.roster = []; this.isHost = true; this.self = 'me'; this.world = null; this.phase = 'idle'; this.acc = 0; this.seq = 0; this.tick = 0; this.hist = []; this.out = []; this.snapT = 0; this.last = 0; this.names = []; this.inputs = () => neutral(); this.err = new Map(); this.rp = new Map(); }

  // ---- starting ----
  solo(play) { this.play = cleanPlay(play); this.roster = this.#mine(); this.start(); }
  async host(play, { open = false, code = newCode() } = {}) { this.play = cleanPlay(play); this.open = open; this.code = code; this.on.status('Connecting'); this.room = await openRoom(code); if (this.dead) return this.room.close(); this.self = this.room.self; this.roster = this.#mine(); this.#wire(); this.on.status(''); if (open) { this.start(); this.#advertise(); } else { this.phase = 'lobby'; this.on.lobby(); } }
  async join(code, wait = 15000) { this.code = code; this.isHost = false; this.on.status('Connecting'); this.room = await openRoom(code); if (this.dead) return this.room.close(); this.self = this.room.self; this.#wire(); await new Promise(r => { this.joined = r; this.jt = setTimeout(r, wait); }); clearTimeout(this.jt); this.on.status(''); return this.phase !== 'idle'; }
  // Look for an open match; without one, start one that others can find.
  async quick(play) {
    this.on.status('Looking for a match'); const lobby = (this.lob = await openRoom('open-matches')); if (this.dead) return lobby.close(); const ads = new Map(); lobby.onMsg = (d, id) => { if (d?.t === 'ad' && d.v === VERSION) ads.set(id, d); }; lobby.onJoin = id => lobby.send({ t: 'who' }, id);
    for (let i = 0; i < 12 && !this.dead; i++) { await new Promise(r => setTimeout(r, 500)); if (i > 4 && ads.size) break; } if (this.dead) return; const best = [...ads.values()].filter(a => a.n < a.max).sort((a, b) => b.n - a.n || (a.code < b.code ? -1 : 1));
    for (const a of best.slice(0, 2)) { if (await this.join(a.code, 9000)) { lobby.close(); this.lob = null; return; } this.room?.close(); this.room = null; if (this.dead) return; } this.isHost = true; await this.host(play, { open: true });
  }
  #advertise() { const ad = () => ({ t: 'ad', v: VERSION, code: this.code, n: this.roster.length, max: 8 }); (async () => { const l = (this.lob ??= await openRoom('open-matches')); if (this.dead) return l.close(); l.onJoin = id => l.send(ad(), id); const mine = this.locals.length; // two people who search at the same moment both host: the later one moves over
    l.onMsg = (d, id) => { if (d?.t === 'who') l.send(ad(), id); if (d?.t === 'ad' && d.v === VERSION && this.roster.length <= mine && d.n + mine <= d.max && (d.n > mine || d.code < this.code) && !this.moving) { this.moving = true; this.on.move?.(d.code); } }; l.send(ad()); this.adT = setInterval(() => l.send(ad()), 7000); })().catch(() => {}); }
  #mine() { return this.locals.map((p, k) => ({ peer: this.self, k, name: p.name, run: p.run, slot: -1, team: k % 2 })); }

  // ---- host side ----
  start(over = {}) {
    if (!this.isHost) return; Object.assign(this.play, over); const p = this.play, last = this.cfg, mode = p.mode === 'any' ? pick(MODE_KEYS.filter(m => m !== last?.mode)) : p.mode, md = MODES[mode], map = p.map === 'any' ? pick(ARENA_KEYS.filter(m => m !== last?.map)) : p.map, camp = mode === 'campaign';
    const humans = this.roster.slice(0, md.max), n = camp ? Math.min(4, humans.length + p.partners) : p.bots ? Math.max(p.size, humans.length, 2) : Math.max(2, humans.length); for (const r of this.roster) r.slot = -1; const used = new Set(), names = shuffle([...BOT_NAMES]), runs = shuffle([...RUNNER_KEYS, ...RUNNER_KEYS]);
    const team = i => (camp ? 0 : md.teams ? i % 2 : i); humans.forEach((r, i) => { let s = i; if (md.teams) { s = -1; for (let j = 0; j < n; j++) if (!used.has(j) && j % 2 === r.team) { s = j; break; } if (s < 0) for (let j = 0; j < n; j++) if (!used.has(j)) { s = j; break; } } if (s >= 0) { used.add(s); r.slot = s; } });
    this.names = Array.from({ length: n }, (_, i) => names[i]); this.cfg = { mode, map, stage: p.stage, seed: (Math.random() * 1e9) | 0, rounds: p.rounds, level: camp ? 3 : p.level, ghosts: p.ghosts, players: Array.from({ length: n }, (_, i) => ({ team: team(i), run: this.roster.find(r => r.slot === i)?.run || runs[i] })) };
    this.world = new Sim(this.cfg); this.bots = new Bots(this.world); this.phase = 'match'; this.acc = 0; this.q = new Map(); this.rp.clear(); this.room?.send({ t: 'match', cfg: this.cfg, names: this.names, roster: this.roster, v: VERSION, play: this.play }); this.on.match(this.world); this.on.roster();
  }
  toLobby() { if (!this.isHost) return; this.phase = 'lobby'; this.world = null; this.#state(); this.on.lobby(); }
  setPlay(p) { if (!this.isHost) return; this.play = cleanPlay({ ...this.play, ...p }); this.#state(); this.on.lobby(); }
  #state(to) { this.room?.send({ t: 'state', phase: this.phase, play: this.play, roster: this.roster, names: this.names, v: VERSION }, to); }
  setMe(locals) { this.locals = cleanMe(locals); if (this.isHost) this.#me(this.self, this.locals); else this.room?.send({ t: 'me', p: this.locals }, this.hostId); }
  swap() { if (this.isHost) this.#swap(this.self); else this.room?.send({ t: 'swap' }, this.hostId); }
  #swap(id) { for (const r of this.roster) if (r.peer === id) r.team = 1 - r.team; this.#state(); this.on.lobby(); }
  #me(id, list) { list.forEach((p, k) => { let r = this.roster.find(q => q.peer === id && q.k === k); if (!r && this.roster.length < 8) { const t = this.roster.filter(q => q.team === 0).length; this.roster.push((r = { peer: id, k, slot: -1, team: t * 2 > this.roster.length ? 1 : 0 })); } if (r) { r.name = p.name; r.run = p.run; if (r.slot >= 0 && this.world) this.world.players[r.slot].next = p.run; } }); this.#seat(); this.#state(); this.phase === 'lobby' ? this.on.lobby() : this.on.roster(); }
  // Someone who arrives mid-match takes over a bot.
  #seat() { const w = this.world; if (!w || w.level) return; for (const r of this.roster) if (r.slot < 0) { const free = w.players.filter(p => p.on && !this.roster.some(q => q.slot === p.id)), p = free.find(p => w.md.teams && p.team === r.team) || free[0]; if (p) { r.slot = p.id; p.next = r.run; } } }

  // ---- wire ----
  #wire() {
    const r = this.room; r.onJoin = id => { if (!this.isHost && this.phase === 'idle') r.send({ t: 'hello', p: this.locals, v: VERSION }, id); };
    r.onMsg = (d, id) => {
      if (!d || typeof d !== 'object') return; if (this.isHost) {
        if (d.t === 'hello') { if (d.v !== VERSION) return r.send({ t: 'no', why: 'Other game version. Reload the page.' }, id); const l = cleanMe(d.p); if (this.roster.length + l.length > (this.play.mode === 'campaign' ? 4 : 8)) return r.send({ t: 'no', why: 'Match is full' }, id); this.#me(id, l); if (this.world) r.send({ t: 'match', cfg: this.cfg, names: this.names, roster: this.roster, v: VERSION, play: this.play }, id); else this.#state(id); }
        if (!this.roster.some(p => p.peer === id)) return; if (d.t === 'me') this.#me(id, cleanMe(d.p).slice(0, this.roster.filter(p => p.peer === id).length)); if (d.t === 'swap') this.#swap(id); return;
      }
      if (d.t === 'no') { this.why = d.why; return this.joined?.(); }
      if ((d.t === 'state' || d.t === 'match') && (!this.hostId || id === this.hostId)) { this.hostId = id; this.last = performance.now(); this.play = d.play; this.roster = d.roster; this.names = d.names || []; const first = this.phase === 'idle'; if (d.t === 'match') { this.cfg = d.cfg; this.world = new Sim(d.cfg, false); this.phase = 'match'; this.hist = []; this.rp.clear(); this.on.match(this.world); this.on.roster(); } else { this.phase = d.phase; if (d.phase === 'lobby') { this.world = null; this.on.lobby(); } else this.on.roster(); } if (first) this.joined?.(); return; }
      if (id === this.hostId && d.t === 'ev' && this.world) for (const e of d.e) this.on.event(e);
    };
    r.onRaw = (b, id) => { if (this.isHost) this.#recv(b, id); else if (id === this.hostId && this.world) this.#correct(b); };
    r.onLeave = id => { if (this.dead) return; const gone = this.roster.filter(p => p.peer === id); if (this.isHost) { if (!gone.length) return; this.roster = this.roster.filter(p => p.peer !== id); for (const g of gone) { this.q?.delete(g.peer + g.k); this.on.left(g.name); } this.#state(); this.phase === 'lobby' ? this.on.lobby() : this.on.roster(); } else if (id === this.hostId) this.#migrate(gone); };
  }
  // The longest-connected player continues the match from the last state everyone saw.
  #migrate(gone) {
    const left = this.roster.filter(p => p.peer !== this.hostId), next = left.find(p => p.peer === this.self || this.room.peers.has(p.peer)); if (!next) return this.on.closed('The host left'); this.roster = left; for (const g of gone) this.on.left(g.name); if (next.peer !== this.self) { this.hostId = next.peer; this.last = performance.now(); if (this.world) this.world.seq = 0; return; }
    this.isHost = true; this.play = cleanPlay(this.play); if (this.world) { takeOver(this.world); this.bots = new Bots(this.world); this.q = new Map(); this.acc = 0; this.seq = this.world.seq + 1000; } this.#state(); this.phase === 'lobby' ? this.on.lobby() : this.on.roster();
  }
  // Controls arrive as the last few ticks, so a lost packet costs nothing.
  #recv(b, id) {
    if (b.byteLength < 7) return; const d = new DataView(b); if (d.getUint8(0) !== 3) return; const nl = d.getUint8(1), last = d.getUint32(2), n = d.getUint8(6); if (nl > 4 || n > 16 || b.byteLength < 7 + nl * n * 3) return; let o = 7;
    for (let k = 0; k < nl; k++) { const key = id + k; let q = this.q?.get(key); if (!q) { if (!this.q) return; this.q.set(key, (q = { ack: last - n, buf: new Map(), inp: neutral() })); } for (let i = 0; i < n; i++, o += 3) { const s = last - n + 1 + i; if (s > q.ack && q.buf.size < 60) q.buf.set(s, { mx: d.getInt8(o) / 100, my: d.getInt8(o + 1) / 100, b: d.getUint8(o + 2) & 1, a: (d.getUint8(o + 2) >> 1) & 1 }); } }
  }
  #take(key) { const q = this.q.get(key); if (!q) return neutral(); let skip = q.buf.size > 7 ? 2 : 1, b = 0, a = 0; while (skip-- > 0 && q.buf.size) { let s = q.ack + 1; if (!q.buf.has(s)) s = Math.min(...q.buf.keys()); q.inp = q.buf.get(s); q.buf.delete(s); q.ack = s; b |= q.inp.b; a |= q.inp.a; } return { ...q.inp, b, a }; }
  #correct(b) {
    const w = this.world, mine = this.roster.filter(r => r.peer === this.self && r.slot >= 0), was = mine.map(r => ({ ...w.players[r.slot] })), acks = apply(w, b); if (!acks) return; this.last = performance.now(); const predict = w.phase === 'play' || w.phase === 'over';
    mine.forEach((r, i) => { const p = w.players[r.slot], ack = acks[r.slot]; if (predict) for (const h of this.hist) if (h.s > ack) move(w, p, h.i[r.k] || neutral(), DT); const dx = was[i].x - p.x, dy = was[i].y - p.y, e = this.err.get(r.slot) || { x: 0, y: 0 }; if (Math.hypot(dx, dy) < 1.4 && was[i].alive === p.alive) { e.x += dx; e.y += dy; } else e.x = e.y = 0; this.err.set(r.slot, e); });
  }

  slots() { return this.roster.filter(r => r.peer === this.self && r.slot >= 0).map(r => r.slot); }
  label(i) { return this.roster.find(r => r.slot === i)?.name || this.names[i] || ''; }
  human(i) { return this.roster.some(r => r.slot === i); }
  pose = i => {
    const w = this.world, p = w.players[i]; if (this.isHost) { const a = this.alpha ?? 1, d = Math.abs(p.x - p.px) + Math.abs(p.y - p.py); return p.px == null || d > 0.9 ? { x: p.x, y: p.y } : { x: lerp(p.px, p.x, a), y: lerp(p.py, p.y, a) }; }
    if (this.roster.some(r => r.slot === i && r.peer === this.self)) { const e = this.err.get(i) || { x: 0, y: 0 }, a = this.alpha ?? 1, d = Math.abs(p.x - (p.px ?? p.x)) + Math.abs(p.y - (p.py ?? p.y)); return d > 0.9 || p.px == null ? { x: p.x + e.x, y: p.y + e.y } : { x: lerp(p.px, p.x, a) + e.x, y: lerp(p.py, p.y, a) + e.y }; }
    return this.rp.get(i) || { x: p.x, y: p.y };
  };

  update(dt) {
    const w = this.world; if (!w || this.dead) return; const mine = this.roster.filter(r => r.peer === this.self && r.slot >= 0); if (!this.isHost) return this.#client(w, dt, mine); if (this.paused && !this.room) return;
    this.acc = Math.min(this.acc + dt, 0.2); while (this.acc >= DT) {
      this.acc -= DT; this.tick++; const inp = []; for (const p of w.players) { p.px = p.x; p.py = p.y; const r = this.roster.find(q => q.slot === p.id); inp[p.id] = !p.on ? neutral() : !r ? this.bots.input(p, DT) : r.peer === this.self ? this.inputs(r.k) : this.#take(r.peer + r.k); }
      w.step(inp); for (const e of w.events) this.on.event(e); if (this.room?.peers.size) this.out.push(...w.events); w.events.length = 0;
    } this.alpha = this.acc / DT;
    if (this.room && (this.snapT -= dt) <= 0) { this.snapT = Math.max(this.snapT + SNAP, 0); if (this.out.length) { this.room.send({ t: 'ev', e: this.out }); this.out = []; } if (this.room.peers.size) { const acks = {}; for (const r of this.roster) if (r.slot >= 0) acks[r.slot] = this.q.get(r.peer + r.k)?.ack || 0; this.room.raw(encode(w, ++this.seq, acks)); } }
    if (w.phase === 'end' && w.phaseT <= 0 && this.open) this.start();
  }
  #client(w, dt, mine) {
    this.lag = performance.now() - this.last; if (this.lag > 14000) return this.on.closed('Connection lost'); this.acc = Math.min(this.acc + dt, 0.2); const predict = w.phase === 'play' || w.phase === 'over';
    while (this.acc >= DT) {
      this.acc -= DT; this.tick++; const i = this.locals.map((_, k) => this.inputs(k)); this.hist.push({ s: this.tick, i }); if (this.hist.length > 90) this.hist.shift(); if (predict) { for (const r of mine) { const p = w.players[r.slot]; p.px = p.x; p.py = p.y; move(w, p, i[r.k], DT); } w.time += DT; w.t += DT; for (const b of w.bombs) { b.f = Math.max(0.02, b.f - DT); if (b.air > 0) { b.air = Math.max(0.001, b.air - DT); const k = 1 - b.air / b.at; b.x = lerp(b.sx, b.tx, k); b.y = lerp(b.sy, b.ty, k); } else if (b.spd) { const s = b.spd * DT; b.x += clamp(b.tx - b.x, -s, s); b.y += clamp(b.ty - b.y, -s, s); } } } else { w.phaseT = Math.max(0, w.phaseT - DT); if (w.phase !== 'ready') w.t += DT; }
      if (this.tick % 2 === 0) { const h = this.hist.slice(-8), nl = this.locals.length, b = new ArrayBuffer(7 + nl * h.length * 3), d = new DataView(b); d.setUint8(0, 3); d.setUint8(1, nl); d.setUint32(2, this.tick); d.setUint8(6, h.length); let o = 7; for (let k = 0; k < nl; k++) for (const x of h) { const q = x.i[k]; d.setInt8(o++, Math.round(q.mx * 100)); d.setInt8(o++, Math.round(q.my * 100)); d.setUint8(o++, (q.b ? 1 : 0) | (q.a ? 2 : 0)); } this.room.raw(b, this.hostId); }
    } this.alpha = this.acc / DT; const f = Math.exp(-dt * 12); for (const e of this.err.values()) { e.x *= f; e.y *= f; }
    const age = clamp((performance.now() - this.last) / 1000, 0, 0.12), k = 1 - Math.exp(-dt * 20); for (const p of w.players) { const go = p.alive && p.air <= 0 && p.frozen <= 0 ? age : 0, x = p.x + p.vx * go, y = p.y + p.vy * go, r = this.rp.get(p.id); if (!r || Math.hypot(r.x - x, r.y - y) > 1.6) this.rp.set(p.id, { x, y }); else { r.x += (x - r.x) * k; r.y += (y - r.y) * k; } }
  }
  leave() { this.dead = true; clearInterval(this.adT); clearTimeout(this.jt); this.room?.close(); this.lob?.close(); this.world = null; }
}
