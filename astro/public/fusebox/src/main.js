import * as THREE from 'three';
import { Gfx, lit, V3 } from './gfx.js';
import { Stage } from './stage.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Session, cleanName, cleanPlay } from './session.js';
import { initPhysics } from './phys.js';
import { runner } from './models.js';
import { $, Ui, hex } from './ui.js';
import { neutral } from './sim.js';
import { COLORS, MODES, RUNNERS, RUNNER_KEYS, TEAM_COLORS, TEAM_NAMES } from './data.js';
import { ARENAS, CAMPAIGN, GOALS } from './maps.js';
import { esc, pick, store } from './util.js';

const touch = matchMedia('(pointer: coarse)').matches, app = { set: { gfx: touch ? 'low' : 'high', sfx: 0.8, music: 0.5, shake: 1, range: 1, ...store.get('set', {}) }, play: cleanPlay({ mode: 'standing', map: 'any', size: 4, level: 1, ...store.get('play', {}) }), stars: store.get('stars', []), shots: {}, menu: true };
app.me = store.get('me', null) || [{ name: 'Runner ' + (10 + Math.floor(Math.random() * 90)), run: pick(RUNNER_KEYS), dev: touch ? 'touch' : 'keys1' }]; app.me = app.me.slice(0, 4).map(p => ({ name: cleanName(p.name), run: RUNNERS[p.run] ? p.run : 'vex', dev: p.dev || 'keys1' }));
app.unlocked = () => { let i = 0; while (i < CAMPAIGN.length - 1 && app.stars[i]) i++; return i; };
const audio = (app.audio = new Audio()), input = new Input(), ui = (app.ui = new Ui(app)); audio.levels({ sfx: app.set.sfx, music: app.set.music }); let gfx, stage, s = null, screen = 'title';
const saveMe = () => store.set('me', app.me), savePlay = () => store.set('play', app.play); saveMe();

// ---- sessions ----
const hooks = {
  match(w) { stage.match(w); stage.snap = true; app.ended = false; if (app.menu) return; ui.close(); screen = 'match'; $('hud').hidden = false; input.on = true; intro(w); },
  lobby() { if (!s || app.menu) return; ghostly(); screen = 'lobby'; $('hud').hidden = true; $('tags').hidden = true; input.on = false; ui.setup(s); }, roster() {}, status(t) { ui.status(t); }, left(n) { ui.feed(esc(n) + ' left'); },
  closed(why) { toMenu(); ui.message(why); }, move(code) { const old = s; old.leave(); begin(x => x.join(code).then(ok => { if (!ok) begin(y => y.quick({ ...app.play, mode: 'any', map: 'any', size: 6 })); })); },
  event(e) {
    stage.event(e, app.menu ? [] : s.slots()); if (app.menu) return; const w = s.world, [k, a, b, c] = e, nm = i => `<b style="--c:${ui.color(w, w.players[i])}">${esc(s.label(i))}</b>`;
    if (k === 'round' && a > 1) { intro(w); } if (k === 'go') ui.banner('Go', '', '#ffb02e', 0.7); if (k === 'die') { const by = b >= 0 && b !== a ? nm(b) + ' \u203a ' : ''; ui.feed(by + nm(a) + ({ fall: ' fell', train: ' hit by train', crush: ' crushed' }[c] || (b === a ? ' own bomb' : ''))); }
    if (k === 'win') ui.banner(a < 0 ? 'Draw' : w.md.teams ? TEAM_NAMES[a] : s.label(a), a < 0 ? '' : 'Round won', a < 0 ? '' : hex(w.md.teams ? TEAM_COLORS[a] : COLORS[a]), 3); if (k === 'exit') ui.banner('Exit open', '', '#7ddc8a', 1.6); if (k === 'zone') ui.banner('New zone', '', '', 1.1);
    if (k === 'end') { if (w.level && a === 0) { const i = w.cfg.stage; app.stars[i] = Math.max(app.stars[i] || 0, w.stars()); store.set('stars', app.stars); } app.endT = w.md.rounds ? 2.6 : 1.8; if (!w.md.rounds) ui.banner(w.level ? (a === 0 ? 'Clear' : 'Failed') : a < 0 ? 'Draw' : w.md.teams ? TEAM_NAMES[a] : s.label(a), w.level || a < 0 ? '' : 'Wins', a < 0 || w.level ? '' : hex(w.md.teams ? TEAM_COLORS[a] : COLORS[a]), 1.8); }
  },
};
function intro(w) { const lv = w.level; ui.banner(lv ? lv.name : w.md.rounds ? 'Round ' + w.round : w.md.name, lv ? GOALS[lv.goal] : w.md.rounds ? `${w.md.name}, ${ARENAS[w.cfg.map].name}` : ARENAS[w.cfg.map].name, '', 1.9); app.count = 3; }
function begin(f) { s?.leave(); app.menu = false; app.endT = 0; ui.title(false); ui.close(); $('tags').hidden = false; audio.mute = false; input.solo = app.me.length === 1; s = new Session(app.me, hooks); s.inputs = k => (screen === 'match' && $('modal').hidden ? input.read(app.me[k].dev) : neutral()); app.s = s; stage.menu = 0; return Promise.resolve(f(s)).catch(e => { console.error(e); toMenu(); ui.message('Could not connect'); }); }
function ghostly() { audio.filter(true); }
function toMenu() { s?.leave(); app.menu = true; screen = 'title'; app.endT = 0; input.on = false; $('hud').hidden = true; $('banner').hidden = true; $('tags').hidden = true; ui.status(''); ui.close(); s = app.s = new Session([], hooks); s.loop = true; audio.mute = true; stage.menu = 1; s.solo({ mode: pick(['standing', 'heist']), map: 'any', size: 6, level: 2, rounds: 1 }); ui.title(true); }

