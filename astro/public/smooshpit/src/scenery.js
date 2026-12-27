// The look of each world: skies, terrain, props, the beast and the painted map.
import { W, H, LINE, CORNER, rng } from './sim.js';
const TAU = Math.PI * 2, INK = '#2a1040';
export const ell = (c, x, y, a, b = a, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
// shape('#fff', x, y, ...): straight lines; an array [cx, cy, x, y] is a curve
const shape = (c, col, x, y, ...pts) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y); for (const p of pts) p.length === 4 ? c.quadraticCurveTo(...p) : c.lineTo(...p); c.closePath(); c.fill(); };
const line = (c, col, w, x, y, ...pts) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y); for (const p of pts) p.length === 4 ? c.quadraticCurveTo(...p) : c.lineTo(...p); c.stroke(); };

// ---- props: base at 0,0, roughly 60 to 100 tall
const cactus = c => { line(c, '#2f8f5b', 20, 0, 0, [0, -66]); line(c, '#2f8f5b', 13, 0, -28, [-26, -28, -26, -52]); line(c, '#2f8f5b', 13, 0, -20, [24, -20, 24, -44]); line(c, '#6cc47f', 4, -4, -8, [-4, -64]); c.fillStyle = '#ff5c9a'; ell(c, 0, -77, 8, 6); };
const spire = c => { shape(c, '#c9512f', -30, 0, [-26, -60, -8, -84], [14, -78], [28, -50, 32, 0]); shape(c, '#e8784a', -30, 0, [-26, -60, -8, -84], [-2, -40, -6, 0]); line(c, '#b04426', 4, -20, -34, [22, -30]); };
const bones = c => { for (const x of [-26, -9, 8, 25]) line(c, '#fff1cf', 6, x, 0, [x - 4, -34, x + 10, -38]); line(c, '#fff1cf', 7, -34, -2, [36, -2]); };
const shroom = c => { shape(c, '#fbeccb', -10, 0, [-6, -30, -9, -46], [9, -46], [6, -30, 11, 0]); shape(c, '#e23b4e', -40, -42, [-34, -88, 0, -88], [34, -88, 40, -42], [0, -30, -40, -42]); c.fillStyle = '#fff'; ell(c, -14, -62, 8, 6); ell(c, 13, -70, 6, 5); ell(c, 22, -52, 6, 4); };
const oak = c => { shape(c, '#7a4a2c', -9, 0, [-5, -40], [6, -40], [10, 0]); c.fillStyle = '#1f7a4b'; ell(c, 0, -62, 38, 34); c.fillStyle = '#3aa35f'; ell(c, -9, -70, 26, 22); c.fillStyle = '#74cc74'; ell(c, -16, -79, 10, 7); };
const fern = c => { for (const [x, y] of [[-32, -26], [-16, -46], [4, -54], [22, -42], [34, -22]]) line(c, '#2d8d50', 7, 0, 0, [x * 0.3, y, x, y]); };
const coral = c => { const q = '#ff6f7d'; line(c, q, 13, 0, 0, [0, -40]); line(c, q, 11, 0, -26, [-24, -34, -24, -62]); line(c, q, 11, 0, -36, [22, -44, 20, -74]); line(c, q, 9, -24, -44, [-38, -50, -38, -62]); line(c, '#ffb3a8', 3, -3, -6, [-3, -38]); };
const kelp = c => { for (const [x, h] of [[-16, 74], [2, 100], [18, 60]]) line(c, '#1f8a6a', 9, x, 0, [x - 16, -h * 0.35, x, -h * 0.55], [x + 14, -h * 0.8, x - 2, -h]); };
const shell = c => { shape(c, '#ffd9a8', -28, -4, [-34, -44, 0, -46], [34, -44, 28, -4], [0, 6, -28, -4]); for (const x of [-16, 0, 16]) line(c, '#e8a56c', 3, x * 0.4, -4, [x, -38]); };
const pine = c => { shape(c, '#6b4a3a', -6, 0, [-6, -14], [6, -14], [6, 0]); for (const [y, w] of [[-10, 34], [-36, 27], [-60, 19]]) { shape(c, '#2f6f86', -w, y, [0, y - 40], [w, y], [0, y + 8, -w, y]); shape(c, '#fff', -w * 0.5, y - 20, [0, y - 40], [w * 0.5, y - 20], [w * 0.2, y - 12, 0, y - 20], [-w * 0.2, y - 12, -w * 0.5, y - 20]); } };
const snowman = c => { c.fillStyle = '#d3e6f5'; ell(c, 2, -20, 26, 22); c.fillStyle = '#fff'; ell(c, -1, -22, 24, 21); ell(c, 0, -54, 17); c.fillStyle = INK; ell(c, -6, -58, 2.5); ell(c, 6, -58, 2.5); shape(c, '#ff8a2b', 0, -54, [18, -50], [0, -48]); line(c, '#e84a67', 6, -14, -41, [0, -34, 14, -41]); };
const crystal = c => { shape(c, '#8fd4f7', -24, 0, [-30, -36], [-18, -52], [-8, 0]); shape(c, '#c9eeff', -10, 0, [-14, -62], [2, -84], [14, -58], [10, 0]); shape(c, '#6fbdec', 10, 0, [14, -58], [2, -84], [2, 0]); shape(c, '#a9e2fb', 12, 0, [20, -34], [30, -40], [28, 0]); };
const cone = c => { shape(c, '#1f0714', -52, 0, [-18, -20, -14, -70], [14, -70], [18, -20, 52, 0]); shape(c, '#5e2440', -52, 0, [-18, -20, -14, -70], [-2, -70], [-6, -24, -16, 0]); shape(c, '#ff8a2b', -14, -70, [0, -62, 14, -70], [8, -48], [3, -56], [-3, -34], [-7, -56]); c.fillStyle = '#ffd24a'; ell(c, 0, -70, 14, 4); c.fillStyle = 'rgba(255,225,205,.3)'; ell(c, 4, -88, 12, 9); ell(c, 14, -104, 9, 7); };
const lava = c => { c.fillStyle = '#4a1024'; ell(c, 0, -8, 50, 17); c.fillStyle = '#ff6a1f'; ell(c, 0, -9, 42, 12); c.fillStyle = '#ffc53d'; ell(c, -8, -10, 22, 5); };
const popcorn = c => { shape(c, '#fff', -22, 0, [-28, -44], [28, -44], [22, 0]); for (const x of [-18, 2]) shape(c, '#e8354f', x, 0, [x - 3, -44], [x + 10, -44], [x + 9, 0]); c.fillStyle = '#ffe9a8'; for (const [x, y] of [[-18, -50], [0, -56], [18, -50], [-8, -64], [10, -66]]) ell(c, x, y, 12, 10); c.fillStyle = '#fff8dc'; for (const [x, y] of [[-20, -53], [-2, -60], [15, -54], [8, -70]]) ell(c, x, y, 6, 5); };
const crater = c => { c.fillStyle = '#b8892c'; ell(c, 0, -8, 46, 16); c.fillStyle = '#8f671c'; ell(c, 3, -6, 36, 11); };
const wedge = c => { shape(c, '#ffe27a', -40, 0, [-40, -26], [30, -62], [44, -30], [44, 0]); shape(c, '#e8ad2e', -40, 0, [-40, -26], [44, -30], [44, 0]); c.fillStyle = '#b97d17'; ell(c, -18, -12, 8, 6); ell(c, 14, -16, 10, 7); ell(c, 32, -8, 5, 4); };
const rocket = c => { shape(c, '#ff4f6d', -14, -16, [-34, -10, -32, 4], [-10, -4]); shape(c, '#ff4f6d', 14, -16, [34, -10, 32, 4], [10, -4]); shape(c, '#f4f1ff', -14, -4, [-26, -60, 0, -96], [26, -60, 14, -4]); shape(c, '#ff4f6d', -13, -72, [-8, -86, 0, -96], [8, -86, 13, -72]); c.fillStyle = '#3f97ff'; ell(c, 0, -52, 8); };

