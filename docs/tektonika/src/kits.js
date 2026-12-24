// What attacks and abilities do. Movement parts are in move.js because clients predict them.
import { groundBelow } from './maps.js';
import { clamp, sign } from './util.js';
const r2 = v => Math.round(v * 100) / 100;

export function attack(w, p, d) {
  const s = p.s, a = { rivet: 'shot', kino: 'shot', avia: 'shot', radio: 'beam', molot: 'melee', needle: 'melee', crane: 'melee', kolba: 'lob' }[p.hero]; let dmg = s.aDmg, extra = 0; if (p.cloak > 0 && p.hero === 'needle') { extra = s.eDmg; p.cloak = 0; w.ev('unveil', { i: p.id }); }
  const o = { by: 'a', steal: s.aSteal + (p.over > 0 ? s.eSteal : 0), burn: p.hero === 'avia' ? s.aBurn : 0 };
  if (a === 'shot') {
    const c = s.aChg ? p.chg : 1, rng = s.aRng * (0.55 + 0.45 * c), q = w.aim(p, d, rng), k = { rivet: 'rivet', kino: 'ray', avia: 'twin' }[p.hero]; if (s.aChg) dmg *= 1 + 2 * c * c; if (k === 'rivet') { const a = (Math.random() - 0.5) * 0.11, x = q.x; q.x = x * Math.cos(a) - q.y * Math.sin(a); q.y = x * Math.sin(a) + q.y * Math.cos(a); } let y = p.y + 1; if (k === 'twin') y += p.an & 1 ? 0.18 : -0.12;
    w.shoot({ k, team: p.team, own: p.id, x: p.x + q.x * 0.7, y: y + q.y * 0.7, vx: q.x * s.aSpd, vy: q.y * s.aSpd, r: s.aR, dmg, rng, pierce: c < 1 ? 0 : s.aPierce, o: c === 1 && s.aChg ? { ...o, crit: 1 } : o, ...(s.aHigh ? { touch(w, z, t) { const low = t.y + t.h < p.y + 0.4; w.hurt(t, dmg * (low ? 1 + s.aHigh : 1), p.id, { ...o, crit: low }); z.dead = 1; } } : {}) });
  } else if (a === 'beam') {
    // Stays on its target while the target is roughly ahead. Hurt allies come first, then enemies.
    const ox = p.x, oy = p.y + 1; let best = null, bs = -1e9; const look = (t, ally) => { const dx = t.x - ox, dy = t.y + t.h * 0.5 - oy, l = Math.hypot(dx, dy) || 1, same = t === p.lk, dot = (dx * d.x + dy * d.y) / l; if (l - t.r > s.aRng * (same ? 1.15 : 1) || (l > 1 && dot < (same ? 0.3 : 0.72))) return; const sc = dot + (same ? 1 : 0) + (ally ? 0.4 + (1 - t.hp / t.max) * 2 : t.kind === 'hero' ? 0.8 : 0); if (sc > bs && w.clear(ox, oy, t.x, t.y + t.h * 0.5, p.team)) { bs = sc; best = t; } };
    for (const q of w.heroes) if (q !== p && q.alive && q.team === p.team && q.hp < q.max - 1) look(q, true); for (const t of w.foes(p.team)) if (w.sees(p.team, t) && !(t.inv > 0)) look(t, false);
    if (best !== p.lk) { p.lk = best; p.lkT = 0; } const x = best ? best.x : ox + d.x * s.aRng * 0.6, y = best ? best.y + best.h * 0.5 : oy + d.y * s.aRng * 0.6, ally = best && best.team === p.team; if (ally) w.heal(best, s.aHeal, p.id); else if (best) { w.hurt(best, dmg * (1 + s.aLock * Math.min(1, p.lkT / 1.6)), p.id, { ...o, keep: 0 }); p.lkT += s.aRate; } w.ev('beam', { i: p.id, x: r2(x), y: r2(y), m: ally ? 2 : best ? 1 : 0, n: best?.kind === 'hero' ? best.id : -1, h: r2(Math.min(1, p.lkT / 1.6)) });
  } else if (a === 'melee') {
    const third = s.aThird && p.cb % 3 === 2, big = third ? 1.3 : 1, q = w.aim(p, d, s.aRng * big + 0.6, 0.7), cx = p.x + q.x * s.aRng * 0.55, cy = p.y + 0.9 + q.y * s.aRng * 0.55, R = s.aRng * 0.62 * big; let hit = 0;
    for (const t of [...w.foes(p.team)]) { const x = clamp(cx, t.x - t.r, t.x + t.r), y = clamp(cy, t.y, t.y + t.h); if (Math.hypot(x - cx, y - cy) > R || !w.clear(p.x, p.y + 1, t.x, clamp(p.y + 1, t.y + 0.3, t.y + t.h - 0.2), p.team)) continue; hit++; const back = s.aBack && t.kind === 'hero' && t.face * (t.x - p.x) > 0, tip = s.aTip && Math.hypot(x - p.x, y - p.y - 0.9) > s.aRng * 0.6, m = 1 + (back ? s.aBack : 0) + (tip ? s.aTip : 0) + (third ? s.aThird : 0); w.hurt(t, dmg * m * (hit > 1 ? 0.7 : 1) + (hit === 1 ? extra : 0), p.id, { ...o, crit: m > 1, kx: q.x * s.aKnock * (third ? 2.2 : 1), ky: third ? 11 : extra ? 6 : 0, slow: s.aSlow ? [s.aSlow, 1.2] : 0 }); }
    w.ev('swing', { i: p.id, dx: r2(q.x), dy: r2(q.y), n: hit, ...(third ? { h: 1 } : {}) });
  } else {
    // Flasks fly in an arc that lands on the target.
    const q = w.aim(p, d, s.aRng, 0.8), g = 26, l = Math.max(1.5, q.t ? q.l : s.aRng * 0.75), tx = q.x * l, ty = q.y * l, T = clamp(l / s.aSpd, 0.22, 0.8); w.shoot({ k: 'flask', team: p.team, own: p.id, x: p.x + q.x * 0.5, y: p.y + 1.2, vx: tx / T, vy: (ty + 0.5 * g * T * T) / T, g, r: s.aR, dmg, rng: 30, splash: 1, o, end(w, z) { w.blast(z.x, z.y, s.aSplash, dmg, p.id, p.team, { ...o, burn: s.aBurn }); w.ev('boom', { x: r2(z.x), y: r2(z.y), r: s.aSplash, c: 'flask', i: p.id }); const g = groundBelow(w.map, z.x, z.y + 0.4).y; if (z.y - g < 5) w.addArea({ k: 'pool', team: p.team, own: p.id, x: z.x, y: g, r: 1.25, t: s.aPool, v: 14 }); } });
  }
}