// ---- commands from the interface ----
app.go = (k, d = {}) => {
  audio.start(); const quick = { mode: 'any', map: 'any', size: 6, level: 1, rounds: 2 };
  ({
    quick: () => begin(x => x.quick(quick)), room: () => ui.room(), host: () => begin(x => x.host({ ...app.play })), joinCode: () => { const c = String(d.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length === 4) begin(async x => { if (!(await x.join(c)) && s === x) { const w = x.why; toMenu(); ui.message(w || 'Room not found'); } }); },
    local: () => { screen = 'setup'; if (app.play.mode === 'campaign') app.play.mode = 'standing'; ui.setup(null); }, campaign: () => { screen = 'campaign'; ui.campaign(); }, level: () => { const i = +d.i; if (screen === 'lobby') { s.setPlay({ stage: i }); return; } begin(x => x.solo({ ...app.play, mode: 'campaign', stage: i })); },
    start: () => { if (s && screen === 'lobby') s.start(); else begin(x => x.solo(app.play)); }, copy: () => { const l = `${location.origin}${location.pathname}?room=${s.code}`; navigator.clipboard?.writeText(l).then(() => { ui.status('Copied'); setTimeout(() => ui.status(''), 1200); }, () => ui.status(l)); }, swap: () => s.swap(),
    again: () => { app.endT = 0; s.start(); }, restart: () => s.start(), nextLevel: () => { app.endT = 0; s.start({ stage: s.world.cfg.stage + 1 }); }, lobby: () => s.toLobby(), leave: () => toMenu(), resume: () => pause(false),
    close: () => { if (screen === 'match') return app.ended ? ui.results(s) : pause(false); if (screen === 'lobby') return ui.setup(s); screen = 'title'; ui.close(); }, controls: () => ui.controls(), settings: () => ui.settings(), pick: () => ui.pick(+d.i), drop: () => { app.me.splice(+d.i, 1); saveMe(); ui.crew(); },
    add: () => { const used = app.me.map(p => p.dev), dev = ['keys1', 'keys2', 'pad0', 'pad1', 'pad2', 'pad3'].find(x => !used.includes(x)); app.me.push({ name: 'Player ' + (app.me.length + 1), run: RUNNER_KEYS.find(r => !app.me.some(p => p.run === r)) || 'vex', dev }); saveMe(); ui.crew(); },
  })[k]?.();
};
app.seg = (k, v) => {
  if (k.startsWith('run:')) { app.me[+k.slice(4)].run = v; saveMe(); ui.close(); ui.crew(); return; } if (k === 'gfx') { app.set.gfx = v; gfx.setQuality(v); store.set('set', app.set); if (s?.world) stage.arena.build(s.world); return ui.settings(); } if (k === 'range') { app.set.range = +v; stage.showRange = !!+v; store.set('set', app.set); return ui.settings(); } if (k === 'partners') { app.play.partners = +v; savePlay(); return ui.campaign(); }
  const val = { mode: v, map: v }[k] ?? (k === 'ghosts' ? !!+v : +v); if (screen === 'lobby') s.setPlay({ [k]: val }); else { app.play = cleanPlay({ ...app.play, [k]: val }); ui.setup(null); } if (screen !== 'lobby' || s.isHost) { app.play = cleanPlay({ ...app.play, [k]: val }); savePlay(); }
};
app.setName = (i, v) => { app.me[i].name = cleanName(v); saveMe(); ui.crew(); }; app.setDev = (i, v) => { const o = app.me.find(p => p.dev === v); if (o) o.dev = app.me[i].dev; app.me[i].dev = v; saveMe(); ui.crew(); }; app.setVol = (k, v) => { app.set[k] = v; store.set('set', app.set); if (k === 'shake') stage.shakeAmt = v; else audio.levels({ [k]: v }); };
function pause(on) { if (screen !== 'match' || app.ended) return; if (on) ui.pause(s); else ui.close(); s.paused = on; }
addEventListener('keydown', e => { if (e.code !== 'Escape') return; if (screen === 'match') $('modal').hidden ? pause(true) : app.go('close'); else if (screen !== 'lobby' && !$('modal').hidden) app.go('close'); }); $('bPause').onclick = () => pause(true); $('modal').addEventListener('pointerdown', e => { if (e.target === $('modal') && screen !== 'lobby' && !app.ended) app.go('close'); }); addEventListener('pointerdown', () => audio.start()); addEventListener('keydown', () => audio.start());

