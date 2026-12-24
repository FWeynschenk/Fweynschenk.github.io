// All sound is synthesised with Web Audio.
import { clamp, rand, store } from './util.js';
let ac, out, music, noise, loops; const last = {}, ear = { x: 0, y: 0, z: 0, rx: 1, rz: 0 };
export const vol = { sfx: store.get('vol', 0.8), music: store.get('music', 0.5), heat: 0 };
const hz = n => 440 * 2 ** ((n - 69) / 12);
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 6; c.connect(ac.destination); out = ac.createGain(); out.gain.value = vol.sfx; out.connect(c); music = ac.createGain(); music.gain.value = vol.music * 0.5; music.connect(c);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ac.resume().catch(() => {}); next = ac.currentTime + 0.3;
  // Engine and wind run all the time and are steered by engine().
  const osc = (t, f) => { const o = ac.createOscillator(); o.type = t; o.frequency.value = f; o.start(); return o; }, n = ac.createBufferSource(); n.buffer = noise; n.loop = true; n.start();
  const eg = ac.createGain(), ef = ac.createBiquadFilter(), wg = ac.createGain(), wf = ac.createBiquadFilter(), a = osc('sawtooth', 38), b = osc('square', 57.4), am = ac.createGain(), lfo = osc('sine', 9), lg = ac.createGain(); ef.type = 'lowpass'; ef.frequency.value = 170; eg.gain.value = 0; am.gain.value = 0.6; lg.gain.value = 0.4; lfo.connect(lg).connect(am.gain); a.connect(ef); b.connect(ef); ef.connect(am).connect(eg).connect(out); wf.type = 'bandpass'; wf.frequency.value = 400; wf.Q.value = 0.6; wg.gain.value = 0; n.connect(wf).connect(wg).connect(out); loops = { a, b, eg, ef, wg, wf, lfo };
}
export function setVol(k, v) { vol[k] = v; store.set(k === 'sfx' ? 'vol' : 'music', v); if (ac) (k === 'sfx' ? out : music).gain.setTargetAtTime(k === 'sfx' ? v : v * 0.5, ac.currentTime, 0.05); }
export function listener(p, right) { ear.x = p.x; ear.y = p.y; ear.z = p.z; ear.rx = right.x; ear.rz = right.z; }
export function engine(thr, speed, on) { if (!loops) return; const t = ac.currentTime, k = Math.abs(thr); loops.eg.gain.setTargetAtTime(on ? 0.10 + k * 0.13 : 0, t, 0.3); loops.a.frequency.setTargetAtTime(32 + k * 26, t, 0.5); loops.b.frequency.setTargetAtTime(48.4 + k * 39.5, t, 0.5); loops.lfo.frequency.setTargetAtTime(5 + k * 11, t, 0.5); loops.ef.frequency.setTargetAtTime(130 + k * 190, t, 0.4); loops.wg.gain.setTargetAtTime(0.035 + speed * 0.0045, t, 0.4); loops.wf.frequency.setTargetAtTime(260 + speed * 16, t, 0.6); }

