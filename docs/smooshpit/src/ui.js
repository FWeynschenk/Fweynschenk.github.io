import { icon } from './draw.js';
import { S } from './save.js';
import { sfx } from './audio.js';
export const $ = s => document.querySelector(s);

const P = {
  coin: '<circle cx="12" cy="12" r="10" fill="#d98b12"/><circle cx="12" cy="11" r="9.4" fill="#ffc21f"/><circle cx="12" cy="11" r="6.4" fill="none" stroke="#d98b12" stroke-width="1.8"/><path d="M12 6.8l1.300 2.700 3 .4-2.200 2.100.500 3L12 13.600 9.400 15l.500-3-2.200-2.100 3-.4z" fill="#d98b12"/>',
  heart: '<path d="M12 21C5 15.5 2 12 2 8a5.3 5.3 0 0 1 10-2.4A5.3 5.3 0 0 1 22 8c0 4-3 7.500-10 13z"/>',
  gear: '<path fill-rule="evenodd" d="M10 2h4l.6 3 1.900.8 2.600-1.700 2.800 2.800-1.700 2.600.8 1.900 3 .6v4l-3 .6-.8 1.900 1.700 2.600-2.800 2.800-2.600-1.700-1.900.8-.6 3h-4l-.6-3-1.900-.8-2.600 1.700-2.800-2.800 1.700-2.600-.8-1.900-3-.6v-4l3-.6.8-1.900-1.700-2.600 2.800-2.800 2.600 1.700 1.900-.8zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z" transform="translate(1.200 1.200) scale(.9)"/>',
  x: '<path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="3.600" stroke-linecap="round" fill="none"/>',
  video: '<path fill-rule="evenodd" d="M5 4h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zm5 4v8l6.500-4z"/>',
  pop: '<path d="M12 1l2.500 6 6-2.500L18 10l5 2-5 2 2.500 5.500-6-2.500L12 23l-2.500-6-6 2.500L6 14l-5-2 5-2-2.500-5.500 6 2.500z"/>',
  grow: '<path d="M12 2l9 10h-5v9H8v-9H3z"/>',
  shake: '<rect x="7" y="4" width="10" height="16" rx="3"/><path d="M4 7v10M1.500 9.500v5M20 7v10M22.500 9.500v5" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>',
  gift: '<path d="M3 8h8v4H3zM13 8h8v4h-8zM4 14h7v7H4zM13 14h7v7h-7zM12 7C8 7 6 5.500 6.500 3.500S10.500 2 12 6c1.500-4 5-4.500 5.500-2.500S16 7 12 7z"/>',
  flag: '<path d="M4 2h2.500v20H4zM8 3h13l-3.500 5L21 13H8z"/>',
  pig: '<path fill-rule="evenodd" d="M4 11c0-4 4-6 8-6 1.500 0 2.800.2 4 .8L19 4v3.800c.9.8 1.500 1.700 1.800 2.700H23v5h-2.600a8 8 0 0 1-2.400 2.500V21h-3.500v-1.600h-4V21H7v-3.200C5 16.500 4 14 4 11zm5-3.500h5V9H9zM17 11a1.200 1.200 0 1 0 .1 0zM1 9l3 1v2C2 12 1 11 1 9z"/>',
  bag: '<path fill-rule="evenodd" d="M7 8V7a5 5 0 0 1 10 0v1h4l-1.500 14h-15L3 8zm2.500 0h5V7a2.500 2.500 0 0 0-5 0z"/>',
  hat: '<path d="M2 18c3 1.500 17 1.500 20 0l-1 3H3zM5 16l-1-10 5 4 3-7 3 7 5-4-1 10c-3 1-11 1-14 0z"/>',
  loop: '<path d="M7 7c-3 0-5 2.200-5 5s2 5 5 5c4 0 6-10 10-10 3 0 5 2.200 5 5s-2 5-5 5c-4 0-6-10-10-10z" fill="none" stroke="currentColor" stroke-width="3.200"/>',
  star: '<path d="M12 1.500l3.200 6.700 7.300 1-5.300 5.100 1.300 7.300L12 18l-6.500 3.600 1.300-7.300L1.500 9.200l7.300-1z"/>',
  check: '<path d="M4 13l5.500 5.500L20 6.500" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  chest: '<path d="M3 11V9a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v2z"/><path fill-rule="evenodd" d="M3 12.500h6V15h6v-2.500h6V20H3zM10.500 11h3v3h-3z"/>',
  map: '<path d="M3 5l6-2v16l-6 2zM10.500 3l4 2v16l-4-2zM16 5l5-2v16l-5 2z"/>',
  lock: '<path d="M6 10V8a6 6 0 0 1 12 0v2h1.500v11h-15V10zm3 0h6V8a3 3 0 0 0-6 0z"/>',
  target: '<path fill-rule="evenodd" d="M12 1.500l3.200 6.700 7.300 1-5.300 5.100 1.300 7.300L12 18l-6.500 3.600 1.300-7.300L1.500 9.200l7.300-1z" fill="#ffab00"/>',
  egg: '<path d="M12 2c4 0 7 6.500 7 11.500A6.800 6.800 0 0 1 12 21a6.800 6.800 0 0 1-7-7.500C5 8.500 8 2 12 2z"/>',
  rock: '<path d="M7 4l8-1 6 7-2 9-9 2-7-6 1-7z"/>',
  clock: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 .1 0zm-1.500 4h3v5.500l4 2.500-1.500 2.500-5.500-3.300z"/>',
  bomb: '<circle cx="10.500" cy="14" r="8"/><path d="M15 8l3-4 4 1" stroke="currentColor" stroke-width="2.600" fill="none"/>',
  two: '<circle cx="7.500" cy="12" r="6"/><circle cx="17" cy="12" r="5.500"/>',
  pest: '<path fill-rule="evenodd" d="M12 1l2 3 3.500-1.500.5 3.700 3.700.8L20 10.300 23 12.500l-3 2 1.200 3.500-3.700.3-.8 3.700-3.200-1.800L11 23l-1.700-3.200L5.700 21l-.4-3.700L1.500 16.500 3.500 13 1 10.500 4.400 9 4 5.300l3.700.2L9 2zM7 9.500l4 2-3.500 2zM17 9.500l-4 2 3.500 2zM8 16.500h8l-4 2.500z"/>',
  noad: '<path d="M3 5h18v12H3zM8 19h8v2.500H8z"/><path d="M4 21L20 2" stroke="#ff2d6f" stroke-width="3" stroke-linecap="round"/>',
};
export const ico = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
export const face = (t, skin = '') => `<canvas data-j="${t}" data-s="${skin}"></canvas>`;
// Picture for a goal: a jelly size, or one of the named kinds
export const goalPic = t => typeof t === 'number' ? face(t) : { egg: face(-1), rock: face(-2), boss: face(-3), free: ico('lock'), score: ico('target') }[t];
export const hydrate = root => root.querySelectorAll('canvas[data-j]').forEach(c => icon(c, +c.dataset.j, c.dataset.s || S.skin));

