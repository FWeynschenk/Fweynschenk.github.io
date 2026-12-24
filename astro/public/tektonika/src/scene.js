// The map as built structure: play surfaces, the works behind them, and the skyline.
import * as THREE from 'three';
import { THEMES, col3, inkMat } from './gfx.js';
import { Build, make } from './build.js';
import { rng } from './util.js';
const PI = Math.PI;

// Lettering as cut-out planes. Words are real Russian: construction, energy, forward, works, height, light.
const WORDS = ['СТРОЙКА', 'ЭНЕРГИЯ', 'ВПЕРЁД', 'ЗАВОД', 'ВЫСОТА', 'СВЕТ', 'РИТМ', 'СТАЛЬ'];
function sign(text, color, back) { const c = document.createElement('canvas'), h = 160, x = c.getContext('2d'), font = `900 ${h * 0.98}px "Sofia Sans Extra Condensed", Impact, sans-serif`; x.font = font; const w = Math.ceil(x.measureText(text).width) + 40; c.width = w; c.height = h; const y = c.getContext('2d'); if (back) { y.fillStyle = back; y.fillRect(0, 0, w, h); } y.font = font; y.fillStyle = color; y.textBaseline = 'middle'; y.fillText(text, 20, h * 0.54); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return { t, a: w / h }; }

