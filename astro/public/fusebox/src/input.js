// Keyboard halves, gamepads and touch, each usable as one player's controls.
import { neutral } from './sim.js';
export const DEVICES = { keys1: 'WASD', keys2: 'Arrows', pad0: 'Gamepad 1', pad1: 'Gamepad 2', pad2: 'Gamepad 3', pad3: 'Gamepad 4', touch: 'Touch' };
const SETS = { keys1: { u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'], b: ['Space'], a: ['KeyE', 'ShiftLeft'] }, keys2: { u: ['ArrowUp'], d: ['ArrowDown'], l: ['ArrowLeft'], r: ['ArrowRight'], b: ['Enter', 'NumpadEnter'], a: ['ShiftRight', 'Slash'] } };
export class Input {
  constructor() {
    this.down = new Set(); this.tap = new Set(); this.on = false; this.t = { x: 0, y: 0, b: false, a: false }; this.solo = true; this.pads = {}; this.dir = { keys1: [], keys2: [] };
    addEventListener('keydown', e => { if (e.target instanceof HTMLInputElement || !this.on) return; if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Enter' || e.code === 'Slash') e.preventDefault(); if (e.repeat) return; this.down.add(e.code); this.tap.add(e.code); }); addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.tap.clear(); this.t = { x: 0, y: 0, b: false, a: false }; });
  }
  bindTouch(stick, bB, bA) {
    const knob = stick.querySelector('i'); let id = null, ox = 0, oy = 0; const set = (x, y) => { this.t.x = x; this.t.y = y; knob.style.setProperty('--x', x * 34 + 'px'); knob.style.setProperty('--y', y * 34 + 'px'); };
    stick.addEventListener('pointerdown', e => { id = e.pointerId; stick.setPointerCapture(id); const r = stick.getBoundingClientRect(); ox = e.clientX; oy = e.clientY; knob.style.left = ox - r.left - 55 + 'px'; knob.style.top = oy - r.top - 55 + 'px'; knob.style.bottom = 'auto'; }); stick.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let x = (e.clientX - ox) / 42, y = (e.clientY - oy) / 42; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < 0.22) x = y = 0; else if (Math.abs(x) > Math.abs(y) * 2) y = 0; else if (Math.abs(y) > Math.abs(x) * 2) x = 0; set(x, y); }); for (const k of ['pointerup', 'pointercancel']) stick.addEventListener(k, e => { if (e.pointerId === id) { id = null; set(0, 0); } });
    for (const [el, k] of [[bB, 'b'], [bA, 'a']]) { el.addEventListener('pointerdown', e => { e.preventDefault(); this.t[k] = true; this.tap.add('t' + k); }); for (const u of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(u, () => { this.t[k] = false; }); }
  }
  #keys(set, o) { const S = SETS[set], h = k => S[k].some(c => this.down.has(c) || this.tap.has(c)); const x = h('r') - h('l'), y = h('d') - h('u'); if (x || y) { o.mx = x; o.my = y; } if (h('b')) o.b = 1; if (h('a')) o.a = 1; }
  #pad(i, o) { const p = this.raw?.[i]; if (!p) return; let x = p.axes[0] || 0, y = p.axes[1] || 0; const B = n => p.buttons[n]?.pressed; if (Math.hypot(x, y) < 0.35) x = y = 0; if (B(14)) x = -1; if (B(15)) x = 1; if (B(12)) y = -1; if (B(13)) y = 1; if (x || y) { o.mx = Math.max(-1, Math.min(1, x)); o.my = Math.max(-1, Math.min(1, y)); } if (B(0) || B(7)) o.b = 1; if (B(2) || B(1) || B(5)) o.a = 1; }
  poll() { try { this.raw = [...(navigator.getGamepads?.() || [])]; } catch { this.raw = []; } }
  read(dev) { const o = neutral(); if (!this.on) return o; if (this.solo) { this.#keys('keys2', o); this.#keys('keys1', o); for (let i = 0; i < 4; i++) this.#pad(i, o); } else if (dev.startsWith('keys')) this.#keys(dev, o); else if (dev.startsWith('pad')) this.#pad(+dev[3], o); if (this.solo || dev === 'touch') { if (this.t.x || this.t.y) { o.mx = this.t.x; o.my = this.t.y; } if (this.t.b || this.tap.has('tb')) o.b = 1; if (this.t.a || this.tap.has('ta')) o.a = 1; } return o; }
  // Called once per simulated tick so that a quick tap is never lost and never counted twice.
  endTick() { this.tap.clear(); }
}
