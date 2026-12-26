// A battle shared over the net: who is in it, which side and units they have, and who hosts. The host's computer runs the battle.
import { newCode, openRoom } from './net.js'
import { BATTLES, LEVELS, FORMS } from './data.js'
import { applyCmd, drive, newPilot, seat, swapWeapon, unseat, useHorse } from './pilot.js'
import { RATE, createCaster, createPuppet, dump, hush, packEvents, packInput, readInput, takeOver } from './wire.js'
import { clamp } from './util.js'
export const VERSION = 1, MAX = 8
export const cleanName = n => String(n || '').replace(/[<>&"]/g, '').trim().slice(0, 16) || 'Player'
export const cleanCfg = (c = {}) => ({ mode: c.mode === 'coop' ? 'coop' : 'versus', battle: BATTLES.some(b => b.id === c.battle) ? c.battle : 'changping', level: Object.hasOwn(LEVELS, c.level) ? c.level : 'normal', size: [.6, 1, 1.35].includes(+c.size) ? +c.size : 1, seed: c.seed >>> 0 })
const num = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : undefined, ORDERS = ['move', 'hold', 'charge', 'attack', 'follow', 'form', 'fire', 'auto']
// on: { lobby(), battle(cfg, dump), roster(), note(text), closed(why), refused(), hosting() }
export function createOnline(on) {
  const N = { phase: 'idle', host: false, self: '', roster: [], own: [], cfg: cleanCfg(), code: '', on: false, frozen: false }, guests = new Map(); let room = null, hostId = null, S = null, P = null, C = null, G = null, snapT = 0, inT = 0, seq = 0, out = [], dead = false, waitT = 0, early = []
  const me = () => N.roster.find(r => r.id === N.self), find = id => N.roster.find(r => r.id === id), tell = (o, to) => room?.send(o, to)
  Object.defineProperties(N, { side: { get: () => me()?.side || 0 }, me: { get: me }, G: { get: () => G }, peers: { get: () => room?.peers.size || 0 } }); N.nameOf = id => find(id)?.name || ''
  // ---- coming and going
  N.open = async (name, cfg) => { N.host = true; N.cfg = cleanCfg(cfg); N.code = newCode(); room = await openRoom(N.code); if (dead) return room.close(); N.self = room.self; N.roster = [{ id: N.self, name: cleanName(name), side: 0, man: -1, ready: 0, kills: 0 }]; N.phase = 'lobby'; wire(); on.lobby() }
  N.join = async (name, code, wait = 20000) => { N.host = false; N.code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); N.name = cleanName(name); room = await openRoom(N.code); if (dead) return room.close(); N.self = room.self; await new Promise(r => { N.joined = r; wire(); setTimeout(r, wait) }); N.joined = null; if (N.phase === 'idle' && !dead) { const why = N.why || 'No battle found with that code'; N.leave(); throw new Error(why) } }
  N.leave = () => { if (dead) return; dead = true; tell({ t: 'bye' }); const r = room; room = null; setTimeout(() => r?.close(), 150); N.on = false; N.phase = 'idle'; N.joined?.() }
  const bye = () => tell({ t: 'bye' }); if (typeof addEventListener !== 'undefined') addEventListener('pagehide', bye)
  // ---- the host's book-keeping
  const state = to => tell({ t: 'state', v: VERSION, phase: N.phase, cfg: N.cfg, roster: N.roster, own: N.own }, to), changed = () => { if (N.host) state(); mark(); N.phase === 'lobby' ? on.lobby() : on.roster() }
  /** Share the units of each side among the people on it, moving as few as possible. */
  const deal = () => { if (!S) return; for (const s of [0, 1]) { const ps = N.roster.filter(r => r.side === s).map(r => r.id), L = S.units.filter(u => u.side === s && !u.T.hero); if (!ps.length) { for (const u of L) { N.own[u.id] = 0; u.auto = true } continue } const none = L.every(u => !ps.includes(N.own[u.id])), n = id => L.filter(u => N.own[u.id] === id).length, by = f => ps.reduce((a, b) => f(n(b), n(a)) ? b : a); if (none) L.sort((a, b) => a.x - b.x).forEach((u, i) => { N.own[u.id] = ps[Math.floor(i * ps.length / L.length)] }); for (const u of L) if (!ps.includes(N.own[u.id])) { N.own[u.id] = by((x, y) => x < y); u.auto = true } for (let g = 0; g < 20; g++) { const a = by((x, y) => x > y), b = by((x, y) => x < y); if (n(a) - n(b) < 2) break; const u = L.filter(u => N.own[u.id] === a).pop(); N.own[u.id] = b; u.auto = true } } }
  /** Write names and owners onto men and units. */
  const mark = () => { if (!S) return; const by = new Map(N.roster.filter(r => r.man >= 0).map(r => [r.man, r.id])); for (const m of S.men) { const w = by.get(m.id) || null; if (m.who !== w) m.who = w; if (!N.host && m !== P.man) m.player = !!w } S.units.forEach(u => { u.owner = N.own[u.id] || null }) }
  const setMan = (id, m) => { const r = find(id); if (!r) return; r.man = m ? m.id : -1; changed() }
  const balance = () => N.cfg.mode === 'coop' ? 0 : N.roster.filter(r => r.side === 0).length > N.roster.filter(r => r.side === 1).length ? 1 : 0
  const gone = (id, quiet) => { const r = find(id); if (!r || dead) return; N.roster = N.roster.filter(q => q !== r); if (!quiet) on.note(`${r.name} left`)
    if (N.host) { const g = guests.get(id); if (g?.man) unseat(g.man); guests.delete(id); deal(); return changed() }
    if (id === hostId) { const next = N.roster[0]; if (!next) return N.fail('The host left'); hostId = next.id; if (next.id === N.self) return become(); G?.fresh(); on.note(`${next.name} is hosting now`); mark(); N.phase === 'lobby' ? on.lobby() : on.roster() } }
  N.fail = why => { if (dead) return; N.leave(); on.closed(why) }
  /** The host has left and we are first in line: our copy becomes the battle. */
  const become = () => { N.host = true; hostId = null; on.note('The host left. You are hosting now'); if (S) { takeOver(S); G = null; C = createCaster(S); C.seq = 0; for (const r of N.roster) if (r.id !== N.self) { const m = S.men[r.man], g = guest(r.id); if (m && m.state < 3) { g.man = m; m.player = true; m.pilot = g.pilot; g.pilot.yaw = m.yaw } } hookPilots(); deal(); on.hosting() } changed() }
  const guest = id => { let g = guests.get(id); if (!g) guests.set(id, g = { id, pilot: newPilot(), man: null, seq: 0, at: performance.now(), vx: 0, vz: 0 }); return g }
  // ---- messages
  const wire = () => { const r = room; r.onJoin = id => { if (N.phase === 'idle' && !N.host) tell({ t: 'hello', v: VERSION, name: N.name }, id) }; r.onLeave = id => gone(id); r.onMsg = (d, id) => { if (dead || !d || typeof d !== 'object') return; if (d.t === 'bye') return gone(id); N.host ? asHost(d, id) : asGuest(d, id) }; r.onRaw = (b, id) => { if (dead || !(b instanceof ArrayBuffer) || !b.byteLength) return; const k = new DataView(b).getUint8(0); if (N.host) { const g = guests.get(id); if (g && k === 3 && S) readInput(S, g, b) } else if (id === hostId && G) { if (k === 8) G.bodies(b); else if (k === 9) G.extra(b) } }; if (!N.host) for (const id of r.peers) r.onJoin(id) }
  const asHost = (d, id) => {
    if (d.t === 'hello') { if (d.v !== VERSION) return tell({ t: 'no', why: 'Your copy of the game is a different version. Reload the page.' }, id); if (find(id)) return state(id); if (N.roster.length >= MAX) return tell({ t: 'no', why: 'That battle is full' }, id); const r = { id, name: cleanName(d.name), side: balance(), man: -1, ready: 0, kills: 0 }; N.roster.push(r); guest(id); on.note(`${r.name} joined`); deal(); if (N.phase === 'battle') tell({ t: 'battle', cfg: N.cfg, dump: dump(S), roster: N.roster, own: N.own, v: VERSION }, id); return changed() }
    const r = find(id), g = guests.get(id); if (!r || !g) return
    if (d.t === 'side') { if (N.phase === 'lobby' && N.cfg.mode === 'versus') { r.side = d.side ? 1 : 0; changed() } return } if (d.t === 'ready') { r.ready = d.n >>> 0; return changed() } if (N.phase !== 'battle' || !S) return
    if (d.t === 'take') { const m = S.men[d.m]; if (!m || m.side !== r.side || m.state !== 0 || m.player || m.flee) return tell({ t: 'refuse', m: d.m }, id); if (g.man) unseat(g.man); g.man = m; seat(S, m); m.pilot = g.pilot; g.pilot.yaw = m.yaw; hush(g); setMan(id, m) }
    else if (d.t === 'free') { if (g.man) unseat(g.man); g.man = null; setMan(id, null) }
    else if (d.t === 'act' && g.man?.state === 0) { if (d.k === 'swap') swapWeapon(S, g.man); else if (d.k === 'horse') useHorse(S, g.man); else if (d.k === 'rally' && g.man.hero) S.rally(g.man) }
    else if (d.t === 'ord' && Array.isArray(d.c)) for (const c of d.c.slice(0, 32)) { const u = S.units[c?.u]; if (!u || N.own[u.id] !== id || !ORDERS.includes(c.k) || c.form !== undefined && c.form !== null && !Object.hasOwn(FORMS, c.form)) continue; if (c.k === 'form' && !c.form) continue; applyCmd(S, { u: u.id, k: c.k, x: num(c.x, -400, 400), z: num(c.z, -400, 400), yaw: num(c.yaw, -99, 99), run: !!c.run, form: c.form || undefined, target: c.target, lead: S.men[c.lead]?.side === u.side ? c.lead : -1, foff: [num(c.foff?.[0], -120, 120) || 0, num(c.foff?.[1], -60, 60) || 0], v: c.v }) } }
  const asGuest = (d, id) => {
    if (d.t === 'no' && N.phase === 'idle') { N.why = String(d.why).slice(0, 120); return N.joined?.() } if (hostId && id !== hostId) { if (d.t === 'state' && N.roster[1]?.id === id && Array.isArray(d.roster) && !d.roster.some(r => r.id === hostId)) gone(hostId); else return }
    if (d.t === 'state' || d.t === 'battle') { if (!Array.isArray(d.roster)) return; hostId = id; N.cfg = cleanCfg(d.cfg); N.roster = d.roster.slice(0, MAX).map(r => ({ id: String(r.id), name: cleanName(r.name), side: r.side ? 1 : 0, man: r.man | 0, ready: r.ready, kills: r.kills | 0 })); N.own = Array.isArray(d.own) ? d.own : []; const was = N.phase; N.phase = d.t === 'battle' ? 'battle' : d.phase === 'lobby' ? 'lobby' : 'battle'
      if (d.t === 'battle') { S = null; G = null; N.on = false; early = []; on.battle(N.cfg, d.dump) } else if (N.phase === 'lobby') { if (was === 'battle') { S = null; G = null; N.on = false } on.lobby() } else { mark(); on.roster() } N.joined?.(); return }
    if (d.t === 'ev' && Array.isArray(d.e)) { if (G) G.events(d); else early.push(d) } else if (d.t === 'refuse') { if (P?.man && P.man.id === d.m) on.refused() } }
  // ---- what the menus do
  N.setCfg = c => { if (!N.host) return; N.cfg = cleanCfg({ ...N.cfg, ...c }); if (N.cfg.mode === 'coop') for (const r of N.roster) r.side = 0; else if (c.mode) N.roster.forEach((r, i) => { r.side = i % 2 }); changed() }
  N.setSide = s => { if (N.phase !== 'lobby' || N.cfg.mode === 'coop') return; if (N.host) { me().side = s; changed() } else tell({ t: 'side', side: s }, hostId) }
  N.start = () => { if (!N.host) return; N.cfg.seed = Math.random() * 2 ** 32 >>> 0; N.phase = 'battle'; N.own = []; for (const r of N.roster) { r.man = -1; r.kills = 0; r.ready = 0 } for (const g of guests.values()) { g.man = null; g.seq = 0; g.presses = undefined } S = null; N.on = false; tell({ t: 'battle', cfg: N.cfg, dump: null, roster: N.roster, own: [], v: VERSION }); on.battle(N.cfg, null) }
  N.toLobby = () => { if (!N.host) return; N.phase = 'lobby'; S = null; C = null; N.on = false; for (const r of N.roster) { r.man = -1; r.ready = 0 } for (const g of guests.values()) g.man = null; changed() }
  // ---- the battle itself
  const hookPilots = () => { const own = S.playerStep; S.playerStep = (m, dt) => m.pilot ? drive(S, m.pilot, m, dt) : own(m, dt); S.net = true }
  /** The armies stand ready on this computer. */
  N.attach = (sim, player) => { S = sim; P = player; S.net = true; seq = 0; out = []; snapT = 0; if (N.host) { C = createCaster(S); hookPilots(); N.own = []; deal(); N.frozen = N.roster.length > 1; waitT = performance.now() + 25000; me().ready = N.cfg.seed; N.on = true; changed() } else { G = createPuppet(S, P); G.say = on.note; for (const d of early) G.events(d); early = []; mark(); N.on = true; N.frozen = false; tell({ t: 'ready', n: N.cfg.seed }, hostId) } }
  N.waiting = () => N.roster.filter(r => r.ready !== N.cfg.seed).map(r => r.name)
  N.order = c => { const u = S.units[c.u]; if (N.host) return; if (u) u.mineT = G.clock + .9; if (!N.ords) { N.ords = []; queueMicrotask(() => { tell({ t: 'ord', c: N.ords }, hostId); N.ords = null }) } N.ords.push(c) }
  N.took = m => { m.who = N.self; if (N.host) setMan(N.self, m); else tell({ t: 'take', m: m.id }, hostId) }
  N.freed = () => { if (N.host) { if (me()) setMan(N.self, null) } else tell({ t: 'free' }, hostId) }
  N.act = k => { if (N.host) return; if (k === 'swap' && P.man) P.man.swapAt = G.clock; tell({ t: 'act', k }, hostId) }
  /** Host, after each batch of steps and before the events are shown. */
  N.cast = dt => { if (N.frozen && (!N.waiting().length || performance.now() > waitT)) N.frozen = false; for (const e of S.events) if (e.k === 'die' && e.by?.who) { const r = find(e.by.who); if (r) r.kills++ } const now = performance.now(); for (const g of guests.values()) if (now - g.at > 700) hush(g); if (!guests.size) return; if (S.events.length) { const e = packEvents(S.events); out.push(...e) } if ((snapT -= dt) > 0) return; snapT = Math.max(snapT + RATE, 0); if (out.length) { tell({ t: 'ev', s: S.t, e: out }); out = [] } C.scan(); let first = true; for (const g of guests.values()) { if (find(g.id)?.ready !== N.cfg.seed) continue; C.bodies(g.vx, g.vz, b => room.raw(b, g.id)); room.raw(C.extra(g, first), g.id); first = false } }
  /** Guest, once per displayed frame. */
  N.frame = (dt, steps, cam) => { if (!G) return; if (G.lag() > 15000 && G.on) return N.fail('The connection was lost'); G.frame(dt, steps); if ((inT -= dt) <= 0) { inT = Math.max(inT + 1 / 30, 0); room.raw(packInput(P, ++seq, G.rt, cam), hostId); G.sent(seq) } }
  return N }
