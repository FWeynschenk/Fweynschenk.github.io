// Canvas renderer. Physics bodies are circles; the wobbly jelly outline here is for looks only.
import { W, H, R, SPAWN, TOP, EGG, ROCK, BOSS, WILD, BOMB, rad } from './sim.js';
import { ell, backdrop, weather, beast, peg, bar, portal, wind, LOOK } from './scenery.js';
const K = 26, TAU = Math.PI * 2, still = matchMedia('(prefers-reduced-motion: reduce)');
const COS = Array.from({ length: K }, (_, i) => Math.cos(i / K * TAU)), SIN = Array.from({ length: K }, (_, i) => Math.sin(i / K * TAU));
const INK = '#2a1040';
const PAL = ['#ff6aa9', '#ff9033', '#ffe04a', '#86d93f', '#27c9b5', '#3f97ff', '#8a63f5', '#e8356a', '#f1ecff', '#ffb800'];
const SPACE = ['#c9b8a8', '#e0813c', '#f3d9a0', '#7fbf6a', '#4fb8c9', '#4a7be0', '#9b7fd6', '#d1495b', '#e9e4da', '#ffc531'];

const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join()})`; };
const fills = new Map();
function fill(c, col) {
  let g = fills.get(col);
  if (!g) {
    g = c.createRadialGradient(-0.35, -0.45, 0.1, 0, 0, 1.12);
    g.addColorStop(0, mix(col, '#ffffff', 0.42)); g.addColorStop(0.45, col); g.addColorStop(0.86, mix(col, INK, 0.2)); g.addColorStop(1, mix(col, INK, 0.38));
    fills.set(col, g);
  }
  return g;
}

function trim(c, t, col) {      // ears, horns and sprouts, drawn behind the body in unit space
  const dark = mix(col, INK, 0.3);
  c.fillStyle = dark; c.strokeStyle = dark; c.lineCap = 'round';
  const both = f => { for (const s of [-1, 1]) { c.save(); c.scale(s, 1); f(); c.restore(); } };
  if (t === 0) { c.lineWidth = 0.14; c.beginPath(); c.moveTo(0, -0.8); c.quadraticCurveTo(0.05, -1.2, 0.02, -1.35); c.stroke(); c.fillStyle = '#5fbf3a'; both(() => ell(c, 0.27, -1.42, 0.27, 0.13, -0.4)); }
  if (t === 1) both(() => { c.lineWidth = 0.1; c.beginPath(); c.moveTo(0.3, -0.8); c.lineTo(0.45, -1.25); c.stroke(); ell(c, 0.46, -1.3, 0.14); });
  if (t === 2) both(() => { ell(c, 0.62, -0.82, 0.32); c.fillStyle = '#ff9aa8'; ell(c, 0.62, -0.82, 0.16); c.fillStyle = dark; });
  if (t === 3) both(() => { c.beginPath(); c.moveTo(0.35, -0.8); c.quadraticCurveTo(0.6, -1.45, 1.15, -1.1); c.quadraticCurveTo(1.1, -0.6, 0.75, -0.5); c.fill(); });
  if (t === 4) { c.beginPath(); c.moveTo(-0.5, -0.75); c.quadraticCurveTo(-0.1, -1.5, 0.45, -1.3); c.quadraticCurveTo(0.2, -1.05, 0.5, -0.75); c.fill(); }
  if (t === 5) for (const [x, y] of [[-0.45, -0.98], [0, -1.12], [0.45, -0.98]]) ell(c, x, y, 0.2);
  if (t === 6) both(() => { c.fillStyle = '#ffe9c7'; c.beginPath(); c.moveTo(0.35, -0.85); c.quadraticCurveTo(0.6, -1.1, 0.5, -1.38); c.quadraticCurveTo(1.02, -1.1, 0.75, -0.6); c.fill(); });
  if (t === 7) for (const x of [-0.55, -0.2, 0.2, 0.55]) { const y = -Math.sqrt(1 - x * x); c.beginPath(); c.moveTo(x - 0.17, y + 0.1); c.lineTo(x * 1.3, y - 0.28); c.lineTo(x + 0.17, y + 0.1); c.fill(); }
  if (t === 8) both(() => { c.fillStyle = '#ff5c74'; c.beginPath(); c.moveTo(0.3, -0.9); c.quadraticCurveTo(0.95, -1, 0.92, -1.42); c.quadraticCurveTo(1.3, -0.85, 0.78, -0.55); c.fill(); });
}
function crown(c, y = -0.86, s = 1) {
  c.save(); c.translate(0, y); c.scale(s, s);
  c.fillStyle = '#ffcf2e'; c.strokeStyle = '#b86a00'; c.lineWidth = 0.05; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-0.45, 0.1); c.lineTo(-0.52, -0.42); c.lineTo(-0.23, -0.16); c.lineTo(0, -0.55); c.lineTo(0.23, -0.16); c.lineTo(0.52, -0.42); c.lineTo(0.45, 0.1); c.quadraticCurveTo(0, 0.2, -0.45, 0.1); c.fill(); c.stroke();
  c.fillStyle = '#ff2d6f'; ell(c, 0, -0.03, 0.08); c.restore();
}

function face(c, t, o) {
  const { lx = 0, ly = 0, blink = 0, mood = '', skin } = o, big = t > 4;
  const ex = skin === 'cyclops' ? 0 : big ? 0.3 : 0.34, es = skin === 'cyclops' ? 0.36 : big ? 0.21 : 0.27, ey = -0.14;
  for (const s of ex ? [-1, 1] : [0]) {
    c.fillStyle = '#fff'; ell(c, s * ex, ey, es, es * 1.1 * (1 - blink * 0.9));
    if (blink < 0.6) { c.fillStyle = INK; ell(c, s * ex + lx * es * 0.36, ey + ly * es * 0.36, es * (mood === 'scared' ? 0.36 : 0.58)); c.fillStyle = '#fff'; ell(c, s * ex + lx * es * 0.36 - es * 0.2, ey + ly * es * 0.36 - es * 0.22, es * 0.18); }
  }
  c.strokeStyle = c.fillStyle = INK; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 0.075;
  if (t === 6 || t === 8) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.12, -0.36); c.lineTo(s * 0.56, -0.52); c.stroke(); }
  if (mood === 'open') { ell(c, 0, 0.36, 0.26, 0.24); c.fillStyle = '#ff5c86'; ell(c, 0, 0.47, 0.16, 0.1); return; }
  if (mood === 'scared') { c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(-0.24 + i * 0.08, 0.36 + (i % 2 ? 0.06 : -0.02)); c.stroke(); return; }
  c.beginPath();
  if (t === 1) { ell(c, 0, 0.32, 0.1, 0.12); }
  else if (t === 3 || t === 7) { c.moveTo(-0.3, 0.24); c.quadraticCurveTo(0, 0.7, 0.3, 0.24); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.fillRect(-0.12, 0.26, 0.11, 0.1); if (t === 7) c.fillRect(0.02, 0.26, 0.11, 0.1); }
  else if (t === 6 || t === 8) { c.moveTo(-0.3, 0.38); c.quadraticCurveTo(0, 0.26, 0.3, 0.38); c.stroke(); c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.13, 0.34); c.lineTo(s * 0.18, 0.18); c.lineTo(s * 0.25, 0.36); c.fill(); } }
  else { c.moveTo(-0.2, 0.26); c.quadraticCurveTo(0, 0.46, 0.2, 0.26); c.stroke(); }
}

// One jelly in unit space (radius 1). path() traces the outline.
function jelly(c, t, path, o) {
  const skin = o.skin, col = (skin === 'space' ? SPACE : PAL)[t], up = o.up || 1;
  c.save(); c.rotate(o.a || 0); c.translate(0, 1 - up);
  if (skin === 'space') { if (t % 3 === 2) { c.strokeStyle = mix(col, '#ffffff', 0.5); c.lineWidth = 0.13; c.beginPath(); c.ellipse(0, 0.05, 1.4, 0.36, -0.3, 0, TAU); c.stroke(); } }
  else if (t < TOP) trim(c, t, col);
  c.restore();
  c.fillStyle = fill(c, col); path(c); c.fill();
  if (skin === 'candy' || skin === 'space') {
    c.save(); path(c); c.clip(); c.rotate((o.a || 0) + (skin === 'candy' ? 0.6 : 0.15));
    c.fillStyle = skin === 'candy' ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.2)';
    if (skin === 'candy') for (let x = -1.3; x < 1.4; x += 0.62) c.fillRect(x, -1.5, 0.26, 3);
    else { c.fillRect(-1.5, -0.62, 3, 0.2); c.fillRect(-1.5, 0.5, 3, 0.3); c.fillStyle = 'rgba(42,16,64,.16)'; ell(c, 0.55, 0.6, 0.2, 0.13); ell(c, -0.6, 0.3, 0.14, 0.1); }
    c.restore();
  }
  c.fillStyle = 'rgba(255,255,255,.62)'; ell(c, -0.44, -0.6, 0.24, 0.11, -0.65); ell(c, -0.7, -0.3, 0.07, 0.06);
  c.save(); c.rotate(o.a || 0); face(c, t, o);
  if (t === TOP || skin === 'royal') crown(c, -0.8 * up, t === TOP ? 1.15 : 0.8);
  c.restore();
}
// Everything that is not a jelly, also in unit space
const poly = (c, n, f) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI / 2, r = f(i); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); };
function thing(c, t, o = {}) {
  c.save(); c.lineJoin = c.lineCap = 'round';
  if (t === EGG) {
    c.rotate((o.a || 0) * 0.6); c.scale(0.92, 1.08); c.fillStyle = fill(c, '#ffc21f'); round(c); c.fill();
    c.fillStyle = '#fff3b8'; for (const [x, y, r] of [[-0.3, 0.35, 0.17], [0.42, 0.05, 0.2], [0.1, 0.62, 0.12], [-0.55, -0.1, 0.11], [0.2, -0.5, 0.14]]) ell(c, x, y, r);
    c.fillStyle = 'rgba(255,255,255,.75)'; ell(c, -0.4, -0.55, 0.22, 0.12, -0.7);
  } else if (t === ROCK) {
    c.rotate(o.a || 0); c.fillStyle = '#6d6880'; poly(c, 8, i => [1.05, 0.95, 1.06, 0.96][i % 4]); c.fill(); c.fillStyle = '#9a95ad'; c.beginPath(); c.moveTo(-0.85, -0.35); c.lineTo(-0.1, -0.95); c.lineTo(0.7, -0.6); c.lineTo(0.1, -0.25); c.closePath(); c.fill();
    c.strokeStyle = '#46415a'; c.lineWidth = 0.1; c.beginPath(); c.moveTo(0.1, -0.25); c.lineTo(0.25, 0.2); c.lineTo(-0.1, 0.45); c.lineTo(0.05, 0.85); c.moveTo(0.25, 0.2); c.lineTo(0.7, 0.35); c.stroke();
  } else if (t === BOSS) {
    const sore = o.sore; c.rotate((o.a || 0) * 0.5 + (sore ? Math.sin(o.t * 60) * 0.1 : 0));
    c.fillStyle = sore ? '#fff' : '#c25a9a'; poly(c, 28, i => i % 2 ? 0.92 : 1.2); c.fill(); c.fillStyle = sore ? '#ffd0d8' : fill(c, '#7a2f62'); ell(c, 0, 0, 0.94);
    c.fillStyle = '#fff36b'; ell(c, -0.36, -0.12, 0.24, 0.27); ell(c, 0.36, -0.12, 0.24, 0.27); c.fillStyle = INK; ell(c, -0.3, -0.08, 0.09, 0.15); ell(c, 0.3, -0.08, 0.09, 0.15);
    c.strokeStyle = INK; c.lineWidth = 0.12; c.beginPath(); c.moveTo(-0.68, -0.52); c.lineTo(-0.14, -0.3); c.moveTo(0.68, -0.52); c.lineTo(0.14, -0.3); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.moveTo(-0.5, 0.32); c.quadraticCurveTo(0, 0.22, 0.5, 0.32); c.quadraticCurveTo(0, 0.95, -0.5, 0.32); c.fill(); c.fillStyle = '#fff'; for (const x of [-0.3, -0.08, 0.14]) { c.beginPath(); c.moveTo(x, 0.29); c.lineTo(x + 0.16, 0.29); c.lineTo(x + 0.08, 0.5); c.fill(); }
  } else if (t === WILD) {
    c.rotate(o.a || 0); const s = i => i % 2 ? 0.66 : 1.18; c.fillStyle = '#ff2d6f'; poly(c, 10, s); c.fill(); c.lineWidth = 0.2; c.strokeStyle = '#ff2d6f'; c.stroke();
    c.save(); poly(c, 10, i => s(i) * 0.86); c.clip(); ['#ffe04a', '#86d93f', '#3f97ff', '#c07bff'].forEach((q, i) => { c.fillStyle = q; c.fillRect(-1.2, -1.2 + i * 0.58, 2.4, 0.6); }); c.restore(); face(c, 5, { ly: 0.3 });
  } else if (t === BOMB) {
    c.rotate(o.a || 0); c.strokeStyle = '#d9a35a'; c.lineWidth = 0.13; c.beginPath(); c.moveTo(0.35, -0.8); c.quadraticCurveTo(0.5, -1.3, 0.95, -1.2); c.stroke(); c.fillStyle = '#ffd24a'; ell(c, 0.98, -1.2, 0.2 + 0.08 * Math.sin((o.t || 0) * 30)); c.fillStyle = '#ff5a2b'; ell(c, 0.98, -1.2, 0.1);
    c.fillStyle = fill(c, '#4a3a6b'); round(c); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; ell(c, -0.45, -0.5, 0.22, 0.12, -0.7); face(c, 6, { ly: 0.3 });
  }
  c.restore();
}
const round = c => { c.beginPath(); c.arc(0, 0, 1, 0, TAU); };

export function icon(el, t, skin) {
  const s = el.clientWidth * 2 || 88, c = el.getContext('2d');
  el.width = el.height = s;
  c.translate(s / 2, s * 0.58); c.scale(s * 0.33, s * 0.33);
  t < 0 ? thing(c, t) : jelly(c, t, round, { skin });
}

export class View {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.parts = []; this.texts = []; this.t = 0; this.kick = 0; this.soft = new WeakMap(); this.s = 1; this.ox = this.oy = 0; this.land = 0; }

  size(slot) {
    const d = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
    if (this.w !== w || this.h !== h || this.d !== d) { this.w = w; this.h = h; this.d = d; this.cv.width = w * d; this.cv.height = h * d; this.bg = null; }
    const s = this.s = Math.min(slot.width / (W + 72), slot.height / (H + 46));
    this.ox = slot.left + (slot.width - W * s) / 2; this.oy = slot.top + (slot.height - (H + 46) * s) / 2 - 4 * s;
  }
  world(x, y) { return [(x - this.ox) / this.s, (y - this.oy) / this.s]; }

  setWorld(n) { if (n !== this.land) { this.land = n; this.bg = null; } }
  backdrop() {
    const b = this.bg = document.createElement('canvas'), c = b.getContext('2d');
    b.width = this.cv.width; b.height = this.cv.height; c.scale(this.d, this.d);
    backdrop(c, this.w, this.h, this.land);
  }

  outline(b, run, dt) {
    let o = this.soft.get(b);
    if (!o) this.soft.set(b, o = { r: new Float32Array(K).fill(1), v: new Float32Array(K), blink: Math.random() * 5 });
    if (b.ice) return o;
    const pl = [], r = b.r;
    for (const c of run.sim.bodies) { if (c === b) continue; const dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy); if (d < (r + c.r) * 1.07 && d > 1) pl.push(dx / d, dy / d, d * r / (r + c.r) / r); }
    for (const p of run.sim.pegs) { const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy); if (d < (r + p.r) * 1.05) pl.push(dx / d, dy / d, (d - p.r) / r); }
    if (b.x < r * 1.05) pl.push(-1, 0, b.x / r); if (b.x > W - r * 1.05) pl.push(1, 0, (W - b.x) / r); if (b.y > H - r * 1.05) pl.push(0, 1, (H - b.y) / r);
    const sp = Math.hypot(b.vx, b.vy), st = Math.min(0.2, sp / 4500), ux = sp > 1 ? b.vx / sp : 0, uy = sp > 1 ? b.vy / sp : 0, n = 2, h = Math.min(dt, 1 / 30) / n;
    const puff = 1.07 + Math.min(0.06, pl.length / 3 * 0.014);
    for (let q = 0; q < n; q++) for (let i = 0; i < K; i++) {
      const al = COS[i] * ux + SIN[i] * uy; let lim = puff * (1 + st * (al * al * 1.6 - 0.6));
      for (let j = 0; j < pl.length; j += 3) { const cs = COS[i] * pl[j] + SIN[i] * pl[j + 1]; if (cs > 0.2) lim = Math.min(lim, pl[j + 2] * 0.985 / cs); }
      const nb = (o.r[(i + 1) % K] + o.r[(i + K - 1) % K]) / 2;
      o.v[i] += ((lim - o.r[i]) * 900 + (nb - o.r[i]) * 500) * h; o.v[i] *= 1 - 11 * h; o.r[i] += o.v[i] * h;
      if (o.r[i] > lim * 1.05) { o.r[i] = lim * 1.05; if (o.v[i] > 0) o.v[i] *= -0.3; } else if (o.r[i] < 0.6) o.r[i] = 0.6;
    }
    return o;
  }

  blob(c, b, run, dt, o2) {
    if (b.t < 0) {
      c.save(); c.translate(b.x, b.y); c.scale(b.r, b.r); thing(c, b.t, { a: b.a, t: this.t, sore: b.sore > run.sim.t - 0.25 });
      if (o2.pick === 'pop' && run.canPop(b)) this.ring(c);
      c.restore();
      if (b.t === BOSS) { const n = run.goals[0].n; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(b.x - 39, b.y - b.r - 29, 78, 16, 8); c.fill(); c.fillStyle = INK; c.beginPath(); c.roundRect(b.x - 36, b.y - b.r - 26, 72, 10, 5); c.fill(); c.fillStyle = '#ff2d6f'; c.beginPath(); c.roundRect(b.x - 35, b.y - b.r - 25, Math.max(8, 70 * b.hp / n), 8, 4); c.fill(); }
      return;
    }
    const o = this.outline(b, run, dt), rr = o.r;
    const path = c => { c.beginPath(); for (let i = 0; i <= K; i++) { const a = i % K, n = (i + 1) % K, x = COS[a] * rr[a], y = SIN[a] * rr[a], mx = (x + COS[n] * rr[n]) / 2, my = (y + SIN[n] * rr[n]) / 2; i ? c.quadraticCurveTo(x, y, mx, my) : c.moveTo(mx, my); } c.closePath(); };
    let lx = 0, ly = 0.2, best = 1e9;
    for (const m of run.sim.bodies) if (m !== b && m.t === b.t) { const d = Math.hypot(m.x - b.x, m.y - b.y); if (d < best) { best = d; lx = (m.x - b.x) / d; ly = (m.y - b.y) / d; } }
    c.save(); c.translate(b.x, b.y); c.scale(b.r, b.r);
    jelly(c, b.t, path, { skin: o2.skin, a: b.a, up: rr[Math.round(K * 0.75)], lx, ly, blink: ((this.t + o.blink) % 3.7) < 0.12 ? 1 : 0, mood: b.over > 0.3 ? 'scared' : (b.id > 1 && b.age < 0.3) || best < b.r * 2.6 ? 'open' : '' });
    if (b.ice) { c.fillStyle = LOOK[this.land].shell; c.strokeStyle = '#fff'; c.lineWidth = 0.09; c.beginPath(); c.roundRect(-1.05, -1.05, 2.1, 2.1, 0.3); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-0.7, -0.2); c.lineTo(-0.2, -0.75); c.moveTo(-0.7, 0.2); c.lineTo(0.1, -0.7); c.stroke(); }
    if (o2.pick && (o2.pick === 'pop' ? run.canPop(b) : run.canGrow(b))) this.ring(c);
    c.restore();
  }
  ring(c) { c.strokeStyle = '#fff'; c.lineWidth = 0.1; c.setLineDash([0.3, 0.2]); c.lineDashOffset = -this.t; c.beginPath(); c.arc(0, 0, 1.05, 0, TAU); c.stroke(); c.setLineDash([]); }

  burst(x, y, t, n = 14) { if (still.matches) n = 4; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 90 + Math.random() * 240; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, r: 2 + Math.random() * 5, l: 0.6, c: PAL[t] || t }); } }
  text(x, y, s, size = 24) { if (s.startsWith('Combo')) this.texts = this.texts.filter(p => !p.s.startsWith('Combo')); this.texts.push({ x: Math.max(50, Math.min(W - 50, x)), y, s, size, l: 1 }); }

  draw(run, dt, o) {
    const c = this.c; this.t += dt; this.kick *= 0.88;
    if (!this.bg) this.backdrop();
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (run.sim.phys.sway && !still.matches) { c.translate(this.cv.width / 2, this.cv.height / 2); c.rotate(-run.sim.tilt * 0.07); c.scale(1.16, 1.16); c.translate(-this.cv.width / 2, -this.cv.height / 2); }
    c.drawImage(this.bg, 0, 0);
    if (!still.matches) { c.setTransform(this.d, 0, 0, this.d, 0, 0); weather(c, this.w, this.h, this.t, this.land); }
    const k = this.s * this.d, j = still.matches ? 0 : this.kick + (run.sim.shake > 0 ? 7 : 0);
    c.setTransform(k, 0, 0, k, this.ox * this.d + Math.sin(this.t * 61) * j * this.d, this.oy * this.d + Math.cos(this.t * 47) * j * this.d);
    const x = run.clampX(o.aim ?? W / 2);
    beast(c, this.land, { look: o.held ? [x, SPAWN] : o.look || [W / 2, H * 0.6], danger: Math.min(1, (run.danger || 0) / 1.4), t: this.t });
    run.sim.portals.forEach(([a, b, x, y]) => { portal(c, a, b, this.t, 0); portal(c, x, y, this.t, 1); });
    if (run.sim.phys.wind) wind(c, this.t, run.sim.gust);
    for (const p of run.sim.bars) bar(c, p);
    for (const p of run.sim.pegs) {
      const w = p.bounce ? 1 + Math.max(0, 0.35 - (run.sim.t - p.hit)) * 0.7 : 1;
      peg(c, p, w, this.land);
    }
    if (o.held && run.left > 0 && run.status === 'play') {
      const t = run.now, r = rad(t), l = run.sim.land(x, r), on = l.on && !l.on.ice && (t === WILD ? l.on.t >= 0 : l.on.t === t);
      c.strokeStyle = on ? '#ffd42e' : 'rgba(255,255,255,.35)'; c.lineWidth = on ? 4 : 3; c.lineCap = 'round'; c.setLineDash([1, 10]); c.lineDashOffset = -this.t * 30;
      c.beginPath(); c.moveTo(x, SPAWN + r + 6); c.lineTo(x, l.y); c.stroke();
      c.beginPath(); c.arc(x, l.y, r, 0, TAU); c.stroke(); c.setLineDash([]);
    }
    for (const b of [...run.sim.bodies].sort((a, b) => a.r - b.r)) this.blob(c, b, run, dt, o);
    if (o.held && run.left > 0 && run.status === 'play') {
      const g = Math.min(1, 1 - run.cool / 0.45), q = rad(run.now) * Math.max(0.2, g), sw = still.matches ? 0 : Math.sin(this.t * 5) * 0.04;
      c.save(); c.translate(x, SPAWN); c.scale(q * (1 + sw), q * (1 - sw)); run.now < 0 ? thing(c, run.now, { t: this.t }) : jelly(c, run.now, round, { skin: o.skin, ly: 0.8 }); c.restore();
    }
    this.parts = this.parts.filter(p => (p.l -= dt) > 0);
    for (const p of this.parts) { p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.fillStyle = p.c; ell(c, p.x, p.y, p.r * Math.min(1, p.l * 3)); }
    this.texts = this.texts.filter(p => (p.l -= dt) > 0);
    c.textAlign = 'center'; c.lineJoin = 'round';
    for (const p of this.texts) { const a = 1 - p.l; c.globalAlpha = Math.min(1, p.l * 3); c.font = `${p.size * Math.min(1, 0.5 + a * 5)}px "Lilita One", sans-serif`; c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(p.s, p.x, p.y - a * 46); c.fillStyle = '#fff'; c.fillText(p.s, p.x, p.y - a * 46); c.globalAlpha = 1; }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
}
