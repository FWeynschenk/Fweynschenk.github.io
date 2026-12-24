// Bot players. They press the same buttons as people do.
import { B, HEROES, HERO_KEYS, T, UPS, price } from './data.js';
import { onPath, sOfX } from './maps.js';
import { getNav } from './nav.js';
import { clamp, sign } from './util.js';

const SKILL = [{ think: 0.42, miss: 0.35, cast: 0.22, duty: 0.5, dodge: 0.1, nerve: 0.8 }, { think: 0.26, miss: 0.16, cast: 0.45, duty: 0.78, dodge: 0.3, nerve: 0.95 }, { think: 0.16, miss: 0.05, cast: 0.8, duty: 1, dodge: 0.55, nerve: 1.05 }, { think: 0.09, miss: 0, cast: 1, duty: 1, dodge: 0.8, nerve: 1.12 }];
const MELEE = { molot: 1, needle: 1, crane: 1 };
// Order in which rows are bought, as weights: a, q, e, b
const TASTE = { rivet: [5, 2, 2, 3], kino: [5, 3, 1, 2], molot: [3, 3, 2, 4], needle: [4, 4, 2, 3], radio: [2, 4, 3, 3], crane: [3, 4, 2, 4], avia: [4, 3, 2, 3], kolba: [4, 3, 3, 3] };
export function bits(x, y) { const a = Math.round(Math.atan2(y, x) / (Math.PI / 4)), dx = Math.round(Math.cos((a * Math.PI) / 4)), dy = Math.round(Math.sin((a * Math.PI) / 4)); return (dx > 0 ? B.AR : dx < 0 ? B.AL : 0) | (dy > 0 ? B.AU : dy < 0 ? B.AD : 0); }
export function teamPicks(n, taken = []) { const left = HERO_KEYS.filter(k => !taken.includes(k)).sort(() => Math.random() - 0.5), out = []; while (out.length < n) out.push(left.pop() || HERO_KEYS[0]); return out; }