export class MapView {
  constructor(map, theme = map.theme) {
    this.map = map; this.g = new THREE.Group(); this.spin = []; this.far = []; const th = (this.th = THEMES[theme]), r = (this.r = rng(map.w)); this.mat = inkMat(); this.K = th.ink; this.play(map, th, r); this.works(map, th, r); this.sky(map, th, r); this.signs(map, th, r);
  }
  mesh(f, x = 0, y = 0, z = 0, far = false) { const m = new THREE.Mesh(make(f), this.mat); m.position.set(x, y, z); this.g.add(m); if (far) this.far.push(m); return m; }
  play(map, th, r) {
    const top = { c: th.paper }, W = { c: th.wall, tex: 4 }, D = { c: th.dark, tex: 0 }, side = { c: th.wall2, tex: 3 }, W2 = map.w, tm = x => (x < W2 * 0.36 ? th.red : x > W2 * 0.64 ? th.blue : th.accent);
    this.mesh(b => {
      for (const s of map.solids) {
        const w = s.x1 - s.x0, h = s.y1 - s.y0, thin = h < 3; b.box(s.x0, s.y1 - 0.22, -3.4, s.x1, s.y1, 1.9, f => (f === 'front' ? top : top)); // paper-coloured walking edge keeps every surface readable
        if (thin) { b.box(s.x0 + 0.06, s.y0 + 0.14, -3.2, s.x1 - 0.06, s.y1 - 0.22, 1.7, f => (f === 'front' ? D : side)); b.box(s.x0, s.y0, -3.3, s.x1, s.y0 + 0.14, 1.8, tm((s.x0 + s.x1) / 2)); for (let x = s.x0 + 0.9; x < s.x1 - 0.4; x += 1.6) b.cylZ(x, (s.y0 + s.y1) / 2 - 0.03, 1.72, 0.12, 0.12, 0.08, 8, th.wall); this.under(b, s.x0 + 0.6, s.x1 - 0.6, s.y0, r); }
        else {
          b.box(s.x0, s.y0, -3.2, s.x1, s.y1 - 0.22, 1.6, f => (f === 'front' ? W : side)); // block face: panels, arches, pipes, stripes
          b.box(s.x0, s.y1 - 0.75, 1.6, s.x1, s.y1 - 0.42, 1.72, D); const n = Math.max(1, Math.round(w / 7)), pw = w / n; for (let i = 0; i < n; i++) { const x0 = s.x0 + i * pw + 0.5, x1 = x0 + pw - 1, y1 = s.y1 - 1.3, y0 = Math.max(s.y0, y1 - 5.4), k = Math.floor(r() * 5), cx = (x0 + x1) / 2; if (y1 - y0 < 1.5) continue;
            if (k === 0) { b.box(x0, y0, 1.6, x1, y1, 1.66, D); b.cylZ(cx, y1 - 2.2, 1.7, 1.55, 1.55, 0.12, 26, th.wall2, th.wall); b.cylZ(cx, y1 - 2.2, 1.78, 0.4, 0.4, 0.2, 14, D, tm(cx)); this.spin.push({ m: this.mesh(q => { q.ring(0, 0, 0, 1.12, 0.16, 0.1, 26, th.dark); for (let j = 0; j < 5; j++) q.at(0, 0, 0, [0, 0, (j * PI) / 2.5], z => z.box(0.3, -0.07, -0.05, 1.1, 0.07, 0.05, th.dark)); }, cx, y1 - 2.2, 1.82), v: (r() - 0.5) * 1.6 }); }
            else if (k === 1) { for (let j = 0; j < 4; j++) b.box(x0 + j * ((x1 - x0) / 4) + 0.15, y0 + 0.6, 1.6, x0 + (j + 1) * ((x1 - x0) / 4) - 0.15, y1 - 0.4, 1.63, j % 2 ? th.dark : { c: th.accent, glow: theme0(th) }); }
            else if (k === 2) { b.prism([[x0, y0], [x1, y0], [x1, y1]], 1.6, 1.68, tm(cx)); b.prism([[x0, y0 + 1.1], [x1 - 1.2, y1], [x0, y1]], 1.6, 1.66, th.paper); }
            else if (k === 3) { for (let j = 0; j < 3; j++) b.cylX(cx, y0 + 0.8 + j * 1.2, 1.9, 0.26, 0.26, x1 - x0, 10, j === 1 ? tm(cx) : th.wall2); for (const x of [x0 + 0.4, x1 - 0.4]) b.box(x - 0.14, y0, 1.6, x + 0.14, y1, 2.24, th.dark); }
            else { b.box(x0, y1 - 1.9, 1.6, x1, y1 - 0.3, 1.66, { c: th.paper, tex: 5 }); b.box(x0, y0, 1.6, x1, y1 - 2.3, 1.64, th.wall2); b.cylZ(cx, y0 + 1.4, 1.66, 1.0, 1.0, 0.1, 24, D, tm(cx), 0, PI); } }
        }
      }
      for (const p of map.plats) { const l = Math.hypot(p.x1 - p.x0, p.y1 - p.y0), a = Math.atan2(p.y1 - p.y0, p.x1 - p.x0);
        if (p.hard) { const y0 = map.floor; b.prism([[p.x0, y0], [p.x1, y0], [p.x1, p.y1 - 0.2], [p.x0, p.y0 - 0.2]], -3.2, 1.6, W, side); b.at(p.x0, p.y0, 0, [0, 0, a], q => q.box(0, -0.22, -3.4, l, 0, 1.9, top)); b.at(p.x0, p.y0, 0, [0, 0, a], q => q.box(0, -0.9, 1.6, l, -0.5, 1.72, tm((p.x0 + p.x1) / 2))); continue; }
        const slope = Math.abs(p.k) > 0.05, c = tm((p.x0 + p.x1) / 2); b.at(p.x0, p.y0, 0, [0, 0, a], q => { q.box(0, -0.16, -1.9, l, 0, 1.6, top); q.box(0, -0.42, 1.2, l, -0.16, 1.5, slope ? c : th.dark); q.box(0, -0.42, -1.6, l, -0.16, -1.3, th.dark); if (slope && l > 5) q.truss(0.2, -1.5, l - 0.2, -1.5, 1.08, 1.32, 0.12, th.dark, 1.5); });
        if (!slope) { const cx = (p.x0 + p.x1) / 2, g = 3.2; b.beam(p.x0 + 0.4, p.y0 - 0.3, -1.4, p.x0 + 0.4 - 0.9, p.y0 + g, -3.4, 0.1, th.dark); b.beam(p.x1 - 0.4, p.y1 - 0.3, -1.4, p.x1 - 0.4 + 0.9, p.y1 + g, -3.4, 0.1, th.dark); b.prism([[cx - 1.1, p.y0 - 0.42], [cx, p.y0 - 1.2], [cx + 1.1, p.y0 - 0.42]], 0.6, 1.3, c); } }
      for (const p of map.pads) { b.box(p.x - 1.2, p.y, -1.3, p.x + 1.2, p.y + 0.14, 1.4, th.accent); for (let i = 0; i < 2; i++) b.prism([[p.x - 0.7, p.y + 0.0], [p.x + 0.7, p.y], [p.x, p.y + 0.8]], 1.9 + i * 0.1, 1.95 + i * 0.1, th.ink); }
      for (const l of map.lifts) { const cx = (l.x0 + l.x1) / 2, y = l.y0 - 1; b.cyl(0.1, 0.1, 0, 0.1, 6, th.dark); b.at(cx, y, 0, null, q => { q.cyl(2.2, 2.5, 0, 0.5, 26, th.dark, th.wall2); }); for (const x of [l.x0 - 0.3, l.x1 + 0.3]) b.truss(x - 0.2, y, x - 0.2, l.y1, -0.5, -2.4, 0.09, th.dark, 1.1); }
      for (const c of map.belts) { b.box(c.x0, c.y - 0.02, -1.6, c.x1, c.y + 0.03, 1.95, th.dark); for (let x = c.x0 + 0.4; x < c.x1; x += 1.1) b.cylZ(x, c.y - 0.55, 1.75, 0.3, 0.3, 0.14, 12, th.dark, th.accent); }
      const q = map.press; b.ring(q.x, q.y + 0.03, 0, 0.1, 0.1, 0.02, 6, th.accent); b.box(q.x - 5, q.y + 0.005, -1.8, q.x + 5, q.y + 0.045, 1.94, { c: th.accent, tex: 5 });
      // side walls close the map
      for (const s of [0, 1]) { const x0 = s ? map.w : -9, x1 = s ? map.w + 9 : 0; b.box(x0, map.floor, -3.2, x1, map.top - 6, 1.8, f => (f === 'front' ? { c: s ? th.blue : th.red, tex: 4 } : side)); }
      for (const t of [0, 1]) { const e = map.base[t], x = t ? map.w - 3.4 : 3.4; b.box(x - 2.6, e.y, -3, x + 2.6, e.y + 5.6, -2.4, t ? th.blue : th.red); b.box(x - 1.9, e.y, -2.4, x + 1.9, e.y + 4.6, -2.3, th.dark); if (t) b.ring(x, e.y + 5.6, -2.3, 1.4, 0.5, 0.3, 28, th.paper); else b.prism([[x - 1.6, e.y + 4.9], [x + 1.6, e.y + 5.9], [x - 1.6, e.y + 6.9]], -2.4, -2.1, th.paper); }
    });
    const pr = map.press; this.press = this.mesh(b => { b.cyl(1.3, 1.6, 0, 1.1, 20, th.dark, th.accent); b.cylZ(0, 0, 0, 0.001, 0.001, 0.01, 3, th.dark); b.cyl(0.42, 0.42, -4.4, 0, 12, th.wall2); }, pr.x, pr.y + 6.6, -2.2);
  }
  under(b, x0, x1, y, r) { const th = this.th, n = Math.max(1, Math.round((x1 - x0) / 4)); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; b.beam(x, y, -2.6, x + (r() - 0.5) * 2, y - 1.3, -2.6, 0.16, th.dark); } b.truss(x0, y - 1.35, x1, y - 1.35, 1.1, -2.6, 0.1, th.dark, 1.6); }
  // big machinery a few metres behind the play layer
  works(map, th, r) {
    const base = map.floor; for (let x = -6; x < map.w + 10;) { const w = 7 + r() * 12, k = Math.floor(r() * 6), z = -9 - r() * 8, h = 6 + r() * r() * (map.top - 2), cx = x + w / 2, a = th.wall2, d = th.dark, c = r() < 0.5 ? th.accent : r() < 0.5 ? th.wall : th.paper;
      this.mesh(b => {
        if (k === 0) { b.box(0, base, -3, w, h, 3, f => (f === 'front' ? { c: a, tex: 0 } : { c: d })); for (let y = 2; y < h - 2; y += 2.6) for (let i = 0; i < 4; i++) if (r() < 0.75) b.box(0.7 + (i * (w - 1)) / 4, y, 3, 0.7 + (i * (w - 1)) / 4 + (w - 1) / 6, y + 1.5, 3.08, r() < 0.3 ? { c: th.accent, glow: theme0(th) } : d); b.prism([[0, h], [w, h], [w, h + 3]], -3, 3, d); }
        else if (k === 1) { for (let i = 0; i < 3; i++) { const q = w * (0.2 + i * 0.3), t = h + 6 - i * 4; b.at(q, 0, 0, null, e => { e.cyl(1.25, 0.8, base, t, 16, a, d); for (let j = 1; j < 4; j++) e.cyl(1.0, 0.97, t - j * 2.1, t - j * 2.1 + 0.9, 16, j % 2 ? th.red : th.paper); }); } }
        else if (k === 2) { b.truss(0, base, 0, h + 5, -1.6, 0, 0.24, d, 2); b.truss(-4, h + 3, w + 3, h + 3, 1.4, 0, 0.2, d, 1.7); b.beam(w, h + 3, 0, w, h - 4, 0, 0.09, d); b.box(w - 1, h - 6, -0.8, w + 1, h - 4, 0.8, c); b.box(-4, h + 1.4, -0.9, -1.8, h + 3.6, 0.9, d); }
        else if (k === 3) { b.at(w / 2, Math.max(4, h * 0.5), 0, null, e => { e.ball(0, 0, 0, w * 0.36, a, 24); e.ring(0, 0, 0, w * 0.41, 0.35, 0.5, 40, d); }); b.beam(w * 0.2, base, 0, w * 0.35, Math.max(4, h * 0.5), 0, 0.4, d); b.beam(w * 0.8, base, 0, w * 0.65, Math.max(4, h * 0.5), 0, 0.4, d); }
        else if (k === 4) { for (let i = 0; i < 4; i++) b.box(i * 0.9, base + i * 5, -2.5 + i * 0.4, w - i * 1.3, base + 6 + i * 5, 2.5 - i * 0.4, i % 2 ? c : a); b.beam(-2, 2, 2.7, w + 2, h, 2.7, 0.5, th.red); }
        else { b.prism([[0, base], [w, base], [w, h * 0.55], [w * 0.3, h]], -1.5, 1.5, c, d); b.cylZ(w * 0.62, h * 0.32, 1.6, w * 0.22, w * 0.22, 0.3, 30, d, th.paper); b.cylZ(w * 0.62, h * 0.32, 1.8, w * 0.1, w * 0.1, 0.3, 20, d, d); }
      }, x, 0, z, true); if (k === 3 || k === 5) this.spin.push({ m: this.mesh(b => { const R = w * 0.17; for (let i = 0; i < 12; i++) b.at(0, 0, 0, [0, 0, (i * PI) / 6], q => q.box(R, -0.32, -0.25, R + 0.75, 0.32, 0.25, d)); b.ring(0, 0, 0, R, 0.7, 0.5, 28, d); for (let i = 0; i < 3; i++) b.at(0, 0, 0, [0, 0, (i * PI) / 3], q => q.box(-R, -0.2, -0.2, R, 0.2, 0.2, d)); }, cx + w * 0.5, 4 + r() * 12, z + 3.5, true), v: (r() < 0.5 ? -1 : 1) * 0.35 }); x += w + 1.5 + r() * 9; }
  }
  sky(map, th, r) {
    // skyline in two paler rows
    for (const [z, k] of [[-48, 1], [-85, 1.5]]) this.mesh(b => { for (let x = -60 * k; x < map.w + 60 * k;) { const w = 5 + r() * 9, h = (8 + r() * 26) * k; if (r() < 0.75) b.box(x, map.floor - 30, -3, x + w, h, 3, r() < 0.2 ? th.wall : r() < 0.5 ? th.wall2 : th.dark); else b.prism([[x, map.floor - 30], [x + w, map.floor - 30], [x + w * r(), h * 1.25]], -2, 2, r() < 0.3 ? th.red : th.wall2); if (r() < 0.3) b.beam(x + w / 2, h, 0, x + w / 2, h + 7, 0, 0.3, th.dark); x += w + r() * 5; } }, 0, 0, z, true);
    // leaning spiral tower with three turning halls inside
    const X = map.w * 0.5 + 4, Z = -62, tw = this.mesh(b => { let p = null, q = null; for (let i = 0; i <= 150; i++) { const t = i / 150, a = t * PI * 2 * 3.1, R = 17 * (1 - t) + 1.6, y = -22 + t * 78, x = Math.cos(a) * R + t * 15, z = Math.sin(a) * R; if (p) { b.beam(...p, x, y, z, 0.8, th.dark); if (i % 4 === 0) { b.beam(...q, x, y, z, 0.34, th.dark); q = [x * 0.98, y - 5, z]; } } p = [x, y, z]; q ??= p; } b.beam(-20, -22, 0, 19, 64, 0, 1.3, th.red); b.beam(20, -22, 0, 12, 40, 0, 0.7, th.dark); b.beam(-6, -22, 12, 14, 44, 1, 0.6, th.dark); }, X, 0, Z, true); this.tower = tw;
    for (const [y, x, f, v] of [[2, X + 4, b => b.box(-6, -5, -6, 6, 5, 6, f => (f === 'front' || f === 'left' ? th.wall : th.accent)), 0.12], [19, X + 8, b => b.cyl(6.4, 0.2, -5, 6, 4, th.paper, th.wall2), -0.25], [33, X + 11, b => b.cyl(2.7, 2.7, -4, 4, 20, th.accent, th.paper), 0.5]]) this.spin.push({ m: this.mesh(f, x, y, Z, true), v, y: true });
    // airship
    this.ship = this.mesh(b => { b.at(0, 0, 0, [0, 0, -PI / 2], q => { q.cyl(3, 3, -7, 7, 20, th.paper, th.paper); q.cyl(3, 0.4, 7, 14, 20, th.paper); q.cyl(0.4, 3, -14, -7, 20, th.red); }); b.box(-3, -4.4, -0.8, 3, -3, 0.8, th.dark); b.prism([[-14, 0.3], [-10, 0.5], [-13, 4.4], [-15.5, 4.4]], -0.2, 0.2, th.dark); b.prism([[-14, -0.3], [-15.5, -4.4], [-13, -4.4], [-10, -0.5]], -0.2, 0.2, th.dark); b.box(-6, 2.96, -1.2, 6, 3.1, 1.2, th.red); }, 0, map.top + 2, -40, true); this.lamps = [0.16, 0.38, 0.66, 0.86].map((f, i) => ({ x: map.w * f, y: -6, z: -30, p: i * 1.7, s: i % 2 ? 1 : -1 }));
  }
  signs(map, th, r) {
    const add = (text, x, y, z, h, c, back, rot = 0) => { const s = sign(text, c, back), m = new THREE.Mesh(new THREE.PlaneGeometry(h * s.a, h), inkMat({ map: s.t, side: THREE.DoubleSide })); for (const [k, n] of [['color', 3], ['aMat', 4]]) m.geometry.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(4 * n), n)); m.position.set(x, y, z); m.rotation.z = rot; this.g.add(m); this.far.push(m); };
    const o = WORDS.map(w => [r(), w]).sort((a, b) => a[0] - b[0]).map(a => a[1]); for (let i = 0; i < 6; i++) { const x = map.w * (0.1 + i * 0.16); add(o[i], x, 5 + ((i * 7.3) % 18), -8.4 - (i % 3) * 1.5, 3.2 + (i % 3) * 1.4, i % 2 ? th.paper : th.ink, i % 2 ? (i % 4 === 1 ? th.red : th.dark) : i % 4 ? th.paper : th.accent, [-0.24, 0, 0.36, 0, -0.42, 0.18][i]); }
  }
  frame(t, dt, w) { for (const s of this.spin) { if (s.y) s.m.rotation.y += s.v * dt; else s.m.rotation.z += s.v * dt; } const q = w?.press; if (this.ship) { this.ship.position.x = ((t * 1.6 + 30) % (this.map.w + 120)) - 60; this.ship.position.y = this.map.top + 1 + Math.sin(t * 0.3); } if (q) { const down = q.on ? 2.2 - Math.abs(q.v) * 1.4 + Math.sin(t * 5) * 0.08 : 6.6; this.press.position.y += (q.y + down - this.press.position.y) * (1 - Math.exp(-dt * 4)); } }
  dispose() { this.g.traverse(o => { o.geometry?.dispose(); if (o.material?.u?.map?.value) o.material.u.map.value.dispose(); }); }
}
const theme0 = th => (th.sky === '#171a22' ? 0.55 : 0);
