import { Gfx } from './gfx.js';
import { Stage } from './stage.js';
import { Studio } from './studio.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Ui } from './ui.js';
import { Session, cleanName, cleanPlay } from './session.js';
import { HEROES, HERO_KEYS, LEVELS, MISSIONS, TEAMS } from './data.js';
import { MAP_KEYS, mapName } from './maps.js';
import { clamp, pick } from './util.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem('tektonika.' + k) || '{}') }; } catch { return d; } }, store = (k, v) => { try { localStorage.setItem('tektonika.' + k, JSON.stringify(v)); } catch { /* private window */ } };
const app = { s: null, set: load('set', { gfx: 'high', sfx: 0.8, music: 0.5, shake: 1 }), me: load('me', { name: 'Player ' + (10 + Math.floor(Math.random() * 90)), hero: pick(HERO_KEYS) }), play: cleanPlay(load('play', { map: 'any', size: [3, 3], level: 1 })), prog: load('prog', { tips: 0 }), audio: new Audio() }; if (!HEROES[app.me.hero]) app.me.hero = 'rivet'; app.play.mods = {}; app.play.mission = -1; app.play.watch = false;
const audio = app.audio, input = (app.input = new Input(load('keys', {}))), ui = new Ui(app); let gfx, stage, studio;
app.save = () => { store('set', app.set); store('me', app.me); store('play', { map: app.play.map, size: app.play.size, level: app.play.level }); store('prog', app.prog); store('keys', input.keys); };
app.setName = n => { app.me.name = cleanName(n); app.save(); }; app.hero = () => app.s?.world?.heroes[app.s.slot]; app.keys = () => (ui.screen ? 0 : input.read());
const status = t => { $('status').textContent = t || ''; };

// ---- session ----
const hooks = {
  match(w) { status(''); ui.hide(); ui.hudOff(); stage.load(w); app.ended = false; app.count = 9; input.on = true; audio.play('go'); const p = w.heroes[app.s.slot]; ui.banner(mapName(w.map.key), p ? `Your team: ${TEAMS[p.team].name}` : '', p ? p.team : '', 3); },
  lobby() { status(''); input.on = false; ui.hudOff(); studio.show(app.me.hero); ui.show('lobby'); }, roster() {}, status, left(n) { if (app.s?.world) ui.banner(n + ' left', '', '', 2); }, closed(why) { leave(); ui.show('online'); status(why); setTimeout(() => status(''), 2600); }, move(code) { leave(); join(code); },
  event(e) { const s = app.s, w = s?.world; if (!w) return; stage.event(e, s.slot); const me = w.heroes[s.slot], own = t => me && me.team === t;
    if (e.k === 'kill') { ui.feed(s, e); if (e.s >= 0 && e.s === s.slot && e.n > 2) ui.banner(e.n + ' in a row', '', me.team, 1.6); if (e.i === s.slot) { setTimeout(() => { if (app.s === s && !me.alive && !ui.screen && w.phase === 'play' && !app.noShop) ui.show('shop'); }, 900); } }
    if (e.k === 'fall') { const b = w.builds[e.b]; if (b.kind === 'turret') ui.banner(TEAMS[b.team].name + ' lost a turret', '', 1 - b.team, 2.4); } if (e.k === 'press') ui.banner('Press active', 'Stand on the centre platform', 2, 3); if (e.k === 'titan') ui.banner('Titan for ' + TEAMS[e.team].name, w.map.lanes > 1 ? (e.lane ? 'Lower lane' : 'Upper lane') : '', e.team, 3);
    if (e.k === 'end') { audio.play(own(e.team) || !me ? 'win' : 'lose'); if (ui.screen) ui.hide(); ui.banner(TEAMS[e.team].name + ' wins', '', e.team, 5, false); app.endT = 4.6; if (app.prog.tips < 3) { app.prog.tips++; app.save(); } } },
};
function session() { app.s?.leave(); app.ended = false; return (app.s = new Session(app.me, hooks), (app.s.inputs = app.keys), app.s); }
function leave() { app.s?.leave(); app.s = null; input.on = false; status(''); ui.hudOff(); stage.cv.getContext('2d').clearRect(0, 0, 9999, 9999); gfx.theme('day'); studio.show(app.me.hero); audio.filter(false); }
async function online(f) { const s = session(); try { await f(s); if (app.s === s && s.phase === 'idle' && !s.isHost) { const why = s.why || 'Room not found'; leave(); ui.show('online'); status(why); setTimeout(() => status(''), 2600); } } catch (e) { console.error(e); if (app.s !== s) return; leave(); ui.show('online'); status('No connection'); setTimeout(() => status(''), 2600); } }
const join = code => { ui.hide(); return online(s => s.join(code)); };
app.solo = play => session().solo(play);