// Opens a dialog and resolves with the data-r value of the button pressed, or null when closed.
export const stack = [];
export function open(title, html, { close = true, still = false, top = 0, setup } = {}) {
  return new Promise(done => {
    const d = document.createElement('dialog');
    if (still) d.className = 'still';
    d.setAttribute('aria-label', title);
    d.innerHTML = `<header><h2 tabindex="-1" autofocus>${title}</h2>${close ? `<button class="x" data-r="" aria-label="Close">${ico('x')}</button>` : ''}</header><div class="body">${html}</div>`;
    document.body.append(d); stack.push(d);
    const end = r => { if (!d.isConnected) return; open.top = d.querySelector('.body').scrollTop; clearInterval(d.timer); stack.splice(stack.indexOf(d), 1); d.remove(); done(r || null); };
    d.addEventListener('cancel', e => { e.preventDefault(); if (close) end(null); });
    d.addEventListener('close', () => { if (d.isConnected) d.showModal(); });   // a second Escape force-closes; keep must-answer dialogs up
    d.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b && !b.disabled) { sfx.tap(); end(b.dataset.r); } });
    d.showModal(); hydrate(d);
    d.querySelector('.body').scrollTop = top;
    setup?.(d, end);
  });
}
let tt;
export function toast(s) { const t = $('#toast'); t.textContent = s; t.hidden = false; if (t.showPopover) { t.popover = 'manual'; try { t.hidePopover(); t.showPopover(); } catch {} } clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 2400); }
export const span = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h >= 48 ? `${Math.floor(h / 24)} days` : h ? `${h}h ${m}m` : `${m}:${String(s % 60).padStart(2, '0')}`; };
export const num = n => Math.floor(n).toLocaleString('en');
