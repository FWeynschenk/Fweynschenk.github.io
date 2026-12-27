// All sound is synthesised with Web Audio.
import { rand, store, clamp } from './util.js';
let ac, out, music, noise; const last = {}; let screams = 0;
export const audio = { on: store.get('sound', true), level: 0 };
const PENTA = [0, 2, 4, 7, 9];
const hz = n => 440 * 2 ** ((n - 69) / 12);

export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; c.connect(ac.destination);
  out = ac.createGain(); out.gain.value = audio.on ? 0.7 : 0; out.connect(c);
  music = ac.createGain(); music.gain.value = 0.2; music.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ac.resume().catch(() => {}); next = ac.currentTime + 0.1;
}
export function setSound(on) { audio.on = on; store.set('sound', on); unlock(); if (out) out.gain.setTargetAtTime(on ? 0.7 : 0, ac.currentTime, 0.05); }
export function suspend(h) { if (ac) h ? ac.suspend().catch(() => {}) : ac.resume().catch(() => {}); }

function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(type, f0, f1, d, vol, { t = 0, a = 0.004, to = out, lp = 0 } = {}) {
  const s = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 10), s + d);
  env(g, s, a, vol, d); if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f).connect(g); } else o.connect(g); g.connect(to); o.start(s); o.stop(s + a + d + 0.05); return o;
}
function hiss(f0, f1, d, vol, { t = 0, type = 'lowpass', q = 0.8, a = 0.004 } = {}) {
  const s = ac.currentTime + t, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, s); f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), s + d);
  env(g, s, a, vol, d); n.connect(f).connect(g).connect(out); n.start(s, Math.random()); n.stop(s + a + d + 0.05);
}
const S = {
  thud: k => { tone('sine', 150 * k, 45, 0.14, 0.32); hiss(900, 200, 0.07, 0.16); },
  punch: () => { tone('sine', 230, 45, 0.2, 0.7); hiss(2600, 300, 0.1, 0.5); tone('square', 420, 700, 0.12, 0.05, { t: 0.02 }); },
  shove: () => { hiss(300, 1500, 0.22, 0.4, { type: 'bandpass', a: 0.08 }); tone('sine', 190, 50, 0.25, 0.6, { t: 0.12 }); hiss(1800, 250, 0.12, 0.45, { t: 0.12 }); },
  boom: () => { tone('sine', 130, 26, 0.75, 1); hiss(3000, 80, 0.8, 0.85); hiss(7000, 900, 0.08, 0.5); },
  cannon: () => { tone('sine', 170, 38, 0.28, 0.6); hiss(2200, 180, 0.2, 0.4); },
  whoosh: () => hiss(300, 1700, 0.32, 0.25, { type: 'bandpass', a: 0.1 }),
  spring: () => { const o = tone('triangle', 170, 700, 0.34, 0.35); const l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 26; g.gain.value = 90; l.connect(g).connect(o.frequency); l.start(); l.stop(ac.currentTime + 0.4); },
  quack: () => { for (const t of [0, 0.17]) { tone('sawtooth', 520, 300, 0.13, 0.35, { t, lp: 1500 }); tone('square', 262, 150, 0.13, 0.14, { t, lp: 1100 }); } },
  card: () => { hiss(2500, 6000, 0.06, 0.14, { type: 'highpass' }); tone('triangle', 520, 780, 0.07, 0.14); },
  play: () => { tone('triangle', 392, 784, 0.12, 0.22); tone('sine', 98, 60, 0.15, 0.4); },
  deny: () => { tone('square', 160, 120, 0.1, 0.1); tone('square', 130, 90, 0.14, 0.1, { t: 0.09 }); },
  freeze: () => { for (let i = 0; i < 6; i++) tone('sine', 1500 + i * 380, 1400 + i * 420, 0.35, 0.06, { t: i * 0.03 }); hiss(8000, 3000, 0.4, 0.13, { type: 'highpass' }); },
  vortex: () => { tone('sawtooth', 50, 130, 2.4, 0.28, { a: 0.5, lp: 420 }); hiss(150, 1200, 2.4, 0.3, { type: 'bandpass', a: 0.9 }); },
  wind: () => hiss(300, 900, 2.6, 0.3, { type: 'bandpass', a: 0.8, q: 1.5 }),
  magnet: () => { tone('sawtooth', 70, 150, 0.8, 0.13, { a: 0.1, lp: 700 }); tone('sine', 220, 440, 0.8, 0.1, { a: 0.1 }); },
  poof: () => hiss(900, 200, 0.4, 0.13, { a: 0.05 }),
  pop: () => { hiss(4000, 900, 0.05, 0.5); tone('sine', 900, 200, 0.07, 0.3); },
  stomp: () => { tone('sine', 85, 24, 0.55, 1); hiss(500, 60, 0.4, 0.6); },
  leak: () => { [67, 63, 58].forEach((n, i) => tone('triangle', hz(n), hz(n) * 0.97, 0.28, 0.3, { t: i * 0.12 })); hiss(1200, 200, 0.25, 0.3); },
  wave: () => [62, 69, 74].forEach((n, i) => { tone('sawtooth', hz(n), hz(n), 0.3, 0.16, { t: i * 0.13, a: 0.03, lp: 1500 }); }),
  boss: () => [38, 38, 41, 37].forEach((n, i) => tone('sawtooth', hz(n), hz(n), 0.42, 0.4, { t: i * 0.24, a: 0.03, lp: 650 })),
  clear: () => [74, 78, 81, 86].forEach((n, i) => tone('triangle', hz(n), hz(n), 0.35, 0.24, { t: i * 0.09 })),
  over: () => [69, 65, 62, 57].forEach((n, i) => tone('triangle', hz(n), hz(n), 0.6, 0.3, { t: i * 0.26 })),
  energy: () => tone('sine', 1174, 1568, 0.14, 0.12),
  block: () => { tone('triangle', 900, 620, 0.16, 0.3); tone('square', 1500, 1300, 0.07, 0.07); },
  jam: () => { tone('sawtooth', 220, 70, 0.4, 0.2, { lp: 900 }); hiss(3000, 800, 0.2, 0.25); },
  crack: () => { hiss(2200, 300, 0.18, 0.55); tone('square', 180, 70, 0.12, 0.15); },
  draw: () => hiss(1800, 4200, 0.07, 0.12, { type: 'bandpass' }),
  gold: () => { tone('sine', 1320, 1320, 0.1, 0.14); tone('sine', 1760, 1760, 0.18, 0.14, { t: 0.06 }); },
  splash: () => { hiss(1800, 300, 0.5, 0.5, { type: 'bandpass', a: 0.02, q: 0.6 }); tone('sine', 320, 90, 0.18, 0.25); },
  hiss: () => hiss(6000, 2500, 0.45, 0.16, { type: 'highpass', a: 0.02 }),
  zap: () => { tone('sawtooth', 1400, 90, 0.16, 0.28, { lp: 4200 }); hiss(7000, 1200, 0.12, 0.35, { type: 'highpass' }); tone('square', 90, 50, 0.2, 0.16, { lp: 900 }); },
  buzz: () => { const o = tone('sawtooth', 210, 250, 0.5, 0.1, { a: 0.06, lp: 1400 }), l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 38; g.gain.value = 40; l.connect(g).connect(o.frequency); l.start(); l.stop(ac.currentTime + 0.6); },
  star: k => { const n = 74 + k * 5; tone('triangle', hz(n), hz(n), 0.4, 0.3); tone('sine', hz(n + 12), hz(n + 12), 0.5, 0.14, { t: 0.05 }); },
  unlock: () => [67, 71, 74, 79, 83].forEach((n, i) => tone('triangle', hz(n), hz(n), 0.45, 0.24, { t: i * 0.08 })),
  drum: () => { tone('sine', 200, 180, 0.8, 0.0001); },
};
const GAP = { thud: 0.045, cannon: 0.05, punch: 0.05, poof: 0.05, boom: 0.06, zap: 0.06, hiss: 0.08, splash: 0.08, block: 0.05 };
export function sfx(name, k = 1) { if (!ac || !audio.on || ac.state !== 'running') return; const t = ac.currentTime; if (t - (last[name] || -9) < (GAP[name] ?? 0.03)) return; last[name] = t; S[name]?.(k); }