const barrel = c => { shape(c, '#a8623a', -20, 0, [-30, -28, -20, -56], [20, -56], [30, -28, 20, 0]); shape(c, '#7d4426', 8, 0, [16, -28, 8, -56], [20, -56], [30, -28, 20, 0]); for (const y of [-12, -44]) line(c, '#e8c26a', 5, -23, y, [0, y + 4, 23, y]); };
const mast = c => { line(c, '#6b3d22', 8, 0, 0, [0, -104]); shape(c, '#fff4dc', -38, -92, [0, -84, 38, -92], [50, -58, 38, -26], [0, -18, -38, -26], [-26, -58, -38, -92]); shape(c, '#e84a5f', -30, -70, [8, -62, 44, -70], [45, -50], [8, -42, -31, -50]); shape(c, '#2a1040', 0, -104, [26, -98], [0, -92]); };
const anchor = c => { line(c, '#3d5a80', 9, 0, -8, [0, -66]); line(c, '#3d5a80', 9, -30, -30, [-26, -4, 0, -4], [26, -4, 30, -30]); line(c, '#3d5a80', 8, -16, -54, [16, -54]); c.strokeStyle = '#3d5a80'; c.lineWidth = 7; c.beginPath(); c.arc(0, -76, 9, 0, TAU); c.stroke(); };
const cog = (c, y = -34, r = 34, col = '#c96f35') => { c.save(); c.translate(0, y); c.fillStyle = col; for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.fillRect(-7, -r, 14, 16); } ell(c, 0, 0, r - 7); c.fillStyle = '#7f3f1a'; ell(c, 0, 0, r * 0.32); c.restore(); };
const stack2 = c => { shape(c, '#8c3f34', -18, 0, [-13, -84], [13, -84], [18, 0]); shape(c, '#b85a48', -18, 0, [-13, -84], [-3, -84], [-5, 0]); shape(c, '#5e2720', -18, -84, [18, -84], [18, -94], [-18, -94]); c.fillStyle = 'rgba(255,255,255,.45)'; ell(c, 6, -108, 14, 10); ell(c, 20, -124, 11, 8); };
const pipes = c => { line(c, '#d98b4a', 15, -30, 0, [-30, -44, 0, -44], [30, -44, 30, 0]); line(c, '#f3b67c', 4, -33, -4, [-33, -48, 0, -48]); c.fillStyle = '#fff'; ell(c, 0, -44, 15); line(c, '#c9302f', 3, 0, -44, [8, -52]); };
const tomb = c => { shape(c, '#b9b3cc', -24, 0, [-24, -40], [-24, -66, 0, -66], [24, -66, 24, -40], [24, 0]); shape(c, '#8d86a8', 10, 0, [12, -60], [24, -56, 24, -40], [24, 0]); line(c, '#6b6488', 5, 0, -52, [0, -26]); line(c, '#6b6488', 5, -9, -43, [9, -43]); };
const dead = c => { const q = '#2a1838'; line(c, q, 13, 0, 0, [-4, -30, 0, -50]); line(c, q, 8, 0, -44, [-10, -66, -32, -72]); line(c, q, 8, 0, -48, [10, -70, 28, -88]); line(c, q, 5, -16, -66, [-18, -84]); line(c, q, 5, 14, -70, [32, -66]); };
const pumpkin = c => { c.fillStyle = '#d9601a'; ell(c, -18, -21, 18, 21); ell(c, 18, -21, 18, 21); c.fillStyle = '#ff8a2b'; ell(c, 0, -22, 20, 23); line(c, '#3f7d3a', 7, 0, -42, [2, -54, 9, -54]); shape(c, '#ffe27a', -16, -24, [-8, -34], [-3, -24]); shape(c, '#ffe27a', 16, -24, [8, -34], [3, -24]); shape(c, '#ffe27a', -18, -16, [0, -2, 18, -16], [6, -11], [0, -14], [-6, -11]); };
const manor = c => { shape(c, '#2b1b45', -36, 0, [-36, -46], [-46, -46], [-18, -84], [8, -48], [8, -66], [0, -66], [20, -100], [40, -66], [34, -66], [34, 0]); c.fillStyle = '#ffd94a'; for (const [x, y] of [[-24, -36], [-6, -36], [15, -58], [15, -30]]) c.fillRect(x, y, 10, 13); shape(c, '#ffd94a', -14, 0, [-14, -16], [-8, -22, -2, -16], [-2, 0]); };
const tent = c => { for (let i = 0; i < 6; i++) shape(c, i % 2 ? '#fff' : '#e8354f', 0, -78, [-42 + i * 14, -40], [-42 + (i + 1) * 14, -40]); for (let i = 0; i < 6; i++) shape(c, i % 2 ? '#f2e6ee' : '#c4223c', -42 + i * 14, -40, [-42 + (i + 1) * 14, -40], [-36 + (i + 1) * 12, 0], [-36 + i * 12, 0]); shape(c, INK, -9, 0, [0, -34], [9, 0]); shape(c, '#ffc21f', 0, -96, [18, -89], [0, -82]); line(c, INK, 3, 0, -76, [0, -96]); };
const lolly = c => { line(c, '#fff', 7, 0, 0, [0, -48]); c.fillStyle = '#7a5cf0'; ell(c, 0, -68, 27); c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); for (let a = 0; a < 12; a += 0.3) c.lineTo(Math.cos(a) * a * 2, -68 + Math.sin(a) * a * 2); c.stroke(); };
const wheel = c => { line(c, '#3f5be8', 7, -28, 0, [0, -58], [28, 0]); c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.arc(0, -60, 38, 0, TAU); c.stroke(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3, x = Math.cos(a) * 38, y = -60 + Math.sin(a) * 38; line(c, '#fff', 2.5, 0, -60, [x, y]); c.fillStyle = ['#ffc21f', '#e8354f', '#27c9b5'][i % 3]; ell(c, x, y, 9); } };

