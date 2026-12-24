// Keyboard. Every action has two keys; the first can be changed in the settings.
import { B } from './data.js';
export const ACTIONS = { left: ['Move left', 'KeyA'], right: ['Move right', 'KeyD'], jump: ['Jump', 'KeyW', 'Space'], down: ['Drop down', 'KeyS'], aimL: ['Attack left', 'ArrowLeft', 'KeyJ'], aimR: ['Attack right', 'ArrowRight', 'KeyL'], aimU: ['Attack up', 'ArrowUp', 'KeyI'], aimD: ['Attack down', 'ArrowDown', 'KeyK'], q: ['Ability 1', 'KeyQ', 'KeyU'], e: ['Ability 2', 'KeyE', 'KeyO'], recall: ['Return to base (hold)', 'KeyB'], shop: ['Shop', 'KeyF'], score: ['Scores (hold)', 'Tab'] };
const BIT = { left: B.L, right: B.R, jump: B.J, down: B.D, aimL: B.AL, aimR: B.AR, aimU: B.AU, aimD: B.AD, q: B.Q, e: B.E, recall: B.REC };
export const keyName = c => ({ Space: 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'Shift', ShiftRight: 'R Shift', ControlLeft: 'Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'", BracketLeft: '[', BracketRight: ']', Backquote: '`', Minus: '-', Equal: '=' })[c] || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');

export class Input {
  constructor(keys = {}) { this.keys = {}; for (const a in ACTIONS) this.keys[a] = typeof keys[a] === 'string' ? keys[a] : ACTIONS[a][1]; this.down = new Set(); this.tap = 0; this.on = false; this.press = () => {}; this.#map();
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const a = this.map.get(e.code); if (!this.on || !a) return; e.preventDefault(); if (e.repeat) return; this.down.add(e.code); if (BIT[a]) this.tap |= BIT[a]; if (this.press(a)) e.stopImmediatePropagation(); }); addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.tap = 0; }); }
  #map() { this.map = new Map(); for (const a in ACTIONS) { const alt = ACTIONS[a][2]; if (alt) this.map.set(alt, a); } for (const a in ACTIONS) this.map.set(this.keys[a], a); }
  bind(a, code) { for (const k in this.keys) if (this.keys[k] === code && k !== a) this.keys[k] = this.keys[a]; this.keys[a] = code; this.#map(); }
  reset() { for (const a in ACTIONS) this.keys[a] = ACTIONS[a][1]; this.#map(); }
  held(a) { for (const c of this.down) if (this.map.get(c) === a) return true; return false; }
  // Buttons for one simulated tick. A tap shorter than a tick still counts once.
  read() { let b = this.tap; for (const c of this.down) b |= BIT[this.map.get(c)] || 0; this.tap = 0; if ((b & 3) === 3) b &= ~3; return this.on ? b : 0; }
}