export class Bots {
  constructor(w, level = 1) { this.w = w; this.nav = getNav(w.map.key); this.level = level; this.m = new Map(); }
  mind(p) { let m = this.m.get(p.id); if (!m) this.m.set(p.id, (m = { t: 0, mode: 'lane', lane: p.id % this.w.map.lanes, laneT: 0, goal: null, stuck: 0, sx: 0, tgt: null, atk: null, cast: 0, buyT: Math.random(), wob: 0, pull: 0.9, want: -1, jh: 0, face: 0 })); return m; }
  input(p, dt) {
    const w = this.w, m = this.mind(p), k = SKILL[clamp(p.team === 1 || w.cfg.even ? this.level : Math.max(1, this.level), 0, 3)]; if (w.phase === 'end') return 0;
    if (w.canShop(p) && (m.buyT -= dt) <= 0) { m.buyT = 0.7; this.#shop(p, m); } if (!p.alive) { m.goal = null; return 0; }
    if ((m.t -= dt) <= 0) { m.t = k.think * (0.8 + Math.random() * 0.4); this.#think(p, m, k); }
    let b = m.recall ? 0 : this.#go(p, m, dt); if (m.recall) return B.REC;
    if (m.atk?.alive) { const t = m.atk, dx = t.x - p.x, dy = t.y + t.h * 0.5 - p.y - 1; if (Math.hypot(dx, dy) - t.r < p.s.aRng + 0.2) { if (p.s.aChg) { if (p.chg < m.pull) b |= bits(dx, dy); else m.pull = k.miss > 0.3 ? 0.35 + Math.random() * 0.6 : 0.75 + Math.random() * 0.25; } else if (m.gate) b |= m.err ? bits(dy, -dx) : bits(dx, dy); } if (p.s.fly && t.kind !== 'turret' && m.mode !== 'flee' && Math.abs(dx) < 9 && p.y < t.y + 3.6 && p.fuel > (p.on ? 1.2 : 0.25)) b |= B.J; }
    if (m.cast) { b &= ~(B.AL | B.AR | B.AU | B.AD); b |= m.cast; m.castT -= dt; if (m.castT <= 0) m.cast = 0; } return b;
  }
  #shop(p, m) {
    const list = UPS[p.hero], c = TASTE[p.hero], open = list.map((u, i) => i).filter(i => p.up[i] < list[i].max); if (!open.length) return;
    if (m.want < 0 || p.up[m.want] >= list[m.want].max) { let best = -1, bs = -1; for (const i of open) { const s = c[Math.floor(i / 3)] * (1 + Math.random()) / (1 + p.up[i] * 0.5); if (s > bs) { bs = s; best = i; } } m.want = best; } if (p.coin >= price(list[m.want], p.up[m.want]) && this.w.buy(p.id, m.want)) m.want = -1;
  }
  #danger(p, x, y) { let n = 0; for (const b of this.w.builds) if (b.alive && b.team !== p.team && this.w.covers(b, x, y, 0.8)) { let c = 0; for (const u of this.w.creeps) if (u.team === p.team && Math.abs(u.x - b.x) < T[b.kind].rng && Math.abs(u.y - b.y) < 5) c++; if (c < 2) n += b.kind === 'core' && !this.w.coreOpen(b.team) ? 1 : 1; } return n; }
  #think(p, m, k) {
    const w = this.w, hp = p.hp / p.max, d = p.team ? -1 : 1; let foe = null, fd = 13, foes = 0, pals = 0; for (const q of w.heroes) { if (!q.alive || q === p) continue; const l = Math.hypot(q.x - p.x, (q.y - p.y) * 1.2); if (q.team === p.team) { if (l < 13) pals++; } else if (q.cloak <= 0 && l < 15) { foes++; if (l < fd && w.clear(p.x, p.y + 1, q.x, q.y + 1, p.team)) { fd = l; foe = q; } } }
    m.gate = Math.random() < k.duty; m.err = Math.random() < k.miss; m.recall = false; m.wob = Math.random() * 2 - 1; const near = w.inBase(p);
    // flee
    const low = (foes > pals + 1 ? 0.48 : 0.3) / k.nerve; if (hp < low) m.flee = true; if (hp > (near ? 0.92 : 0.68)) m.flee = false; const safe = w.guard(p.team, p.x, p.y);
    if (m.flee) { m.mode = 'flee'; const base = w.map.base[p.team]; let gx = base.spawn, gy = base.y; if (hp > 0.16) { let bd = 24; for (const b of w.builds) if (b.alive && b.team === p.team && b.kind === 'turret') { const l = Math.hypot(b.x - p.x, b.y - p.y); if (l < bd && (b.x - p.x) * d < 5) { bd = l; gx = b.x - d * 2; gy = b.y; } } } for (const i of w.items) if (i.k === 'pack' && i.t <= 0 && Math.hypot(i.x - p.x, i.y - p.y) < 22 && (i.x - p.x) * d < 6) { gx = i.x; gy = i.y; } if (!near && p.quiet > 1.8 && !foes && Math.abs(p.x - base.x) > 22 && (gx === base.spawn || hp < 0.35 || p.coin > 220) && p.on && !this.#danger(p, p.x, p.y)) m.recall = true; this.#goal(m, gx, gy); }
    else if (near && (hp < 0.8 || (m.want >= 0 && p.coin >= price(UPS[p.hero][m.want], p.up[m.want]) * 0.9 && p.coin < price(UPS[p.hero][m.want], p.up[m.want])))) { m.mode = 'rest'; m.goal = null; }
    else {
      // which lane
      if ((m.laneT -= m.t + k.think) <= 0) { m.laneT = 9 + Math.random() * 6; let bs = -1e9; for (let l = 0; l < w.map.lanes; l++) { let sc = Math.random() * 1.2 + (l === m.lane ? 0.6 : 0); for (const q of w.heroes) if (q.team === p.team && q !== p && q.alive && (this.m.get(q.id)?.laneT > 0 ? this.m.get(q.id).lane === l : Math.abs(onPath(w.map.paths[l], sOfX(w.map.paths[l], q.x)).y - q.y) < 4)) sc -= 1.5; for (const c of w.creeps) if (c.lane === l && c.team === 1 - p.team) { const pr = p.team ? c.s / w.map.paths[l].len : 1 - c.s / w.map.paths[l].len; if (pr > 0.62) sc += (pr - 0.5) * (c.type === 'titan' ? 6 : 1.4); } for (const c of w.creeps) if (c.lane === l && c.type === 'titan' && c.team === p.team) sc += 2; if (sc > bs) { bs = sc; m.lane = l; } } }
      const path = w.map.paths[m.lane], len = path.len; let mine = null, cnt = 0; for (const c of w.creeps) if (c.team === p.team && c.lane === m.lane) { cnt++; const s = p.team ? len - c.s : c.s; if (mine === null || s > mine) mine = s; } let hold = 12; for (const b of w.builds) if (b.alive && b.team === p.team && b.kind === 'turret' && b.lane === m.lane) hold = Math.max(hold, (p.team ? len - sOfX(path, b.x) : sOfX(path, b.x)) + 2);
      const back = MELEE[p.hero] ? 0.4 : 2.6; let s = mine === null || cnt < 2 ? hold : Math.max(hold, mine - back); m.mode = 'lane';
      for (let i = 0; i < 12; i++) { const q = onPath(path, p.team ? len - s : s); if (this.#danger(p, q.x, q.y) && s > hold) s -= 2.5; else break; } const q = onPath(path, clamp(p.team ? len - s : s, 1, len - 1)); let gx = q.x + m.wob * 1.6, gy = q.y;
      // the press in the middle
      const pr = w.press, soon = pr.on || pr.at - w.t < 7; if (soon && this.level + p.team > 0) { let sent = 0, closer = 0; for (const o of w.heroes) if (o.team === p.team && o !== p && o.alive) { if (this.m.get(o.id)?.mode === 'press') sent++; if (Math.abs(o.x - pr.x) < Math.abs(p.x - pr.x)) closer++; } const size = w.heroes.filter(o => o.team === p.team).length; if ((m.press || sent + closer < Math.max(1, size - 1)) && hp > 0.5) { m.mode = 'press'; m.press = true; gx = pr.x + m.wob * 3 - d * 1.5; gy = pr.y; } } else m.press = false;
      // camps between waves, and packs on the way
      if (m.mode === 'lane' && hp < 0.75) for (const i of w.items) if (i.k === 'pack' && i.t <= 0 && Math.hypot(i.x - p.x, i.y - p.y) < 9) { gx = i.x; gy = i.y; } if (m.mode === 'lane' && !foe && cnt < 2 && hp > 0.6) for (const c of w.creeps) if (c.type === 'camp' && Math.hypot(c.x - p.x, c.y - p.y) < 14 && (c.x - w.map.w / 2) * d < 0) { gx = c.x - d * (MELEE[p.hero] ? 1 : 4); gy = c.y; m.camp = c; }
      // fight
      if (foe) { const power = hp * k.nerve + (safe ? 0.4 : 0) + pals * 0.35 - (foe.hp / foe.max) * 0.85 - (foes - 1) * 0.35 + (m.mode === 'press' ? 0.35 : 0) + (foe.hp < p.s.aDmg * 4 ? 0.5 : 0), dive = this.#danger(p, foe.x, foe.y); if (power > 0 && !dive) { const r = p.hero === 'crane' ? p.s.aRng * 0.8 : MELEE[p.hero] ? 0.9 : p.s.aChg ? 10 : p.s.fly ? 3 : Math.min(p.s.aRng * 0.72, 8.5), side = p.hero === 'needle' ? -foe.face : sign(p.x - foe.x) || -d; if (m.mode !== 'press' || Math.abs(foe.x - gx) < 9) { gx = foe.x + side * r + m.wob; gy = foe.y; } } else if (power < -0.35 && fd < 9) { gx = p.x - d * 7; gy = p.y; } }
      this.#goal(m, gx, gy);
    }
    // what to shoot
    let best = null, bs = 1e9; for (const t of w.foes(p.team)) { if (!w.sees(p.team, t) || t.inv > 0) continue; if (t.type === 'camp' && t !== m.camp && t.mad < 0) continue; if ((t.kind === 'turret' || t.kind === 'core') && !w.vulnerable(t)) continue; const l = Math.hypot(t.x - p.x, t.y + t.h / 2 - p.y - 1) - t.r; if (l > p.s.aRng) continue; const sc = l * 0.3 + (t.kind === 'hero' ? -4 - (1 - t.hp / t.max) * 3 : t.kind === 'creep' ? (t.hp / t.max) * 1.5 : w.escorted(t) ? -1 : 3); if (sc < bs && w.clear(p.x, p.y + 1, t.x, t.y + t.h * 0.5, p.team)) { bs = sc; best = t; } } if (p.hero === 'radio') { let need = 0.22; for (const q of w.heroes) if (q !== p && q.alive && q.team === p.team && 1 - q.hp / q.max > need && Math.hypot(q.x - p.x, q.y - p.y) < p.s.aRng && w.clear(p.x, p.y + 1, q.x, q.y + 1, p.team)) { need = 1 - q.hp / q.max; best = q; } } m.atk = best;
    m.dodge = foe && Math.random() < k.dodge * 0.3; if (!m.cast && Math.random() < k.cast) this.#cast(p, m, foe, fd, hp, foes, pals, d);
  }
  #cast(p, m, foe, l, hp, foes, pals, d) {
    const w = this.w, at = t => bits(t.x - p.x, t.y + t.h / 2 - p.y - 1), home = p.team ? B.AR : B.AL, use = (k, t) => { if (p[k === B.Q ? 'qcd' : 'ecd'] > 0) return; m.cast = k | (t ? (typeof t === 'number' ? t : at(t)) : 0); m.castT = 0.05; }, hit = m.atk?.team === p.team ? null : m.atk, pack = r => { let n = 0; for (const c of w.creeps) if (c.team === 1 - p.team && hit && Math.abs(c.x - hit.x) < r && Math.abs(c.y - hit.y) < 3) n++; return n; }, flee = m.mode === 'flee', build = hit && (hit.kind === 'turret' || hit.kind === 'core') && w.escorted(hit);
    switch (p.hero) {
      case 'rivet': if (foe && l < 8) use(B.Q, foe); else if (hit && pack(3) > 2) use(B.Q, hit); if ((foe && l < 9 && !flee) || build) use(B.E, hit); break;
      case 'kino': if (foe && l < 6.2) use(B.Q, foe); if (p.hist[0] && p.hist[0].hp - p.hp > p.max * 0.3 && hp < 0.55) use(B.E); break;
      case 'molot': if (foe && !flee && l > 2 && l < 9) use(B.Q, bits(foe.x - p.x, Math.max(0, foe.y - p.y))); else if (hit?.kind === 'creep' && pack(3) > 2) use(B.Q, hit); if (foe && p.quiet < 0.6 && hp < 0.85) use(B.E); break;
      case 'needle': if (foe && !flee && l < 5.5) use(B.Q, foe); else if (flee && foe) use(B.Q, home); if (foe && ((l > 4 && l < 12 && !flee) || (flee && l < 9))) use(B.E); break;
      case 'radio': if ((hp < 0.7 || w.heroes.some(q => q.team === p.team && q !== p && q.alive && q.hp < q.max * 0.75 && Math.hypot(q.x - p.x, q.y - p.y) < 6)) && (foes || hp < 0.5)) use(B.Q); if (foe && l < 5.8) use(B.E, foe); break;
      case 'crane': if (foe && l > 3 && l < p.s.qRng && (!this.#danger(p, p.x, p.y) || hp > 0.6) && !flee) use(B.Q, foe); else if (flee && foe && l < 8) use(B.Q, home | B.AU); if (foe && ((flee && l < 7) || p.s.eDmg)) use(B.E, flee ? (foe.x > p.x ? B.AR : B.AL) : foe); break;
      case 'avia': { const under = [...w.foes(p.team)].filter(t => Math.abs(t.x - p.x) < 2.5 && t.y < p.y - 1 && t.y > p.y - 12).length; if (under > 1 || (foe && Math.abs(foe.x - p.x) < 3 && foe.y < p.y + 0.5) || (hit && pack(3) > 2 && l > 3 && Math.abs(hit.x - p.x) < 4)) use(B.Q); if (foe && !flee && l < 6) use(B.E, foe); else if (flee && foe && l < 7) use(B.E, home); break; }
      case 'kolba': if (foe && l < 7.5) use(B.Q, foe); else if (hit && pack(3) > 2) use(B.Q, hit); if (p.ecd <= 0) { let n = 0; for (const a of w.areas) if (a.own === p.id) for (const t of w.foes(p.team)) if (Math.hypot(t.x - a.x, t.y - a.y) < 2.6) n += t.kind === 'hero' ? 3 : 1; if (n > 3 || (foe && l < 2.4)) use(B.E); } break;
    }
  }
  #goal(m, x, y) { const n = this.nav.nearest(clamp(x, 1, this.w.map.w - 1), y); m.goal = n.i; m.gx = Math.abs(n.y - y) < 1.5 ? clamp(x, n.x - 1.6, n.x + 1.6) : n.x; }
  // Walk the graph towards the goal.
  #go(p, m, dt) {
    if (m.goal == null) return 0; const N = this.nav.nodes, act = 0; let b = act; if (m.jh > 0) m.jh -= dt;
    if (p.on || m.at == null) { const n = this.nav.nearest(p.x, p.y, true); if (n.i !== m.at) m.at = n.i; m.e = this.nav.to(m.goal).next[m.at]; m.fromX = p.x; } const e = m.e, tick = this.w.t;
    if (!e) { const dx = m.gx - p.x; if (Math.abs(dx) > 0.5) b |= dx > 0 ? B.R : B.L; if (m.dodge && p.on) { b |= B.J; m.dodge = false; } } else {
      const t = N[e.to], a = N[m.at], dy = t.y - p.y; let tx = t.x; if ((e.k === 'p' || e.k === 'l') && p.y < t.y + 0.2) tx = e.x; if (e.k === 'j' && e.up && dy > -0.1) tx = a.x; if (e.k === 'f' && p.y > a.y - 0.4) tx = e.x; const dx = tx - p.x; if (Math.abs(dx) > (p.on ? 0.25 : 0.35)) b |= dx > 0 ? B.R : B.L; else if (e.k === 'w' && p.on) b |= t.x > a.x ? B.R : B.L;
      if (e.k === 'd' && p.on) { if (p.on === 2) b |= B.D; else b |= t.x > p.x ? B.R : B.L; }
      if (e.k === 'j' || (e.k === 'w' && !p.on && dy > 0.4)) { if (p.on) { if (Math.abs(p.x - a.x) < 1.3 || dy < 2.2) { if (!(p.pb & B.J)) b |= B.J; } } else if (p.s.fly ? true : (p.s.hover && p.jl === 0)) { if (dy > -0.25 || (Math.abs(t.x - p.x) > 1.2 && dy > -1.8)) b |= B.J; } else if (p.vy > 3) { if (p.s.jumps > 1 || dy > -1.5) b |= B.J; } else if (p.vy < 2 && (dy > 0.1 || (dy > -1.5 && Math.abs(t.x - p.x) > 3)) && p.jl > 0 && !(p.pb & B.J)) b |= B.J; else if (p.vy > 0) b |= p.pb & B.J; }
      if (e.k === 'l' && !p.on && p.y > t.y + 0.3) { b &= ~(B.L | B.R); b |= t.x > p.x ? B.R : B.L; } if (!p.on && dy < -1.3 && e.k !== 'j') b |= B.D; if (m.dodge && p.on && e.k === 'w') { b |= B.J; m.dodge = false; }
    }
    // stuck: hop somewhere else
    if ((m.stT = (m.stT || 0) + dt) > 1.2) { m.stT = 0; const moved = Math.hypot(p.x - (m.sx || 0), p.y - (m.sy || 0)); m.stuck = moved < 0.6 && e ? m.stuck + 1 : 0; m.sx = p.x; m.sy = p.y; if (m.stuck > 1) m.free = 0.6; } if (m.free > 0) { m.free -= dt; b = (p.id + Math.floor(tick)) % 2 ? B.L : B.R; if (!(p.pb & B.J) || p.vy > 2) b |= B.J; if (p.on === 2 && m.stuck > 2) b = B.D; this.stucks = (this.stucks || 0) + dt; } return b;
  }
}