// Each fall in a chain plays the next note of a rising scale, plus a small falling yell.
export function fall(chain, size) {
  if (!ac || !audio.on || ac.state !== 'running') return; const i = Math.min(chain - 1, 24), n = 62 + PENTA[i % 5] + 12 * Math.floor(i / 5) * (i < 20 ? 1 : 0.8);
  if (ac.currentTime - (last.note || -9) > 0.03) { last.note = ac.currentTime; tone('triangle', hz(n), hz(n), 0.32, 0.2); tone('sine', hz(n + 12), hz(n + 12), 0.2, 0.08); }
  if (screams >= 4) return; screams++;
  const t = ac.currentTime + 0.05, d = rand(0.7, 1.15), f = rand(620, 980) / Math.max(size, 0.8) ** 0.9, o = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter(), b2 = ac.createBiquadFilter(), v = ac.createOscillator(), vg = ac.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + 0.12); o.frequency.exponentialRampToValueAtTime(f * 0.34, t + d); v.frequency.value = rand(9, 14); vg.gain.value = f * 0.05; v.connect(vg).connect(o.frequency);
  b.type = 'bandpass'; b.frequency.value = 1050; b.Q.value = 2.2; b2.type = 'lowpass'; b2.frequency.value = 2600; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.05); g.gain.exponentialRampToValueAtTime(0.002, t + d);
  o.connect(b).connect(b2).connect(g).connect(out); o.start(t); v.start(t); o.stop(t + d); v.stop(t + d); o.onended = () => { screams--; };
}