// ---- menu actions ----
app.go = (k, d) => {
  if (k === 'esc') return ui.back(); const s = app.s;
  switch (k) {
    case 'title': case 'setup': case 'missions': case 'online': case 'controls': case 'settings': return ui.show(k); case 'prev': return s?.world || s?.phase === 'lobby' || ui.prev ? ui.show(ui.prev) : ui.show('title');
    case 'start': app.save(); return app.solo({ ...app.play }); case 'mission': { const i = +d.i, m = MISSIONS[i]; app.save(); return app.solo({ map: m.map, size: m.size, level: m.level, mods: { ...m.mods }, mission: i }); } case 'again': return app.solo(s.play);
    case 'quick': app.save(); ui.hide(); return online(s => s.quick({ map: 'any', size: [3, 3], level: app.play.level })); case 'host': app.save(); ui.hide(); return online(s => s.host({ map: app.play.map, size: [3, 3], level: app.play.level })); case 'joinCode': { const c = (d.code || $('code')?.value || '').toUpperCase(); if (c.length === 4) { app.save(); return join(c); } return audio.play('no'); }
    case 'lobbyStart': return s.start(); case 'swap': return s.swap(); case 'toLobby': return s.toLobby(); case 'copy': { const u = new URL(location.pathname, location.href); u.searchParams.set('room', s.code); if (Q.has('local')) u.searchParams.set('local', ''); return navigator.clipboard?.writeText(u.href).then(() => { app.copied = true; if (ui.screen === 'lobby') ui.show('lobby'); setTimeout(() => { app.copied = false; if (ui.screen === 'lobby') ui.show('lobby'); }, 1800); }, () => {}); }
    case 'bind': ui.wait = d.k; return ui.show('controls'); case 'resetKeys': input.reset(); app.save(); return ui.show('controls'); case 'buy': { const p = app.hero(), n = +d.n, was = p?.up[n]; const ok = s.buy(n); if (s.isHost && !ok) audio.play('no'); return was; }
    case 'resume': case 'close': ui.hide(); ui.sig = ''; if (s) { s.paused = false; input.down.clear(); input.tap = 0; } return; case 'menu': case 'leave': { const m = s?.play?.mission >= 0, r = !!s?.room; leave(); return ui.show(k === 'leave' && !r ? (m ? 'missions' : 'setup') : r ? 'online' : 'title'); }
  }
};
const cycle = (l, v, d) => l[(l.indexOf(v) + d + l.length) % l.length], SIZES = ['1,1', '2,2', '3,3', '1,2', '2,3', '2,1', '3,2'];
app.change = (k, d) => {
  const s = app.s, lob = s?.phase === 'lobby' && !s.world; if (k === 'hero') { app.me.hero = cycle(HERO_KEYS, app.me.hero, d); studio.show(app.me.hero); if (lob) s.setMe(app.me); } if (k === 'map') { app.play.map = cycle(['any', ...MAP_KEYS], lob ? s.play.map : app.play.map, d); if (lob) s.setPlay({ map: app.play.map }); } if (k === 'level') { app.play.level = cycle([0, 1, 2, 3], lob ? s.play.level : app.play.level, d); if (lob) s.setPlay({ level: app.play.level }); } if (k === 'size') app.play.size = cycle(SIZES, app.play.size.join(), d).split(',').map(Number);
  if (k === 'gfx') { app.set.gfx = cycle(['low', 'medium', 'high'], app.set.gfx, d); gfx.quality(app.set.gfx); } if (k === 'sfx' || k === 'music') { app.set[k] = clamp(Math.round((app.set[k] + d * 0.1) * 10) / 10, 0, 1); audio.levels({ [k]: app.set[k] }); } if (k === 'shake') { app.set.shake = clamp(Math.round((app.set.shake + d * 0.25) * 4) / 4, 0, 1); stage.shakeAmt = app.set.shake; } app.save(); if (ui.screen) ui.show(ui.screen);
};
input.press = a => { if (a === 'shop' && !ui.screen && app.s?.world && app.hero()) { if (app.s.world.canShop(app.hero())) { ui.sig = ''; ui.show('shop'); audio.play('move'); return true; } else audio.play('no'); } };
addEventListener('keydown', e => { audio.start(); if (e.code !== 'Escape' || ui.screen || !app.s?.world || app.ended) return; e.preventDefault(); e.stopImmediatePropagation(); if (!app.s.room) app.s.paused = true; ui.show('pause'); }, true); addEventListener('pointerdown', () => audio.start());
function results() { const s = app.s, w = s.world, m = MISSIONS[s.play.mission]; let n = 0; if (m && w.winner === 0) { const min = w.t / 60, hp = w.cores[0].hp / w.cores[0].max; n = m.stars ? 1 + (min < m.stars[0]) + (min < m.stars[1]) : 1 + (hp > 0.4) + (hp > 0.75); app.prog[s.play.mission] = Math.max(app.prog[s.play.mission] || 0, n); app.save(); } app.ended = true; ui.show('results', { team: w.winner, stars: n }); }