let bus; // output of the sound being built
const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function tone(type, f0, f1, d, v, { t = 0, a = 0.004, lp = 0 } = {}) { const s = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 10), s + d); env(g, s, a, v, d); if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f).connect(g); } else o.connect(g); g.connect(bus); o.start(s); o.stop(s + a + d + 0.05); }
function hiss(f0, f1, d, v, { t = 0, type = 'lowpass', q = 0.8, a = 0.004 } = {}) { const s = ac.currentTime + t, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, s); f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), s + d); env(g, s, a, v, d); n.connect(f).connect(g).connect(bus); n.start(s, Math.random()); n.stop(s + a + d + 0.05); }
const S = {
  gatling: () => { hiss(3200, 500, 0.06, 0.5); tone('square', 210, 70, 0.05, 0.22); }, flak: () => { tone('sine', 190, 45, 0.22, 0.8); hiss(3000, 250, 0.18, 0.6); }, scatter: () => { hiss(4200, 250, 0.24, 0.9); tone('sine', 150, 50, 0.18, 0.6); },
  rifle: () => { hiss(7000, 700, 0.12, 0.8, { type: 'highpass' }); tone('sine', 260, 40, 0.25, 0.8); hiss(1500, 200, 0.6, 0.25, { t: 0.05 }); }, burner: () => hiss(900, 500, 0.16, 0.3, { type: 'bandpass', a: 0.03 }), harpoon: () => { tone('triangle', 320, 60, 0.2, 0.6); hiss(2600, 900, 0.35, 0.3, { type: 'bandpass', a: 0.02 }); }, mines: () => { tone('sine', 140, 60, 0.18, 0.6); hiss(1200, 300, 0.2, 0.3); },
  cannon: () => { tone('sine', 140, 28, 0.55, 1.1); hiss(2600, 120, 0.5, 0.9); hiss(8000, 1500, 0.05, 0.5); }, heavyflak: () => { tone('sine', 160, 34, 0.4, 1); hiss(3200, 180, 0.35, 0.8); }, carronade: () => { tone('sine', 120, 30, 0.5, 1); hiss(3600, 150, 0.45, 1); }, rockets: () => { hiss(500, 3800, 0.4, 0.5, { type: 'bandpass', a: 0.03 }); },
  burst: () => { tone('sine', 150, 34, 0.35, 0.8); hiss(3400, 130, 0.4, 0.7); }, boom: () => { tone('sine', 110, 24, 0.8, 1); hiss(2600, 70, 0.9, 0.9); }, wreck: () => { tone('sine', 90, 20, 1.6, 1.2); hiss(3000, 50, 2.2, 1.1); for (let i = 0; i < 5; i++) hiss(2400, 400, 0.12, 0.6, { t: rand(0.1, 0.9), type: 'bandpass' }); },
  clang: () => { const f = rand(500, 900); tone('triangle', f, f * 0.97, 0.16, 0.25); tone('square', f * 2.7, f * 2.6, 0.06, 0.06); hiss(3000, 900, 0.05, 0.3); }, thud: () => { tone('sine', 130, 50, 0.12, 0.4); hiss(800, 200, 0.1, 0.25); }, rip: () => hiss(5000, 1600, 0.12, 0.28, { type: 'bandpass' }),
  crack: () => { hiss(2200, 260, 0.3, 0.9); for (const t of [0, 0.07, 0.16]) hiss(4200, 900, 0.05, 0.6, { t }); tone('square', 160, 50, 0.2, 0.3); }, deflate: () => { hiss(5200, 700, 1.6, 0.7, { type: 'bandpass', a: 0.04 }); tone('sine', 120, 40, 0.4, 0.6); }, crash: () => { hiss(1800, 120, 0.5, 1); tone('sine', 95, 30, 0.4, 0.9); for (let i = 0; i < 4; i++) hiss(3000, 700, 0.06, 0.5, { t: rand(0.04, 0.4) }); }, steam: () => hiss(6500, 2200, 1.4, 0.5, { type: 'highpass', a: 0.06 }),
  hitmark: () => { tone('triangle', 1500, 1300, 0.05, 0.16); }, kill: () => { tone('triangle', hz(74), hz(74), 0.12, 0.35); tone('triangle', hz(81), hz(81), 0.35, 0.35, { t: 0.1 }); }, broke: () => { tone('square', 900, 500, 0.12, 0.16, { lp: 2400 }); tone('triangle', 1250, 1100, 0.18, 0.25, { t: 0.05 }); }, warn: () => { for (const t of [0, 0.22]) tone('square', 330, 320, 0.14, 0.13, { t, lp: 1200 }); }, fixed: () => { for (const [i, n] of [79, 83].entries()) tone('triangle', hz(n), hz(n), 0.1, 0.14, { t: i * 0.08 }); }, click: () => { hiss(3500, 2000, 0.03, 0.2, { type: 'bandpass' }); tone('triangle', 640, 480, 0.04, 0.12); },
  bell: () => { for (const [f, d] of [[1, 1.6], [2.76, 0.8], [5.4, 0.35]]) tone('sine', 520 * f, 519 * f, d, 0.3 / f); }, good: () => [67, 71, 74].forEach((n, i) => tone('sawtooth', hz(n), hz(n), 0.3, 0.14, { t: i * 0.1, a: 0.02, lp: 1600 })), bad: () => [62, 58, 55].forEach((n, i) => tone('sawtooth', hz(n), hz(n), 0.35, 0.14, { t: i * 0.12, a: 0.02, lp: 1100 })), win: () => [62, 66, 69, 74, 78, 81].forEach((n, i) => tone('sawtooth', hz(n), hz(n), 0.6, 0.18, { t: i * 0.13, a: 0.03, lp: 2000 })), lose: () => [62, 60, 57, 53].forEach((n, i) => tone('sawtooth', hz(n), hz(n), 0.7, 0.18, { t: i * 0.24, a: 0.03, lp: 900 })), ping: () => { tone('sine', 880, 880, 0.12, 0.25); tone('sine', 1320, 1320, 0.2, 0.2, { t: 0.09 }); },
};
const GAP = { gatling: 0.035, clang: 0.05, rip: 0.06, thud: 0.05, burner: 0.08, burst: 0.05, hitmark: 0.04 };
const ready = () => ac && ac.state === 'running' && vol.sfx > 0;
export function sfx(n, k = 1) { if (!ready() || !S[n]) return; const t = ac.currentTime; if (t - (last['u' + n] || -9) < (GAP[n] ?? 0.03)) return; last['u' + n] = t; bus = ac.createGain(); bus.gain.value = k * 0.6; bus.connect(out); S[n](); }
// Positional: quieter, duller and panned with distance.
export function at(n, p, k = 1) {
  if (!ready() || !S[n]) return; const dx = p.x - ear.x, dy = p.y - ear.y, dz = p.z - ear.z, d = Math.hypot(dx, dy, dz), g = k * 0.85 / (1 + (d / 55) ** 1.5), t = ac.currentTime; if (g < 0.015 || t - (last[n] || -9) < (GAP[n] ?? 0.02)) return; last[n] = t;
  bus = ac.createGain(); bus.gain.value = g; const f = ac.createBiquadFilter(), pan = ac.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = clamp(16000 / (1 + d / 70), 500, 16000); pan.pan.value = clamp((dx * ear.rx + dz * ear.rz) / Math.max(d, 12), -0.85, 0.85); bus.connect(f).connect(pan).connect(out); S[n]();
}
// Low march: drums and brass that fill in as the fight heats up.
let next = 0, beat = 0; const CH = [[38, 50, 53, 57], [38, 50, 53, 58], [36, 48, 52, 55], [33, 45, 49, 52], [38, 50, 53, 57], [41, 53, 57, 60], [43, 55, 58, 62], [45, 57, 61, 64]];
export function tick() {
  if (!ac || ac.state !== 'running' || vol.music <= 0) return; const h = vol.heat, bd = 60 / 104 / 2; if (next < ac.currentTime - 0.5) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.2) { const c = CH[Math.floor(beat / 16) % 8], b = beat % 16, t = next - ac.currentTime; bus = music;
    if (b % 8 === 0) { tone('sine', 90, 42, 0.3, 0.5 + h * 0.4, { t }); } if (h > 0.25 && (b % 8 === 4 || b % 16 === 14)) hiss(1800, 500, 0.12, 0.16 + h * 0.2, { t }); if (h > 0.5 && b % 2) hiss(6000, 4000, 0.03, 0.07, { t, type: 'highpass' });
    if (b === 0) for (const n of c) tone('sawtooth', hz(n), hz(n) * 0.999, bd * 15, 0.055 + h * 0.03, { t, a: 0.5, lp: 420 + h * 700 }); if (h > 0.35 && [0, 3, 6, 8, 11, 14].includes(b)) tone('sawtooth', hz(c[0]), hz(c[0]), 0.16, 0.2 * h, { t, lp: 520 });
    if ((Math.floor(beat / 64) % 2 || h > 0.6) && b % 4 === 0 && Math.random() < 0.7) { const n = c[1 + Math.floor(Math.random() * 3)] + 12; tone('triangle', hz(n), hz(n), bd * 3.4, 0.09 + h * 0.05, { t, a: 0.05 }); } beat++; next += bd; }
}