// hills: far to near. path: edge, surface. beast: light, main, dark. pit: top, middle, bottom.
export const LOOK = [
  { sky: ['#ffc21f', '#ffe07a'], cloud: '#fff4cf', hills: ['#ffb05c', '#ff8f56', '#f2643f', '#d94a3a'], path: ['#b8402f', '#ffe6b0'], beast: ['#2fd3bd', '#14b3a0', '#0a7469'], pit: ['#4b1a5e', '#34124c', '#220a38'], tongue: ['#c42f66', '#e04a7d'], shell: 'rgba(255,210,120,.6)', props: [cactus, spire, bones, spire, cactus], air: 'dust' },
  { sky: ['#5fc7a4', '#dcf2a6'], cloud: '#f6ffe2', hills: ['#8fd07a', '#5fb668', '#3a9a5c', '#23784e'], path: ['#1c5f40', '#f0dca4'], beast: ['#ffab68', '#f27a3d', '#b2461f'], pit: ['#1f4a4a', '#14353b', '#0c222b'], tongue: ['#b8325a', '#de5478'], shell: 'rgba(255,190,70,.62)', props: [shroom, oak, fern, oak, shroom], air: 'leaf' },
  { sky: ['#0c79b8', '#56d0da'], hills: ['#46bccb', '#2598bb', '#1a78a6', '#125a88'], path: ['#0d4a73', '#ffe9b8'], beast: ['#ffe071', '#f7b626', '#b8750c'], pit: ['#17417a', '#102d5c', '#0a1c3f'], tongue: ['#c93f6f', '#ee6a8c'], shell: 'rgba(170,240,255,.55)', props: [coral, kelp, shell, kelp, coral], air: 'bubble' },
  { sky: ['#6fb4ea', '#e6f5ff'], cloud: '#ffffff', hills: ['#f4fbff', '#d5eafa', '#b0d5f1', '#83b7e0'], path: ['#4d86bb', '#fffdf4'], beast: ['#ff94a6', '#ea4f6b', '#9c2342'], pit: ['#2b3f86', '#1e2c66', '#131b45'], tongue: ['#a82c78', '#d94f9b'], shell: 'rgba(200,238,255,.62)', props: [pine, snowman, crystal, pine, pine], air: 'snow' },
  { sky: ['#3a0f33', '#e2532f'], hills: ['#9c2c3a', '#742036', '#54152f', '#380d25'], path: ['#260819', '#ffb45e'], beast: ['#b7a2ec', '#8468c8', '#4a3486'], pit: ['#57172a', '#3a0f22', '#220816'], tongue: ['#d9541e', '#ff8a2b'], shell: 'rgba(120,70,70,.7)', props: [cone, lava, popcorn, cone, popcorn], air: 'ember', glow: true },
  { sky: ['#12123c', '#53469f'], hills: ['#c79a35', '#e5bb48', '#f5d565', '#d8a53a'], path: ['#7d5813', '#fff6cf'], beast: ['#c4f58a', '#83d646', '#3f8a26'], pit: ['#3a2a78', '#281c5a', '#181040'], tongue: ['#c42f86', '#ea5caa'], shell: 'rgba(255,222,110,.62)', props: [crater, wedge, rocket, crater, wedge], air: 'star', stars: 'planet' },
  { sky: ['#f58a8f', '#ffe0b5'], cloud: '#fff1e4', hills: ['#d99a62', '#bd7a48', '#995a35', '#744026'], path: ['#4f2816', '#ffeccb'], beast: ['#8fb0ff', '#4b74e0', '#26408f'], pit: ['#5a2d2a', '#3d1c1f', '#260f15'], tongue: ['#b32f5c', '#dd5580'], shell: 'rgba(255,214,150,.6)', props: [barrel, mast, anchor, barrel, mast], air: 'dust' },
  { sky: ['#c9713f', '#f7d9a2'], hills: ['#a9bbc6', '#8499a8', '#637a8b', '#465b6c'], path: ['#2f404e', '#ffd9a0'], beast: ['#ff9c8a', '#e2543f', '#8f2718'], pit: ['#33485a', '#223343', '#14212e'], tongue: ['#a83258', '#d95a7a'], shell: 'rgba(230,170,110,.62)', props: [cog, stack2, pipes, cog, stack2], air: 'smoke' },
  { sky: ['#160d30', '#80509f'], hills: ['#8a70b5', '#6b5299', '#503a7c', '#382560'], path: ['#221341', '#e9dfc4'], beast: ['#ffffff', '#dcd6f0', '#8d83b5'], pit: ['#1f4a3f', '#12302b', '#0a1d1c'], tongue: ['#6a2f8f', '#9552ba'], shell: 'rgba(190,255,200,.45)', props: [tomb, dead, pumpkin, manor, dead], air: 'wisp', stars: 'moon' },
  { sky: ['#4cc0f0', '#dff6ff'], cloud: '#ffffff', hills: ['#ffb8d4', '#ff93bd', '#f272a8', '#d4518c'], path: ['#a02f68', '#fff3c9'], beast: ['#8ff0c4', '#2fc78f', '#0f7a55'], pit: ['#4a2a86', '#321a63', '#1e0e42'], tongue: ['#d1336b', '#f26a94'], shell: 'rgba(255,240,170,.6)', props: [tent, lolly, wheel, tent, lolly], air: 'confetti' },
];

