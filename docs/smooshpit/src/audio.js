import { S } from './save.js';
let ac, out;
export function wake() {
  try { ac ||= new (self.AudioContext || self.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {}); if (!out) { out = ac.createGain(); out.gain.value = 0.35; out.connect(ac.destination); } } catch {}
}
function tone(f0, f1, len, type = 'sine', vol = 0.5, at = 0) {
  if (!S.sound || !ac || !out) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
const note = i => 262 * 2 ** (SCALE[Math.min(i, SCALE.length - 1)] / 12);
export const sfx = {
  drop() { tone(420, 190, 0.12, 'sine', 0.3); },
  merge(t, combo) { const lo = 520 / (1 + t * 0.28); tone(lo, lo * 2.1, 0.16, 'sine', 0.7); tone(note(combo + 1), note(combo + 1), 0.28, 'triangle', 0.35, 0.03); if (t > 5) tone(90, 45, 0.4, 'sine', 0.9); },
  boing() { tone(160, 520, 0.18, 'triangle', 0.3); },
  boom() { tone(140, 32, 0.45, 'sawtooth', 0.7); tone(900, 60, 0.18, 'square', 0.2); },
  crack() { tone(1500, 300, 0.07, 'square', 0.25); tone(700, 120, 0.12, 'sawtooth', 0.2, 0.03); },
  egg() { [4, 6, 9].forEach((n, i) => tone(note(n), note(n), 0.22, 'triangle', 0.45, i * 0.07)); },
  hit() { tone(260, 90, 0.16, 'square', 0.3); },
  port() { tone(300, 1200, 0.16, 'sine', 0.35); },
  tap() { tone(600, 760, 0.06, 'triangle', 0.25); },
  coin() { tone(980, 980, 0.07, 'square', 0.1); tone(1310, 1310, 0.2, 'square', 0.1, 0.07); },
  win() { [0, 2, 3, 5, 7].forEach((n, i) => tone(note(n), note(n), 0.32, 'triangle', 0.5, i * 0.1)); },
  lose() { tone(330, 220, 0.3, 'triangle', 0.4); tone(247, 130, 0.5, 'triangle', 0.4, 0.22); },
  squeak() { tone(700 + Math.random() * 300, 1300, 0.09, 'sine', 0.3); },
};
export const buzz = ms => { if (S.buzz) try { navigator.vibrate?.(ms); } catch {} };