// ---- loop ----
let last = 0, lastStep = performance.now();
app.step = (dt, draw = true) => {
  lastStep = performance.now(); const s = app.s; s?.update(dt); const w = s?.world;
  if (w) {
    const p = w.heroes[s.slot], paused = s.paused && !s.room; if (ui.screen === 'shop' && p && !w.canShop(p)) app.go('close'); const o = { me: s.slot, pos: s.pos, hide: app.ended, spectate: p ? null : watch(w, dt), zoom: app.zoom }; if (!paused || app.step0) stage.frame(dt, w, o); if (draw) { stage.draw(paused ? 1e-5 : dt); stage.overlay(dt, w, o, s.label); } app.ended ? ($('hud').hidden = true) : ui.hud(s, dt);
    if (w.phase === 'ready') { const c = Math.ceil(w.phaseT); if (c !== app.count && c > 0 && c < 4) { app.count = c; audio.play('count'); } } let heat = 1; if (p) for (const q of w.heroes) if (q.alive && q.team !== p.team && Math.hypot(q.x - p.x, q.y - p.y) < 14) heat = 2; for (const c of w.cores) if (c.open || c.hp < c.max * 0.6) heat = Math.max(heat, 2 + (c.hp < c.max * 0.5 ? 1 : 0)); audio.song(w.phase === 'end' ? 0 : heat); audio.filter(paused || (p && !p.alive)); if (app.endT > 0 && (app.endT -= dt) <= 0) results();
  } else { audio.song(0); audio.filter(false); if (draw) studio.frame(Math.max(dt, 1e-4)); }
};
let wx = null; function watch(w, dt) { let best = null, bs = -1; for (const p of w.heroes) if (p.alive) { let n = p === wx ? 0.7 : 0; for (const q of w.heroes) if (q !== p && q.alive && Math.hypot(q.x - p.x, q.y - p.y) < 13) n += q.team === p.team ? 0.5 : 1; if (n > bs) { bs = n; best = p; } } wx = best; return best ? { x: best.x, y: best.y + 3 } : { x: w.map.w / 2, y: 8 }; }
function frame(now) { requestAnimationFrame(frame); const ms = now - last; last = now; if (ms <= 0) return; if (ms > 1000) return; app.step(Math.min(ms / 1000, 0.1)); if (!app.step0 && document.visibilityState === 'visible') gfx.adapt(ms); }
// A tab in the background gets no frames, but others may be playing in this host's match. Worker timers keep running there.
try { new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' }))).onmessage = () => { const d = performance.now() - lastStep; if (app.s?.room && app.s.world && d > 120) for (let t = Math.min(d, 1000); t > 0; t -= 50) app.step(Math.min(t, 50) / 1000, false); }; } catch { /* the match then pauses in the background */ }

(async () => {
  try {
    await Promise.race([Promise.all(['900 90px "Sofia Sans Extra Condensed"', '800 40px "Sofia Sans Extra Condensed"', '700 20px "Sofia Sans Condensed"'].map(f => document.fonts.load(f, 'AЖ'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {}); gfx = app.gfx = new Gfx($('view'), app.set.gfx); audio.vol = { sfx: app.set.sfx, music: app.set.music }; stage = app.stage = new Stage(gfx, audio, $('over')); stage.shakeAmt = app.set.shake; studio = app.studio = new Studio(gfx); studio.show(app.me.hero); status(''); app.ui = ui; app.hooks = hooks;
    if (Q.has('dev')) window.__tk = app; const room = Q.get('room'); if (room) { const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u); app.go('joinCode', { code: room }); } else ui.show('title'); requestAnimationFrame(t => { last = t; frame(t); });
  } catch (e) { console.error(e); status('This browser cannot run the game (WebGL 2 needed)'); }
})();
