// The menu picture: the chosen hero on a construction of flat shapes.
import * as THREE from 'three';
import { THEMES, col3, inkMat } from './gfx.js';
import { make } from './build.js';
import { Debris, Fx } from './fx.js';
import { Figure } from './models.js';
import { HEROES } from './data.js';
import { damp } from './util.js';
export class Studio {
  constructor(gfx) {
    this.gfx = gfx; this.scene = new THREE.Scene(); this.fx = new Fx(); this.t = 0; const th = THEMES.day, mat = inkMat(), M = (f, x, y, z) => { const m = new THREE.Mesh(make(f), mat); m.position.set(x, y, z); this.scene.add(m); return m; }; this.fx.debris = new Debris(this.scene, { col: [{ s: [{ x0: 2, x1: 14, y1: 0 }], p: [] }] });
    this.disc = M(b => { b.cylZ(0, 0, 0, 7.2, 7.2, 0.8, 72, th.ink, th.ink); b.ring(0, 0, 0.5, 5.4, 0.12, 0.2, 60, th.paper); b.ring(0, 0, 0.5, 5.9, 0.04, 0.2, 60, th.paper); }, 9.5, 5.2, -9); this.wedge = M(b => { b.prism([[-19, 5.5], [-17, -6.5], [6.4, 0]], -0.5, 0.5, th.red); }, 6.2, 3.2, -6.5);
    this.bars = M(b => { b.beam(-16, -9, 0, 14, 10, 0, 0.5, th.ink); b.beam(-15, -10.4, 0, 15, 8.6, 0, 0.16, th.red); b.box(-3.4, -6.3, -0.2, -1.2, 5.4, 0.2, th.accent); b.box(2.6, 7.6, -0.2, 9.4, 8.6, 0.2, th.wall2); }, 7, 4, -4.4); M(b => { b.box(3.4, -9, -2.4, 12.6, 0, 2.4, f => (f === 'top' ? th.paper : f === 'front' ? { c: th.wall, tex: 4 } : { c: th.wall2, tex: 3 })); b.box(3.4, -0.9, 2.4, 12.6, -0.5, 2.6, th.ink); b.prism([[3.4, -9], [12.6, -9], [12.6, -1.6]], 2.41, 2.56, th.red); b.truss(-22, -4.2, 3.4, -4.2, 1.6, -0.6, 0.18, th.ink, 1.8); b.cylZ(6.2, -3.4, 2.5, 1.5, 1.5, 0.2, 30, th.ink, th.accent); }, 0, 0, 0);
    this.gear = M(b => { for (let i = 0; i < 14; i++) b.at(0, 0, 0, [0, 0, (i * Math.PI) / 7], q => q.box(2.7, -0.35, -0.3, 3.5, 0.35, 0.3, th.dark)); b.ring(0, 0, 0, 2.6, 0.7, 0.6, 40, th.dark); for (let i = 0; i < 3; i++) b.at(0, 0, 0, [0, 0, (i * Math.PI) / 3], q => q.box(-2.5, -0.22, -0.2, 2.5, 0.22, 0.2, th.dark)); }, 15.4, 9.8, -7); this.tint = col3(th.red); this.big = new THREE.Group(); this.big.position.set(8, 0, 0.2); this.big.scale.setScalar(3.5); this.scene.add(this.big);
  }
  show(hero) { if (this.hero === hero) return; this.hero = hero; if (this.fig) { this.big.remove(this.fig.g); this.fx.debris.burst(8, 3, 14, ['#d62b1d', '#1b1918', '#ece2cb', '#d99a22'], 13, 0.8, 1.6); } this.fig = new Figure(hero, this.tint); this.big.add(this.fig.g); this.k = 0; this.drop = 1; this.atk = 1.2; this.kick = 0; this.n = 0; this.fx.add('burst', 8, 3.4, '#ece2cb', { life: 0.3, s: [2, 7], p: 9, p2: 0.4, z: -2 }); }
  frame(dt, o = {}) {
    const g = this.gfx, c = g.cam; this.t += dt; const t = this.t; if (this.drop > 0) this.drop = Math.max(0, this.drop - dt * 5); this.big.position.y = this.drop * this.drop * 7; if ((this.atk -= dt) <= 0) { this.kick = 1; this.atk = 1.6 + Math.random() * 1.6; this.n++; } this.kick = Math.max(0, this.kick - dt * 3.2); const up = Math.sin(t * 0.7) * 0.35, f = !HEROES[this.hero].s.fly || t % 7 > 2.4;
    this.fig?.pose({ t, vx: 0, vy: 0, on: f, face: -1, ax: -Math.cos(up), ay: Math.sin(up), atk: this.kick, aiming: this.kick > 0 || this.atk < 0.5, n: this.n, dash: 0, stun: 0, thr: !f, cast: false, land: this.drop > 0 && this.drop < 0.2 ? 14 : 0 }, dt); this.gear.rotation.z += dt * 0.25; this.disc.rotation.z -= dt * 0.03; this.wedge.position.x = 6.2 + Math.sin(t * 0.5) * 0.25; for (let i = 0; i < 9; i++) { const p = (t * 0.05 + i / 9) % 1; this.fx.put(i % 3 ? 'bar' : 'tri', -16 + ((i * 7.7) % 34), 12 - p * 24, 0.32, 0.05 + 0.2 * Math.abs(Math.sin(t * 1.3 + i)), i % 2 ? '#ece2cb' : '#1b1918', { rot: t * 0.6 + i, z: i % 2 ? 3 : -3 }); }
    const hh = 9.6, asp = c.aspect, D = hh / Math.tan((c.fov * Math.PI) / 360), x = Math.max(0, 8 - hh * asp * 0.44); this.cx = damp(this.cx ?? x, x, 6, dt); c.position.set(this.cx + Math.sin(t * 0.21) * 0.5 - 1.2, 4.6 + Math.sin(t * 0.33) * 0.2, D); c.lookAt(this.cx, 3.4, 0); this.fx.update(dt); this.fx.flush(); g.noShadow = []; g.studio = true; g.hurt = 0; g.grey = 0; g.render(this.scene, this.fx, dt, { x: 6, y: 3 }); g.studio = false;
  }
}
