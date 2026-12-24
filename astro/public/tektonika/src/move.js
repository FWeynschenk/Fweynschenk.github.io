// Hero movement. The host runs this for everyone, clients run it for their own hero to predict it. It must only depend on the
// hero, the buttons and the map, never on other units.
import { B } from './data.js';
import { colAt } from './maps.js';
import { clamp, sign } from './util.js';

export const DT = 1 / 60, G = 44, HW = 0.42, HH = 1.7;
const TIMERS = ['stun', 'slow', 'silence', 'inv', 'cloak', 'over', 'shieldT', 'qcd', 'ecd', 'acd', 'drop', 'kn', 'jb', 'co', 'flash', 'rl'];

// Direction of the arrow keys, or null.
export function arrows(b) { const x = (b & B.AR ? 1 : 0) - (b & B.AL ? 1 : 0), y = (b & B.AU ? 1 : 0) - (b & B.AD ? 1 : 0); if (!x && !y) return null; const l = Math.hypot(x, y); return { x: x / l, y: y / l }; }

export const canAct = p => p.alive && p.stun <= 0 && p.dt <= 0;

export function speedOf(p, b = 0) { let v = p.on ? p.s.spd : p.s.airSpd || p.s.spd; if (p.s.aChg && arrows(b)) v *= 0.5; if (p.over > 0) v *= 1 + (p.s.eSpd || 0); if (p.cloak > 0) v *= 1 + (p.s.eSpd || 0); if (p.slow > 0) v *= 1 - p.slowK; return v; }

// Returns which abilities were cast this tick: 1 = q, 2 = e. The host turns that into effects.
export function move(w, p, b, dt) {
  const m = w.map, s = p.s; for (const k of TIMERS) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt); if (p.shieldT <= 0) p.shield = 0;
  if (!p.alive) { p.pb = b; return 0; }
  const act = canAct(p), press = b & ~p.pb; let cast = 0, mx = act ? (b & B.R ? 1 : 0) - (b & B.L ? 1 : 0) : 0; const g = G * (w.grav || 1);
  // abilities
  if (act && p.silence <= 0) for (const [bit, cd, full, c] of [[B.Q, 'qcd', s.qCd, 1], [B.E, 'ecd', s.eCd, 2]]) if (b & bit && p[cd] <= 0 && p.dt <= 0) {
    const d = arrows(b) || { x: p.face, y: 0 }; p.cx = d.x; p.cy = d.y; if (d.x) p.face = sign(d.x); p[cd] = full; cast |= c; p.rec = 0; launch(p, c, d);
  }
  // recall: hold still
  if (b & B.REC && act && p.on && !mx && !(b & (B.AL | B.AR | B.AU | B.AD | B.J)) && !cast) p.rec += dt; else p.rec = 0;

  if (p.dt > 0 && p.dk !== 3) { p.dt -= dt; p.vx = p.dvx; p.vy = p.dvy; if (p.dt <= 0) { const reel = p.dk === 6; p.dt = p.dk = 0; p.vx *= reel ? 0.5 : 0.35; p.vy = reel ? Math.max(9, p.vy * 0.4) : p.vy * 0.25; if (reel) p.jl = 1; } }
  else {
    if (p.dk === 3) { p.dt -= dt; p.vx = p.dvx; if (p.dt <= 0) p.dk = 0; } else {
      const top = speedOf(p, b), want = mx * top, acc = (p.on ? 95 : 62) * (p.kn > 0 ? 0.16 : 1), fast = Math.abs(p.vx) > top && sign(p.vx) === mx; if (!(fast && !p.on)) p.vx += clamp(want - p.vx, -acc * dt, acc * dt); if (mx && !(b & (B.AL | B.AR))) p.face = mx;
    }
    // jumping
    if (press & B.J && act) p.jb = 0.11; if (p.on) { p.co = 0.09; p.jl = s.jumps - 1; p.fuel = Math.min(s.fuel, p.fuel + dt * 2.4); }
    if (act && p.jb > 0) { if (p.co > 0) { p.vy = s.jump; p.on = 0; p.co = 0; p.jb = 0; p.jc = 1; p.jn++; } else if (p.jl > 0) { p.vy = s.jump2; p.jl--; p.jb = 0; p.jc = 1; p.jn++; } }
    const held = act && b & B.J; let grav = g; if (p.vy > 0 && p.jc && !held) grav *= 2.1; if (p.vy <= 0) { p.jc = 0; if (s.heavy) grav *= s.heavy; }
    if (b & B.D && act && !p.on && p.vy < 6) grav *= 1.7;
    p.vy = Math.max(p.vy - grav * dt, -30); p.thr = 0;
    if (s.lift && act && b & B.AD && !p.on && p.rl <= 0 && p.vy < 4) p.vy = Math.min(4, p.vy + s.lift * dt); // recoil of the rivet gun
    if (held && s.fly && p.fuel > 0 && !p.on && p.co <= 0) { p.vy = Math.min(p.vy + (g + 34) * dt, Math.max(p.vy, 9)); p.fuel -= dt; p.thr = 1; }
    if (held && s.hover && p.fuel > 0 && p.vy < 0 && p.jl === 0) { p.vy = Math.min(1.2, p.vy + (g + 60) * dt); p.fuel -= dt; p.thr = 1; }
    if (held && s.glide && p.vy < -3.6) { p.vy = -3.6; p.thr = 1; }
    if (s.fly && !p.on && !p.thr) p.fuel = Math.min(s.fuel, p.fuel + dt * 0.35);
  }
  // map machinery
  for (const l of m.lifts) if (p.x > l.x0 && p.x < l.x1 && p.y > l.y0 && p.y < l.y1 && !(b & B.D)) { p.vy = Math.min(p.vy + (g + 40) * dt, Math.max(p.vy, 13)); p.on = 0; p.jl = Math.max(p.jl, 1); p.fuel = s.fuel; }
  let belt = 0; if (p.on) { for (const c of m.belts) if (p.x > c.x0 && p.x < c.x1 && Math.abs(p.y - c.y) < 0.1) belt = c.v; for (const c of m.pads) if (Math.abs(p.x - c.x) < 1.1 && Math.abs(p.y - c.y) < 0.2) { p.vy = c.v; p.on = 0; p.jl = Math.max(1, s.jumps - 1); p.jc = 0; p.pd++; } }
  if (b & B.D && act && p.on === 2 && p.dt <= 0) { p.drop = 0.18; p.on = 0; p.y -= 0.06; }
  step(w, p, (p.vx + belt) * dt, p.vy * dt, dt); p.pb = b; return cast;
}