// Runner portraits for the menus, drawn once with the game's own renderer.
function portraits() {
  const n = 220, m = 190, r = gfx.r, rt = new THREE.WebGLRenderTarget(n, m, { samples: 4 }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, n / m, 0.1, 20), buf = new Uint8Array(n * m * 4), cv = document.createElement('canvas'); cv.width = n; cv.height = m; cam.position.set(1.0, 1.05, 2.5); cam.lookAt(0, 0.6, 0); const L = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); sc.add(l); }; L(0xffe0b0, 3.2, 2, 3, 3); L(0x5fb8ff, 3.5, -3, 1.5, -1); L(0xff5a2a, 2, 3, 0.5, -2); sc.environment = gfx.scene.environment; r.setClearColor(0x101318, 1);
  RUNNER_KEYS.forEach((k, i) => { const g = runner(k), mat = lit({ tint: new THREE.Color(COLORS[i]) }), root = new THREE.Group(), add = (q, x, y, rx = 0) => { const o = new THREE.Mesh(q, mat); o.position.set(x, y, 0); o.rotation.x = rx; root.add(o); }; add(g.body, 0, 0.29); add(g.head, 0, 0.62); add(g.arm, -g.shoulder, 0.56, 0.35); add(g.arm, g.shoulder, 0.56, -0.5); add(g.leg, -0.09, 0.285, -0.18); add(g.leg, 0.09, 0.285, 0.2); root.rotation.y = 0.15; root.scale.setScalar(1.15); root.position.x = 0; sc.add(root); r.setRenderTarget(rt); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, n, m, buf); sc.remove(root); const x = cv.getContext('2d'), im = x.createImageData(n, m); for (let y = 0; y < m; y++) for (let a = 0; a < n; a++) { const p = ((m - 1 - y) * n + a) * 4, q = (y * n + a) * 4; for (let c = 0; c < 3; c++) im.data[q + c] = 255 * Math.pow(buf[p + c] / 255, 1 / 2.2); im.data[q + 3] = 255; } x.putImageData(im, 0, 0); app.shots[k] = cv.toDataURL('image/jpeg', 0.88); }); r.setRenderTarget(null); rt.dispose();
}