// Folk waltz: bass, plucked chords and a wandering tune. Busier as audio.level rises.
let next = 0, beat = 0, deg = 7; const CH = [[50, 57, 62, 65], [48, 55, 60, 64], [45, 52, 57, 60], [50, 57, 62, 65], [53, 60, 65, 69], [48, 55, 60, 64], [45, 52, 61, 64], [50, 57, 62, 65]], SC = [62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
function pluck(n, t, v, d = 0.5) { const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = hz(n); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(500, t + d); env(g, t, 0.004, v, d); o.connect(f).connect(g).connect(music); o.start(t); o.stop(t + d + 0.1); }
export function tick() {
  if (!ac || ac.state !== 'running' || !audio.on) return; const L = clamp(audio.level), bd = 60 / (138 + L * 26); if (next < ac.currentTime - 0.5) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.15) {
    const c = CH[Math.floor(beat / 3) % 8], b = beat % 3;
    if (b === 0) pluck(c[0] - 12, next, 0.75, 0.6); else for (const n of c.slice(1)) pluck(n, next, 0.2, 0.22);
    if (Math.floor(beat / 24) % 4 !== 3 || L > 0.4) for (const h of L > 0.35 ? [0, 0.5] : [0]) if (Math.random() < (b === 0 && h === 0 ? 0.95 : 0.55)) {
      deg = clamp(deg + Math.floor(rand(-2, 3)), 0, 13); let n = SC[deg]; if (b === 0 && h === 0) n = SC.reduce((a, q) => (c.some(z => (z - q) % 12 === 0) && Math.abs(q - n) < Math.abs(a - n) ? q : a), c[2] + 12); pluck(n, next + h * bd, 0.42, 0.45); if (L > 0.6) pluck(n + 12, next + h * bd, 0.12, 0.3);
    }
    beat++; next += bd;
  }
}