// The part of an ability that moves its owner.
function launch(p, c, d) {
  if (p.hero === 'needle' && c === 1) dash(p, 1, d, 30, 0.2); if (p.hero === 'avia' && c === 2) dash(p, 2, d, 27, 0.28);
  if (p.hero === 'molot' && c === 1) { p.dk = 3; p.dt = 1.6; p.dvx = (d.x ? sign(d.x) : 0) * 13.5; p.vy = d.y > 0.5 ? 19 : 14.5; p.on = 0; p.jc = 0; }
}
function dash(p, k, d, v, t) { p.dk = k; p.dt = t; p.dvx = d.x * v; p.dvy = d.y * v; p.on = 0; p.inv = Math.max(p.inv, k === 1 ? t : 0); }

function step(w, p, dx, dy, dt) {
  const m = w.map; let was = p.on, c = colAt(m, p.x); p.x += dx;
  for (const s of c.s) if (p.x + HW > s.x0 && p.x - HW < s.x1 && p.y < s.y1 - 0.02 && p.y + HH > s.y0) { if (s.y1 - p.y < 0.45 && p.vy <= 0.1) { p.y = s.y1; continue; } if (p.x < (s.x0 + s.x1) / 2) { p.x = s.x0 - HW - 1e-3; if (p.vx > 0) p.vx = 0; } else { p.x = s.x1 + HW + 1e-3; if (p.vx < 0) p.vx = 0; } }
  for (const g of w.walls) if (g.team !== p.team && Math.abs(p.x - g.x) < HW + 0.45 && p.y < g.y + g.h && p.y + HH > g.y) { const d = (p.x - dx) < g.x ? -1 : 1; p.x = g.x + d * (HW + 0.46); if (p.vx * d < 0) p.vx = 0; }
  if (p.x < HW) { p.x = HW; p.vx = Math.max(0, p.vx); } if (p.x > m.w - HW) { p.x = m.w - HW; p.vx = Math.min(0, p.vx); }
  // vertical: solids both ways, platforms only from above
  c = colAt(m, p.x); const y0 = p.y, stick = was && p.vy <= 0 ? 0.5 : 0; let y = p.y + dy, on = 0;
  if (dy > 0) { for (const s of c.s) if (p.x + HW > s.x0 && p.x - HW < s.x1 && y0 + HH <= s.y0 + 0.02 && y + HH > s.y0) { y = s.y0 - HH; p.vy = Math.min(p.vy, 0); if (p.dk !== 3) p.dvy = 0; } }
  if (dy <= 0) {
    let best = -1e9; for (const s of c.s) if (p.x + HW > s.x0 && p.x - HW < s.x1 && y0 >= s.y1 - 0.05 && y - stick <= s.y1 && s.y1 > best) { best = s.y1; on = 1; }
    for (const q of c.p) if (p.x >= q.x0 - 0.05 && p.x <= q.x1 + 0.05 && (q.hard || p.drop <= 0)) { const qy = q.y0 + (clamp(p.x, q.x0, q.x1) - q.x0) * q.k, slack = 0.05 + Math.abs(dx * q.k) + (was ? 0.12 : 0); if (y0 >= qy - slack && y - stick <= qy && qy > best) { best = qy; on = q.hard ? 1 : 2; } }
    if (on) { y = best; if (!was) p.land = -p.vy; p.vy = 0; if (p.dk === 3) { p.dt = 0; p.dk = 4; } }
  }
  else for (const q of c.p) if (p.x >= q.x0 && p.x <= q.x1 && q.hard) { const qy = q.y0 + (p.x - q.x0) * q.k; if (y < qy) { y = qy; on = 1; } }
  if (y > m.top + 6) { y = m.top + 6; p.vy = Math.min(0, p.vy); } if (y < m.floor) { y = 40; p.vy = 0; }
  p.y = y; p.on = on;
}