function sky(c, L, w, h, cy) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, L.sky[0]); g.addColorStop(0.72, L.sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
  if (L.stars) { const r = rng(4); c.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { c.globalAlpha = 0.3 + r() * 0.7; ell(c, r() * w, r() * h * 0.75, 0.7 + r() * 1.6); } c.globalAlpha = 1; if (L.stars === 'moon') { c.fillStyle = '#fff3c4'; ell(c, w * 0.8, h * 0.17, 40); c.fillStyle = '#ecd99a'; ell(c, w * 0.8 - 12, h * 0.17 - 8, 9, 7); ell(c, w * 0.8 + 14, h * 0.17 + 10, 11, 8); return; } c.fillStyle = '#7fc4ff'; ell(c, w * 0.84, h * 0.2, 34); c.save(); c.beginPath(); c.arc(w * 0.84, h * 0.2, 34, 0, TAU); c.clip(); c.fillStyle = '#6fce7c'; ell(c, w * 0.84 - 14, h * 0.2 - 8, 18, 13); ell(c, w * 0.84 + 16, h * 0.2 + 14, 15, 10); c.fillStyle = 'rgba(18,18,60,.35)'; ell(c, w * 0.84 + 24, h * 0.2 + 16, 34); c.restore(); return; }
  c.fillStyle = L.glow ? 'rgba(255,170,90,.1)' : 'rgba(255,255,255,.15)';
  for (let i = 0; i < 16; i += 2) { const a = i / 16 * TAU, q = a + TAU / 16, R = w + h; c.beginPath(); c.moveTo(w / 2, cy); c.lineTo(w / 2 + Math.cos(a) * R, cy + Math.sin(a) * R); c.lineTo(w / 2 + Math.cos(q) * R, cy + Math.sin(q) * R); c.fill(); }
  if (L.cloud) { c.fillStyle = L.cloud; for (const [x, y, k] of [[0.12, 0.16, 1], [0.86, 0.1, 1.2], [0.7, 0.3, 0.7]]) for (const [a, e, r] of [[0, 0, 24], [26, 6, 18], [-26, 7, 17]]) ell(c, x * w + a * k, y * h + e * k, r * k * 1.2, r * k * 0.8); }
}
const put = (c, f, x, y, s, flip) => { c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); f(c); c.restore(); };

