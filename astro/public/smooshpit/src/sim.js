import { PHYS } from './worlds.js';
// Circle physics (position-based, substepped). No DOM: the tuning bot runs this same file.
export const W = 360, H = 520, LINE = 104, SPAWN = 50, CORNER = 70;
export const R = [15, 20, 26, 33, 41, 50, 60, 71, 83, 96];
export const TOP = R.length - 1;
// Things that are not jellies have negative types.
export const EGG = -1, ROCK = -2, BOSS = -3, WILD = -4, BOMB = -5;
const SPECIAL = { [EGG]: [21, 6], [ROCK]: [19, 1.6], [BOSS]: [46, 4], [WILD]: [24, 1], [BOMB]: [22, 1] };   // radius, density
export const rad = t => t < 0 ? SPECIAL[t][0] : R[t];
const SUB = 6, VMAX = 1100;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Sim {
  constructor(phys = {}) {
    this.phys = { ...PHYS, ...phys };
    this.bodies = [];
    this.pegs = [];      // {x, y, r, bounce, sway, x0}
    this.bars = [];      // {x, y, len, speed, a}
    this.portals = [];   // [x1, y1, x2, y2]
    this.events = [];
    this.gust = this.tilt = 0;
    this.t = 0;
    this.shake = 0;
    this.id = 1;
  }

  add(t, x, y, o = {}) {
    const b = { id: this.id++, t, x, y, vx: 0, vy: 0, a: 0, w: 0, r: rad(t), R: rad(t), d: t < 0 ? SPECIAL[t][1] : 1, age: 0, ice: false, dead: false, over: 0, ...o };
    this.bodies.push(b);
    return b;
  }

  peg(x, y, r, o = {}) { this.pegs.push({ x, y, r, x0: x, bounce: 0, sway: 0, hit: 0, ...o }); }

  step(dt) {
    const h = dt / SUB;
    if (this.shake > 0) this.shake -= dt;
    for (const b of this.bodies) {
      b.age += dt;
      if (b.r < b.R) b.r = Math.min(b.R, b.r + b.R * dt * 4);
      if (b.t === BOSS && (b.hop -= dt) < 0) { b.hop = 3.2; b.vx += Math.sin(this.t * 7) * 260; b.vy -= 430; }
    }
    // Gusts: calm, then a push to one side, then the other.
    const c = this.t % 6; this.gust = c > 3.6 ? Math.sin((c - 3.6) / 2.4 * Math.PI) * (Math.floor(this.t / 6) % 2 ? -1 : 1) : 0;
    this.tilt = Math.sin(this.t * 0.75);
    for (let s = 0; s < SUB; s++) this.sub(h);
    for (const b of this.bodies) if (b.lit && !b.dead) this.boom(b);
    for (const [x1, y1, x2, y2] of this.portals) for (const b of this.bodies) {
      if (b.dead || b.ice || b.r > 34 || b.t === EGG || this.t - (b.tp ?? -9) < 0.8) continue;
      const first = Math.hypot(b.x - x1, b.y - y1) < 20;
      if (!first && Math.hypot(b.x - x2, b.y - y2) >= 20) continue;
      const [x, y] = first ? [x2, y2] : [x1, y1];
      if (this.bodies.some(o => o !== b && Math.hypot(o.x - x, o.y - y) < (o.r + b.r) * 0.85)) continue;   // exit is blocked
      this.events.push({ e: 'port', x: b.x, y: b.y }, { e: 'port', x, y });
      b.x = x; b.y = y; b.tp = this.t;
    }
    this.bodies = this.bodies.filter(b => !b.dead);
  }

  sub(h) {
    this.t += h; this.h = h;
    const B = this.bodies, hits = [], { g: G, drag, grip, wind = 0, sway = 0 } = this.phys, slow = 1 - drag * h, blow = this.gust * wind;
    let gx = this.tilt * sway, gy = G;
    if (this.shake > 0) { gx = Math.sin(this.t * 15) * 3200; gy = G * (0.1 + 0.9 * Math.cos(this.t * 23)); }
    for (const p of this.bars) p.a = this.t * p.speed;
    for (const p of this.pegs) if (p.sway) p.x = p.x0 + Math.sin(this.t * 1.1) * p.sway;
    for (const b of B) {
      b.px = b.x; b.py = b.y;
      if (b.ice || b.dead) continue;
      b.vx = (b.vx + (gx + blow * 30 / b.r) * h) * slow; b.vy = (b.vy + gy * h) * slow;
      b.x += b.vx * h; b.y += b.vy * h;
    }
    for (let i = 0; i < B.length; i++) {
      const a = B[i];
      if (a.dead) continue;
      for (let j = i + 1; j < B.length; j++) {
        const b = B[j];
        if (b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
        if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        if (!a.ice && !b.ice && a.age > 0.06 && b.age > 0.06) {
          if (a.t === b.t && a.t >= 0 && a.t < TOP) { this.merge(a, b); break; }
          if (a.t === WILD && b.t >= 0 && b.t < TOP) { this.merge(b, a); break; }
          if (b.t === WILD && a.t >= 0 && a.t < TOP) { this.merge(a, b); break; }
        }
        if (a.ice && b.ice) continue;
        const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
        // Jelly gives a little, so contacts settle slightly overlapped.
        const pen = (rr * 0.985 - d) * 0.8;
        if (pen <= 0) continue;
        const wa = a.ice ? 0 : 1 / (a.r * a.r * a.d), wb = b.ice ? 0 : 1 / (b.r * b.r * b.d), k = pen / (wa + wb);
        a.x -= nx * k * wa; a.y -= ny * k * wa;
        b.x += nx * k * wb; b.y += ny * k * wb;
        hits.push(a, b, nx, ny, 0);
      }
    }
    for (const b of B) {
      if (b.dead || b.ice) continue;
      for (const p of this.pegs) {
        const dx = p.x - b.x, dy = p.y - b.y, rr = p.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
        b.x -= nx * (rr - d); b.y -= ny * (rr - d);
        hits.push(b, null, nx, ny, p.bounce);
        if (p.bounce && this.t - p.hit > 0.15) { p.hit = this.t; this.events.push({ e: 'boing', x: p.x, y: p.y }); }
      }
      for (const p of this.bars) {
        const ux = Math.cos(p.a), uy = Math.sin(p.a), s = Math.max(-p.len, Math.min(p.len, (b.x - p.x) * ux + (b.y - p.y) * uy));
        const dx = p.x + ux * s - b.x, dy = p.y + uy * s - b.y, rr = b.r + 8, d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
        b.x -= nx * (rr - d) * 0.7; b.y -= ny * (rr - d) * 0.7;
        hits.push(b, null, nx, ny, 0);
      }
      if (b.x < b.r) { b.x = b.r; hits.push(b, null, -1, 0, 0); }
      else if (b.x > W - b.r) { b.x = W - b.r; hits.push(b, null, 1, 0, 0); }
      if (b.y > H - b.r) { b.y = H - b.r; hits.push(b, null, 0, 1, 0); }
      if (b.r < CORNER && b.y > H - CORNER && (b.x < CORNER || b.x > W - CORNER)) {
        const cx = b.x < CORNER ? CORNER : W - CORNER, dx = b.x - cx, dy = b.y - (H - CORNER), d = Math.hypot(dx, dy), m = CORNER - b.r;
        if (d > m) { const nx = dx / d, ny = dy / d; b.x = cx + nx * m; b.y = H - CORNER + ny * m; hits.push(b, null, nx, ny, 0); }
      }
    }
    for (const b of B) {
      if (b.ice || b.dead) { b.vx = b.vy = 0; continue; }
      b.vx = (b.x - b.px) / h; b.vy = (b.y - b.py) / h;
      const v = Math.hypot(b.vx, b.vy);
      if (v > VMAX) { b.vx *= VMAX / v; b.vy *= VMAX / v; }
      // Spin leans back upright so faces stay readable.
      b.w += -Math.sin(b.a) * 14 * h; b.w *= 1 - 1.5 * h;
      b.a += b.w * h;
    }
    for (let i = 0; i < hits.length; i += 5) {
      const a = hits[i], b = hits[i + 1], nx = hits[i + 2], ny = hits[i + 3], bounce = hits[i + 4];
      if (a.dead || (b && b.dead)) continue;
      if (a.t === BOMB && a.age > 0.06) a.lit = true;
      if (b?.t === BOMB && b.age > 0.06) b.lit = true;
      const tx = -ny, ty = nx;
      const rel = (a.vx - (b ? b.vx : 0)) * tx + (a.vy - (b ? b.vy : 0)) * ty + a.w * a.r + (b ? b.w * b.r : 0);
      const f = rel * grip;
      if (!a.ice) { a.vx -= tx * f; a.vy -= ty * f; a.w -= f / a.r; }
      if (b && !b.ice) { b.vx += tx * f; b.vy += ty * f; b.w -= f / b.r; }
      if (bounce) { a.vx -= nx * bounce; a.vy -= ny * bounce; }
    }
  }

  merge(a, b) {
    a.dead = b.dead = true;
    const t = a.t + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    const n = this.add(t, x, y, { r: R[t] * 0.72, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2 - 60, a: (a.a + b.a) / 2 });
    // Velocities are read back from positions, so a push is a shift of the previous position.
    n.px = x - n.vx * this.h; n.py = y - n.vy * this.h;
    this.events.push({ e: 'merge', t, x, y, id: n.id });
    for (const c of this.bodies) {
      if (c.dead || c === n) continue;
      const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy) || 1, reach = R[t] + c.r + 14;
      if (d > reach) continue;
      if (c.ice) this.thaw(c);
      else if (c.t === ROCK) this.crack(c);
      else if (c.t === BOSS) this.hurt(c, Math.max(1, t));
      else { const k = this.phys.blast * this.h / d; c.px -= dx * k; c.py -= dy * k; }
    }
  }

  thaw(c) { c.ice = false; this.events.push({ e: 'thaw', x: c.x, y: c.y }); }
  crack(c) { c.dead = true; this.events.push({ e: 'crack', x: c.x, y: c.y }); }
  hurt(c, n) { c.hp -= n; c.sore = this.t; this.events.push({ e: 'hit', x: c.x, y: c.y, n }); if (c.hp <= 0) { c.dead = true; this.events.push({ e: 'down', x: c.x, y: c.y }); } }

  // Bombs go off on first contact: small jellies and rocks vanish, the rest is thrown clear.
  boom(b) {
    b.dead = true; this.events.push({ e: 'boom', x: b.x, y: b.y });
    for (const c of this.bodies) {
      const dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy) || 1;
      if (c.dead || d > 62 + c.r) continue;
      if (c.ice) this.thaw(c); else if (c.t === ROCK) this.crack(c); else if (c.t === BOSS) this.hurt(c, 6);
      else if (c.t >= 0 && c.t <= 1) { c.dead = true; this.events.push({ e: 'puff', x: c.x, y: c.y, t: c.t }); }
      else { c.vx += dx / d * 420; c.vy += dy / d * 420; }
    }
  }

  // y at which a circle of radius r dropped at x would first touch something
  land(x, r) {
    let y = H - r, on = null;
    for (const b of [...this.bodies, ...this.pegs]) {
      const dx = b.x - x, rr = b.r + r;
      if (Math.abs(dx) >= rr) continue;
      const ty = b.y - Math.sqrt(rr * rr - dx * dx);
      if (ty < y) { y = ty; on = b; }
    }
    return { y, on };
  }
}