// ---- loop ----
let last = 0; function frame(now) { requestAnimationFrame(frame); const ms = now - last; last = now; if (ms < 0 || ms > 1000) return; app.step(Math.min(ms / 1000, 0.1)); if (!app.step0 && document.visibilityState === 'visible' && !document.hidden && !app.noAdapt) gfx.adapt(ms); }
let lastStep = performance.now();
app.step = (dt, draw = true) => {
  lastStep = performance.now();
  input.poll(); s?.update(dt); const w = s?.world, mine = s ? s.slots() : [];
  if (w) {
    if (s.loop && w.phase === 'end' && w.phaseT < 6) s.solo(s.play); if (s.paused && !s.room) dt = 0; stage.showRange = !!app.set.range && !app.menu; stage.frame(dt, s.world, s.pose, mine); stage.camera(Math.max(dt, 0.001), mine); audio.song(s.world.lay.theme, s.world.md.rounds && s.world.time > s.world.md.time - 8 ? 1 : 0); audio.filter(app.menu || !$('modal').hidden);
    if (!app.menu) { ui.hud(s, s.world, dt, stage); if (w.phase === 'ready') { const c = Math.ceil(w.phaseT); if (c !== app.count && c > 0 && c < 3) { app.count = c; ui.banner(String(c), '', '', 0.9); audio.play('tick'); } } if (app.endT > 0 && (app.endT -= dt) <= 0) { app.ended = true; ui.results(s); } }
  } if (draw) gfx.render(Math.max(dt, 1e-4));
};
// A tab in the background gets no frames, but others may be playing in this host's match. Worker timers keep running there.
try { const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' })); new Worker(url).onmessage = () => { const d = performance.now() - lastStep; if (s?.room && !app.menu && d > 120) for (let t = Math.min(d, 1000); t > 0; t -= 50) app.step(Math.min(t, 50) / 1000, false); }; } catch { /* the match then pauses in the background */ }
// A fast tap must survive until one simulated tick has read it.
{ const u = Session.prototype.update; Session.prototype.update = function (dt) { const t = this.tick; u.call(this, dt); if (this.tick !== t || !this.world) input.endTick(); }; }
(async () => {
  try {
    await initPhysics(); gfx = app.gfx = new Gfx($('view'), app.set.gfx); await Promise.race([document.fonts?.load('800 92px Saira'), new Promise(r => setTimeout(r, 1500))]).catch(() => {}); stage = app.stage = new Stage(gfx, audio); stage.shakeAmt = app.set.shake; input.bindTouch($('stick'), $('tB'), $('tA')); if (touch) { $('touch').hidden = false; document.body.classList.add('touching'); }
    toMenu(); portraits(); ui.crew(); const room = new URLSearchParams(location.search).get('room'); if (room) { history.replaceState(null, '', location.pathname + (location.search.includes('local') ? '?local' : '') + (location.search.includes('dev') ? (location.search.includes('local') ? '&' : '?') + 'dev' : '')); app.go('joinCode', { code: room }); } if (new URLSearchParams(location.search).has('dev')) { window.__fb = app; app.input = input; app.V3 = V3; app.MODES = MODES; } requestAnimationFrame(t => { last = t; frame(t); });
  } catch (e) { console.error(e); ui.status('This browser cannot run the game (WebGL 2 needed)'); }
})();