export function backdrop(c, w, h, world) {
  const L = LOOK[world], r = rng(world + 11);
  sky(c, L, w, h, h * 0.42);
  const hill = (y, amp, ph, col, n, props, s) => {
    const f = x => h * y + Math.sin(x / w * n + ph) * amp, N = Math.max(4, Math.round(w / 120)) * (props ? 1 : 0);
    for (let i = 0; i < N; i++) { const x = (i + 0.2 + r() * 0.6) / N * w; put(c, L.props[Math.floor(r() * 5)], x, f(x) + 6, s * (0.85 + r() * 0.3), r() < 0.5); }
    c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, f(x)); c.lineTo(w, h); c.fill();
  };
  hill(0.6, 26, 0.6, L.hills[0], 7, true, 0.6); hill(0.71, 26, 2.4, L.hills[1], 5, true, 0.85); hill(0.83, 14, 4, L.hills[2], 6, true, 1); hill(0.93, 8, 1, L.hills[3], 9);
}

// Drifting weather in front of the backdrop, a fixed pool so it costs next to nothing.
const flecks = Array.from({ length: 22 }, (_, i) => { const r = rng(i + 50); return [r(), r(), 0.5 + r(), r() * TAU]; });
export function weather(c, w, h, t, world) {
  const k = LOOK[world].air;
  for (const [x, y, s, p] of flecks) {
    const up = 'bubble ember smoke wisp'.includes(k), v = { dust: 0, leaf: 26, bubble: 34, snow: 38, ember: 46, star: 0, smoke: 22, wisp: 18, confetti: 44 }[k] * s;
    let X = (x * w + (k === 'dust' ? t * 26 * s : Math.sin(t * 0.9 + p) * 22)) % w, Y = y * h + (up ? -v : v) * t; Y = ((Y % h) + h) % h;
    if (k === 'dust') { c.fillStyle = 'rgba(255,255,255,.4)'; ell(c, X, Y, 5 * s, 1.2); }
    else if (k === 'leaf') { c.fillStyle = s > 1 ? '#f5c542' : '#e9803a'; ell(c, X, Y, 6 * s, 3 * s, t * s + p); }
    else if (k === 'bubble') { c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 1.5; c.beginPath(); c.arc(X, Y, 5 * s, 0, TAU); c.stroke(); }
    else if (k === 'snow') { c.fillStyle = 'rgba(255,255,255,.95)'; ell(c, X, Y, 3 * s); }
    else if (k === 'smoke') { c.fillStyle = 'rgba(255,255,255,.22)'; ell(c, X, Y, 13 * s, 9 * s); }
    else if (k === 'wisp') { c.fillStyle = `rgba(160,255,190,${0.35 + 0.3 * Math.sin(t * 2 + p)})`; ell(c, X, Y, 4 * s); }
    else if (k === 'confetti') { c.fillStyle = ['#ffc21f', '#e8354f', '#3f5be8', '#27c9b5'][Math.floor(p) % 4]; ell(c, X, Y, 5 * s, 2.5 * s * Math.abs(Math.sin(t * 3 + p)) + 0.4, p); }
    else if (k === 'ember') { c.fillStyle = s > 1 ? '#ffd24a' : '#ff8a2b'; ell(c, X, Y, 2.4 * s); }
    else { c.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.sin(t * 2 + p)})`; ell(c, X, Y * 0.5, 1.8 * s); }
  }
}

// What each beast wears above its eyes, drawn once per side
const hats = [
  c => { for (const x of [-9, 3, 14]) line(c, '#0a7469', 5, x * 0.5, -14, [x, -34]); },
  c => put(c, shroom, 4, -14, 0.42),
  c => { shape(c, '#ff7f5c', -14, -10, [-10, -46, 26, -44], [18, -30, 22, -4]); line(c, '#d9552f', 3, -2, -14, [8, -36]); line(c, '#d9552f', 3, 8, -12, [18, -36]); },
  c => { shape(c, '#5b7fe0', -22, -14, [-16, -44, 6, -46], [22, -40, 22, -14]); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-26, -20, 52, 11, 6); c.fill(); ell(c, 6, -47, 9); },
  c => shape(c, '#ffb648', -14, -14, [-22, -46, 20, -56], [2, -38, 14, -14]),
  c => { line(c, '#3f8a26', 5, 0, -14, [2, -34, 12, -44]); c.fillStyle = '#ffd94a'; ell(c, 14, -47, 9); },
  c => { shape(c, '#2a1040', -32, -14, [-26, -34, -12, -30], [2, -58, 14, -30], [28, -34, 32, -14], [0, -24, -32, -14]); c.fillStyle = '#fff'; ell(c, 1, -33, 5); },
  c => { cog(c, -36, 20, '#ffb648'); line(c, '#4a2413', 6, -20, -14, [20, -14]); },
  c => { shape(c, '#4b2f7a', -26, -12, [0, -20, 26, -12], [12, -20], [16, -58], [-2, -40, -12, -20]); line(c, '#ff8a2b', 5, -12, -20, [12, -20]); },
  c => { shape(c, '#e8354f', -18, -12, [-20, -50, 26, -44], [6, -34, 16, -12]); c.fillStyle = '#ffc21f'; ell(c, 26, -42, 8); },
];

// o: look [x, y] to watch, danger 0..1, t seconds
export function beast(c, world, { look, danger: d = 0, t = 0 }) {
  const { beast: B, pit, tongue } = LOOK[world], T = LINE - 34, y1 = H + 30;
  c.fillStyle = 'rgba(42,10,40,.28)'; ell(c, W / 2, y1 + 8, W * 0.6, 13);
  c.fillStyle = B[2]; for (const x of [70, W - 70]) ell(c, x, y1 + 2, 48, 15);
  for (const s of [-1, 1]) { c.save(); c.translate(W / 2 + s * (W / 2 + 7), T - 18); c.scale(s, 1); hats[world](c); c.restore(); }
  const body = () => { c.beginPath(); c.moveTo(-26, T + 14); c.quadraticCurveTo(-26, T - 8, -12, T - 8); c.quadraticCurveTo(0, T - 8, 0, T + 6); c.lineTo(W, T + 6); c.quadraticCurveTo(W, T - 8, W + 12, T - 8); c.quadraticCurveTo(W + 26, T - 8, W + 26, T + 14); c.bezierCurveTo(W + 40, H * 0.6, W + 34, y1, W - 50, y1); c.lineTo(50, y1); c.bezierCurveTo(-34, y1, -40, H * 0.6, -26, T + 14); c.closePath(); };
  const g = c.createLinearGradient(-30, 0, W + 30, 0); g.addColorStop(0, B[0]); g.addColorStop(0.5, B[1]); g.addColorStop(1, B[2]);
  c.fillStyle = g; body(); c.fill();
  c.save(); body(); c.clip(); c.globalAlpha = 0.4; c.fillStyle = B[2];
  for (const [x, y, r] of [[-28, 210, 15], [-30, 330, 20], [6, 505, 16], [W + 12, 480, 18], [120, y1, 14], [240, y1 - 2, 18]]) ell(c, x, y, r);
  c.fillStyle = INK; for (const [x, y, r] of [[W + 28, 170, 14], [W + 32, 290, 20]]) ell(c, x, y, r); c.restore();
  c.beginPath(); c.moveTo(0, T + 2); c.lineTo(0, H - CORNER); c.arcTo(0, H, CORNER, H, CORNER); c.arcTo(W, H, W, H - CORNER, CORNER); c.lineTo(W, T + 2); c.closePath();
  const m = c.createLinearGradient(0, T, 0, H); m.addColorStop(0, pit[0]); m.addColorStop(0.3, pit[1]); m.addColorStop(1, pit[2]); c.fillStyle = m; c.fill();
  c.save(); c.clip(); c.fillStyle = tongue[0]; ell(c, W / 2, H + 22, 150, 46); c.fillStyle = tongue[1]; ell(c, W / 2 - 12, H + 24, 116, 36);
  for (const s of [0, 1]) { c.save(); if (s) { c.translate(W, 0); c.scale(-1, 1); } for (const y of [LINE - 11, LINE + 11]) shape(c, '#fff6e0', 0, y - 10, [13, y - 3, 17, y], [12, y + 5, 0, y + 10]); c.restore(); } c.restore();
  c.strokeStyle = d > 0.1 ? `rgba(255,70,110,${0.6 + 0.4 * Math.sin(t * 14)})` : 'rgba(255,255,255,.24)'; c.lineWidth = d > 0.1 ? 4 : 2; c.setLineDash([9, 9]); c.beginPath(); c.moveTo(22, LINE); c.lineTo(W - 22, LINE); c.stroke(); c.setLineDash([]);
  const bl = t % 4.3 > 4.17 ? 0.1 : 1;
  for (const x of [-7, W + 7]) {
    const y = T - 18; c.fillStyle = B[1]; ell(c, x, y + 4, 25, 27); c.fillStyle = '#fff'; ell(c, x, y, 19, 20 * bl);
    if (bl === 1) { const a = Math.atan2(look[1] - y, look[0] - x), X = x + Math.cos(a) * 8, Y = y + Math.sin(a) * 8; c.fillStyle = INK; ell(c, X, Y, d > 0.1 ? 6 : 10); c.fillStyle = '#fff'; ell(c, X - 3, Y - 4, 3); }
  }
}

export function bar(c, p) {
  const ux = Math.cos(p.a) * p.len, uy = Math.sin(p.a) * p.len;
  line(c, 'rgba(10,2,24,.5)', 16, p.x - ux + 3, p.y - uy + 4, [p.x + ux + 3, p.y + uy + 4]); line(c, '#e8963a', 16, p.x - ux, p.y - uy, [p.x + ux, p.y + uy]); line(c, '#ffd08a', 4, p.x - ux, p.y - uy - 3, [p.x + ux, p.y + uy - 3]);
  c.save(); c.translate(p.x, p.y); c.rotate(p.a * 2); cog(c, 0, 17, '#8499a8'); c.restore();
}
export function portal(c, x, y, t, i) {
  c.save(); c.translate(x, y);
  for (let k = 0; k < 4; k++) { c.rotate(t * (i ? -1 : 1) * 0.9 + k); c.fillStyle = (i ? ['#ff9d3a', '#ffc46b', '#fff0c9', '#5a2408'] : ['#7fffb0', '#38d98a', '#d9ffe6', '#0b4a30'])[k]; ell(c, 0, 0, 27 - k * 6, 23 - k * 5); }
  c.restore();
}
export function wind(c, t, gust) {
  if (Math.abs(gust) < 0.08) return;
  for (let i = 0; i < 12; i++) { const y = LINE + 20 + (i * 83) % 380, x = ((i * 97 + t * 620 * Math.sign(gust)) % (W + 80) + W + 80) % (W + 80) - 40; line(c, `rgba(255,255,255,${Math.abs(gust) * 0.4})`, 3, Math.max(6, x - 26), y, [Math.min(W - 6, Math.max(6, x + 26)), y]); }
}

export function peg(c, p, w, world) {
  c.fillStyle = 'rgba(10,2,24,.6)'; ell(c, p.x + 3, p.y + 4, p.r);
  if (p.bounce && world === 1) { c.fillStyle = '#e23b4e'; ell(c, p.x, p.y, p.r * w); c.fillStyle = '#fff'; for (const [x, y, s] of [[-0.35, -0.3, 0.26], [0.4, -0.1, 0.2], [-0.05, 0.45, 0.22]]) ell(c, p.x + x * p.r, p.y + y * p.r, p.r * s * w); return; }
  c.fillStyle = p.bounce ? '#ff2d6f' : LOOK[world].hills[0]; ell(c, p.x, p.y, p.r * w); c.fillStyle = p.bounce ? '#ffd42e' : LOOK[world].hills[2]; ell(c, p.x, p.y, p.r * 0.5 * w);
}

// ---- one world's stretch of the map. Later worlds sit above, so each ridge overlaps the ground behind it.
export function land(c, w, h, over, world, k, track, done, first) {
  const L = LOOK[world], r = rng(k * 97 + 5), n = 9, gap = (h - 30) / n;
  const ridge = (j, x) => over * 0.6 + j * gap + Math.sin(x / 190 + j * 2.3 + k) * 17 + Math.sin(x / 67 + j) * 5;
  for (let j = 0; j < n; j++) {
    const g = c.createLinearGradient(0, ridge(j, 0) - 20, 0, ridge(j, 0) + gap * 1.3), a = L.hills[j % 2], b = L.hills[1 + j % 2];
    g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, h + over); for (let x = 0; x <= w + 10; x += 10) c.lineTo(x, ridge(j, x)); c.lineTo(w, h + over); c.fill();
    line(c, 'rgba(255,255,255,.4)', 4, 0, ridge(j, 0) + 2, ...Array.from({ length: Math.ceil(w / 14) + 1 }, (_, i) => [i * 14, ridge(j, i * 14) + 2]));
    const N = Math.max(4, Math.round(w / 95)), used = [];
    for (let i = 0; i < N; i++) {
      const x = (i + r()) / N * w, y = ridge(j, x) + gap * (0.35 + r() * 0.6), s = 0.62 + r() * 0.4, f = L.props[Math.floor(r() * 5)], flip = r() < 0.5;
      if (Math.min(...[0, -40, -80].map(o => Math.abs(track(y + o) - x))) < 78 || y > h || used.some(u => Math.abs(u - x) < 58)) continue;
      used.push(x);
      c.fillStyle = 'rgba(42,10,40,.16)'; ell(c, x + 4, y + 1, 30 * s, 6 * s); put(c, f, x, y, s, flip);
    }
  }
  const road = (y0, y1) => { c.beginPath(); for (let y = y0; y >= y1; y -= 6) y === y0 ? c.moveTo(track(y), y) : c.lineTo(track(y), y); };
  const bottom = first ? h + over - 96 : h + over + 10; c.lineCap = c.lineJoin = 'round';
  road(bottom, 0); c.lineWidth = 46; c.strokeStyle = L.path[0]; c.stroke(); c.lineWidth = 35; c.strokeStyle = L.path[1]; c.globalAlpha = 0.6; c.stroke(); c.globalAlpha = 1;
  if (done < bottom) { road(bottom, Math.max(0, done)); c.strokeStyle = L.path[1]; c.stroke(); }
  road(bottom, 0); c.lineWidth = 5; c.strokeStyle = L.path[0]; c.setLineDash([1, 17]); c.globalAlpha = 0.55; c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
}
export function portrait(el, world) {
  const s = el.clientWidth * 2 || 260, c = el.getContext('2d'); el.width = el.height = s;
  const k = s / 620; c.translate(s / 2 - W / 2 * k, 24 * k); c.scale(k, k); beast(c, world, { look: [W / 2, H], t: 1 });
}
