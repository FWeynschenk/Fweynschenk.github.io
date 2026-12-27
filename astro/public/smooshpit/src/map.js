// The road through the worlds: a native scroller with painted ground and one button per level.
import { S } from './save.js';
import { MILES, MODES } from './data.js';
import { WORLDS, SIZE } from './worlds.js';
import { worldOf, hardness, modeOf } from './levels.js';
import { land, beast } from './scenery.js';
import { W, H } from './sim.js';
import { $, ico, face, hydrate } from './ui.js';

const TALL = 1420, OVER = 70, FOOT = 210, HEAD = 60, root = $('#map');
let seenBy, at = 1, total = 0, wide = 0;

// Level n sits x (0..1 of the column) across and up px above the map's foot. Fractions lie on the road.
const nodeX = n => (n - 1) % SIZE === SIZE - 1 ? 0.5 : 0.5 + 0.25 * Math.sin(n * 1.22 + 0.5);
const nodeUp = n => { const k = Math.floor((n - 1) / SIZE); return k * TALL + 150 + (n - 1 - k * SIZE) * 112; };
function roadX(n) { const i = Math.floor(n), f = n - i, [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(j => nodeX(Math.max(1, j))); return b + f / 2 * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
function levelAt(up) { let n = Math.max(1, Math.floor(up / TALL) * SIZE); while (nodeUp(n + 1) < up) n++; return n + Math.max(0, Math.min(1, (up - nodeUp(n)) / (nodeUp(n + 1) - nodeUp(n)))); }
const upAt = n => { const i = Math.floor(n); return nodeUp(i) + (n - i) * (nodeUp(i + 1) - nodeUp(i)); };
const col = () => Math.min(root.clientWidth, 520);
const px = x => root.clientWidth / 2 + (x - 0.5) * col();
const top = up => total - FOOT - up;

export const nextMile = n => Math.ceil(n / 5) * 5;
export const mileOpen = n => S.level > n && !S.miles.includes(n);
export const starsIn = k => Array.from({ length: SIZE }, (_, i) => S.stars[k * SIZE + i + 1] || 0).reduce((a, b) => a + b);

function paint(cv, k) {
  const w = root.clientWidth, d = Math.min(w > 800 ? 1 : 2, devicePixelRatio || 1), h = TALL + OVER, c = cv.getContext('2d');
  cv.width = w * d; cv.height = h * d; c.scale(d, d);
  const up = y => (k + 1) * TALL + OVER - y, track = y => px(roadX(levelAt(up(y))));
  land(c, w, TALL, OVER, worldOf(k * SIZE + 1), k, track, (k + 1) * TALL + OVER - upAt(at), !k);
  // The world's beast waits at its tenth level.
  const s = 0.36, y = up(0) - nodeUp((k + 1) * SIZE) + 34;
  c.save(); c.translate(w / 2 - W / 2 * s, y - (H + 30) * s); c.scale(s, s); beast(c, worldOf(k * SIZE + 1), { look: [W / 2, H * 2], t: 1 }); c.restore();
}

export function build(level = S.level) {
  at = level; wide = root.clientWidth;
  const worlds = Math.max(WORLDS.length, Math.floor((S.level - 1) / SIZE) + 2), keep = root.scrollTop;
  total = worlds * TALL + FOOT + HEAD;
  let html = '';
  for (let k = worlds - 1; k >= 0; k--) html += `<canvas data-k="${k}" style="top:${top((k + 1) * TALL + OVER)}px;height:${TALL + OVER}px"></canvas>`;
  for (let k = 0; k < worlds; k++) {
    const w = WORLDS[worldOf(k * SIZE + 1)], open = S.level > k * SIZE;
    html += `<div class="sign" style="top:${top(k * TALL + 62)}px;left:${px(0.5)}px"><b>${w.name}</b><span>${open ? `${starsIn(k)} of ${SIZE * 3} ${ico('star')}` : `${ico('lock')} Level ${k * SIZE + 1}`}</span></div>`;
    for (let i = 1; i <= SIZE; i++) {
      const n = k * SIZE + i, cls = n < S.level ? 'done' : n === S.level ? 'now' : 'shut', st = S.stars[n] || 0;
      html += `<button class="node ${cls} h${hardness(n)}" data-n="${n}" aria-label="Level ${n}, ${MODES[modeOf(n)][0]}${cls === 'shut' ? ', locked' : cls === 'done' ? `, ${st} of 3 stars` : ''}" style="left:${px(nodeX(n))}px;top:${top(nodeUp(n))}px">${n}${cls === 'done' && st ? `<i>${[1, 2, 3].map(q => ico('star', q <= st ? '' : 'off')).join('')}</i>` : ''}${MODES[modeOf(n)][1] ? `<em>${ico(MODES[modeOf(n)][1])}</em>` : ''}</button>`;
      if (i % 5 === 0) {
        const side = i === SIZE ? 0.3 : nodeX(n) < 0.5 ? 0.3 : -0.3, got = S.miles.includes(n), rdy = mileOpen(n);
        html += `<button class="gift ${i === SIZE ? 'big' : ''} ${got ? 'got' : rdy ? 'ready' : ''}" data-g="${n}" aria-label="Gift for level ${n}${got ? ', taken' : ''}" style="left:${px(nodeX(n) + side)}px;top:${top(nodeUp(n))}px">${ico(got ? 'check' : i === SIZE ? 'chest' : 'gift')}</button>`;
      }
    }
  }
  html += `<div id="me">${face(4)}</div>`;
  root.innerHTML = `<div id="land" style="height:${total}px">${html}</div>`;
  hydrate(root); place(at); root.scrollTop = keep;
  // Only the worlds near the screen hold pixels.
  seenBy?.disconnect();
  seenBy = new IntersectionObserver(es => { for (const e of es) { const cv = e.target; if (e.isIntersecting && cv.dataset.on !== '1') { cv.dataset.on = '1'; paint(cv, +cv.dataset.k); } else if (!e.isIntersecting && cv.dataset.on === '1') { cv.dataset.on = ''; cv.width = cv.height = 0; } } }, { root, rootMargin: '500px 0px' });
  root.querySelectorAll('canvas[data-k]').forEach(c => seenBy.observe(c));
}
function place(n, lift = 0) { const me = $('#me'); me.style.transform = `translate(${px(roadX(n))}px, ${top(upAt(n)) - 34 - lift}px)`; }
export const focus = (n = at) => { root.scrollTop = top(upAt(n)) - root.clientHeight * 0.52; };
export const resized = () => { if (root.clientWidth !== wide) { build(at); focus(); } };

// Hop from the level just won to the next one.
export function hop(to) {
  const from = at, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, len = calm ? 1 : 900;
  return new Promise(done => {
    const t0 = performance.now(), tick = t => {
      const f = Math.min(1, Math.max(0, (t - t0) / len)), e = f * f * (3 - 2 * f), n = from + (to - from) * e;
      place(n, Math.abs(Math.sin(f * Math.PI * 3)) * 26); focus(n);
      f < 1 ? requestAnimationFrame(tick) : (build(to), done());
    };
    requestAnimationFrame(tick);
  });
}