const boom = (w, p, x, y, r, d, c, o = {}) => { w.blast(x, y, r, d, p.id, p.team, { by: 'q', ...o }); w.ev('boom', { x: r2(x), y: r2(y), r: r2(r), c, i: p.id }); };
export const KITS = {
  rivet: {
    q(w, p) { const s = p.s; w.shoot({ k: 'charge', team: p.team, own: p.id, x: p.x + p.cx * 0.5, y: p.y + 1, vx: p.cx * 17 + p.vx * 0.4, vy: p.cy * 17 + (p.cy < -0.5 ? 0 : 5), g: 34, r: 0.3, sticky: 0.45, rng: 99, life: 2, end(w, z) { boom(w, p, z.x, z.y, s.qR, s.qDmg, 'charge', { knock: 11 }); const dx = p.x - z.x, dy = p.y + 0.8 - z.y, l = Math.hypot(dx, dy); if (p.alive && l < s.qR + 0.6) { p.vx += (dx / (l || 1)) * 9; p.vy = Math.max(p.vy, 0) + 17; p.on = 0; p.jc = 0; p.kn = 0.2; } } }); },
    e(w, p) { p.over = p.s.eT; },
  },
  kino: {
    q(w, p) { const s = p.s, q = w.aim(p, { x: p.cx, y: p.cy }, s.qRng, 0.75); p.cx = q.x; p.cy = q.y; for (const t of [...w.foes(p.team)]) { const dx = t.x - p.x, dy = t.y + t.h / 2 - p.y - 1, l = Math.hypot(dx, dy) || 1; if (l - t.r > s.qRng || (l > 1 && (dx * q.x + dy * q.y) / l < 0.78) || !w.clear(p.x, p.y + 1, t.x, t.y + t.h / 2, p.team)) continue; w.hurt(t, s.qDmg, p.id, { by: 'q', stun: s.qStun, slow: [s.qSlow, 2.2] }); } w.ev('cone', { i: p.id, x: r2(p.x), y: r2(p.y + 1), dx: r2(q.x), dy: r2(q.y), r: s.qRng }); },
    e(w, p) { const h = p.hist[0]; if (!h) return; const s = p.s, x = p.x, y = p.y; if (s.eBoom) boom(w, p, x, y + 0.8, 3, s.eBoom, 'flash', { by: 'e' }); p.x = h.x; p.y = h.y + 0.05; p.vx = p.vy = 0; p.stun = p.slow = p.burnT = 0; p.inv = 0.25; if (h.hp > p.hp) w.heal(p, (h.hp - p.hp) * s.eHeal, p.id); p.hist = []; w.ev('rewind', { i: p.id, x: r2(x), y: r2(y), tx: r2(p.x), ty: r2(p.y) }); },
  },
  molot: {
    slam(w, p) { const s = p.s; w.blast(p.x, p.y + 0.4, s.qR, s.qDmg, p.id, p.team, { by: 'q', knock: 8, slow: [s.qSlow, 1.6], flat: 1 }); w.ev('boom', { x: r2(p.x), y: r2(p.y), r: s.qR, c: 'slam', i: p.id }); },
    e(w, p) { p.shield = p.s.eShield; p.shieldT = p.s.eT; }, unshield(w, p) { if (p.s.eBoom) boom(w, p, p.x, p.y + 0.8, 3.2, p.s.eBoom, 'case', { by: 'e', knock: 7 }); },
  },
  needle: {
    ram(w, p) { for (const t of [...w.foes(p.team)]) if (!p.rams.has(t) && Math.abs(t.x - p.x) < t.r + 1 && p.y < t.y + t.h + 0.6 && p.y + p.h > t.y - 0.6) { p.rams.add(t); w.hurt(t, p.s.qDmg, p.id, { by: 'q' }); } },
    e(w, p) { p.cloak = p.s.eT; },
  },
  radio: {
    q(w, p) { const g = groundBelow(w.map, p.x, p.y + 0.3).y, s = p.s; w.areas = w.areas.filter(a => a.k !== 'mast' || a.own !== p.id); w.addArea({ k: 'mast', team: p.team, own: p.id, x: p.x, y: Math.max(g, p.y - 8), r: s.qR, t: s.qT, v: s.qHeal }); },
    e(w, p) { const s = p.s, q = w.aim(p, { x: p.cx, y: p.cy }, s.eR, 0.75); for (const t of [...w.foes(p.team)]) { const dx = t.x - p.x, dy = t.y + t.h / 2 - p.y - 1, l = Math.hypot(dx, dy) || 1; if (l - t.r > s.eR || (l > 1.2 && (dx * q.x + dy * q.y) / l < 0.7) || !w.clear(p.x, p.y + 1, t.x, t.y + t.h / 2, p.team)) continue; w.hurt(t, s.eDmg, p.id, { by: 'e', silence: s.eSilence, kx: q.x * s.eKnock, ky: 7 + q.y * 6 }); } w.ev('jam', { i: p.id, x: r2(p.x), y: r2(p.y + 1), dx: r2(q.x), dy: r2(q.y), r: s.eR }); },
  },
  crane: {
    q(w, p) { const s = p.s, q = w.aim(p, { x: p.cx, y: p.cy }, s.qRng, 0.8); w.shoot({ k: 'hook', team: p.team, own: p.id, x: p.x + q.x * 0.8, y: p.y + 1 + q.y * 0.8, vx: q.x * 31, vy: q.y * 31, r: 0.35, rng: s.qRng, end(w, z) { if (z.rng <= 0 || !p.alive || p.stun > 0) return; const dx = z.x - p.x, dy = z.y - p.y - 0.8, l = Math.hypot(dx, dy); if (l < 1.5) return; p.dk = 6; p.dt = Math.max(0.05, (l - 0.7) / 27); p.dvx = (dx / l) * 27; p.dvy = (dy / l) * 27; p.on = 0; p.qcd *= 0.6; w.ev('reel', { i: p.id, t: -1, x: r2(z.x), y: r2(z.y - 0.9) }); }, touch(w, z, t) { if (t.type === 'camp') return; z.dead = 1; w.hurt(t, s.qDmg, p.id, { by: 'q', stun: s.qStun }); if (t.kind === 'hero' && t.alive) { const x = p.x + sign(t.x - p.x) * 1.3, y = p.y + 0.15; w.ev('reel', { i: p.id, t: t.id, x: r2(t.x), y: r2(t.y) }); t.vx = (x - t.x) * 5.2; t.vy = (y - t.y) * 4 + 6; t.on = 0; t.kn = 0.3; t.dt = 0.17; t.dk = 5; t.dvx = (x - t.x) / 0.17; t.dvy = (y - t.y) / 0.17; } } }); },
    e(w, p) { const s = p.s, d = p.cx ? sign(p.cx) : p.face, x = p.x + d * 1.7, g = groundBelow(w.map, x, p.y + 1.2), y = Math.max(g.y, p.y - 3); w.walls = w.walls.filter(a => a.own !== p.id); w.walls.push({ x, y, h: s.eH, team: p.team, own: p.id, t: s.eT, d }); if (s.eDmg) for (const t of [...w.foes(p.team)]) if (Math.abs(t.x - x) < t.r + 1.1 && t.y < y + s.eH && t.y + t.h > y) w.hurt(t, s.eDmg, p.id, { by: 'e', stun: s.eStun }); w.ev('wall', { x: r2(x), y: r2(y), i: p.id }); },
  },
  avia: {
    q(w, p) { const s = p.s; for (let i = 0; i < s.qN; i++) w.later(i * 0.12, () => { if (!p.alive) return; w.shoot({ k: 'bomb', team: p.team, own: p.id, x: p.x, y: p.y + 0.5, vx: p.vx * 0.55 + (p.cx || p.face) * (1 + i * 3), vy: Math.min(p.vy * 0.3, 0) + 2, g: 32, r: 0.32, rng: 99, splash: 1, dmg: s.qDmg, end(w, z) { boom(w, p, z.x, z.y, s.qR, s.qDmg, 'bomb', { knock: 5 }); } }); }); },
    ram(w, p) { for (const t of [...w.foes(p.team)]) if (!p.rams.has(t) && Math.abs(t.x - p.x) < t.r + 1.1 && p.y < t.y + t.h + 0.6 && p.y + p.h > t.y - 0.6) { p.rams.add(t); w.hurt(t, p.s.eDmg, p.id, { by: 'e', kx: p.dvx * 0.35, ky: p.s.eKnock }); } },
  },
  kolba: {
    q(w, p) { const s = p.s, q = w.aim(p, { x: p.cx, y: p.cy }, 9, 0.75), T = 0.45, l = q.t ? q.l : 6; w.shoot({ k: 'vial', team: p.team, own: p.id, x: p.x, y: p.y + 1.2, vx: (q.x * l) / T, vy: (q.y * l + 0.5 * 26 * T * T) / T, g: 26, r: 0.3, rng: 40, splash: 1, end(w, z) { const g = groundBelow(w.map, z.x, z.y + 0.4).y; w.addArea({ k: 'spill', team: p.team, own: p.id, x: z.x, y: Math.max(g, z.y - 6), r: s.qR, t: s.qT, v: s.qDmg }); w.ev('boom', { x: r2(z.x), y: r2(z.y), r: s.qR * 0.7, c: 'vial', i: p.id }); } }); },
    e(w, p) { const s = p.s, mine = w.areas.filter(a => a.own === p.id && a.k !== 'mast'), hit = new Set(); w.areas = w.areas.filter(a => !mine.includes(a)); mine.push({ x: p.x, y: p.y + 0.5, r: 1.2, self: 1 }); mine.sort((a, b) => (b.r - a.r)).forEach((a, i) => w.later(i * 0.07, () => { const r = a.self ? s.eR : Math.max(s.eR, a.r + 0.5), y = a.self ? a.y : a.y + 0.5; for (const t of [...w.foes(p.team)]) { const cx = clamp(a.x, t.x - t.r, t.x + t.r), cy = clamp(y, t.y, t.y + t.h); if (Math.hypot(cx - a.x, cy - y) > r || !w.clear(a.x, y + 0.2, t.x, t.y + t.h * 0.5, p.team)) continue; const g = Math.atan2(t.y + t.h / 2 - y, t.x - a.x); w.hurt(t, s.eDmg * (hit.has(t) ? 0.45 : 1), p.id, { by: 'e', kx: Math.cos(g) * s.eKnock, ky: 8 }); hit.add(t); } w.ev('boom', { x: r2(a.x), y: r2(y), r, c: 'react', i: p.id }); })); },
  },
};
