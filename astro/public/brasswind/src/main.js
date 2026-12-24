// Boot, input, camera, menus.
import * as THREE from 'three';
import RAPIER from '../vendor/rapier.js';
import { Gfx, TIER_NAMES, shared } from './gfx.js';
import { Fx, Tracers } from './fx.js';
import { Arena } from './arena.js';
import { Fleet } from './fleet.js';
import * as audio from './audio.js';
import { Hud } from './hud.js';
import { Session } from './session.js';
import { PART, flight, makeShip, neutral } from './sim.js';
import { TUTORIAL_FIT, TUTORIAL_PLAY, Tutorial } from './tutorial.js';
import { makeTerrain } from './terrain.js';
import { GUNS, GUN_KEYS, LEVELS, MAPS, MODES, SHIPS, SHIP_KEYS, SPECIALS, TEAMS } from './data.js';
import { add, clamp, damp, dirOf, dist, dot, len, lerp, norm, pick, rand, rot, scale, store, sub, unrot, v3, wrap, yawOf, yawQuat } from './util.js';

const $ = id => document.getElementById(id), LETTER = 'ABC', { sfx } = audio;
let gfx, fx, tracers, arena, fleet, hud, S = null, demo = null, menuOpen = false, over = null, coach = null;
const fit = store.get('fit', { kind: 'corsair', loadout: SHIPS.corsair.loadout }), fits = store.get('fits', {}), set = store.get('set', { sens: 1, invert: false, mode: 'any', map: 'any', size: 4, level: 1 }), saveSet = () => store.set('set', set);
const cam = { yaw: 0, pitch: -0.12, first: store.get('first', false), zoom: 0, gun: 0, pos: v3(), dead: 0, dist: 40 }, keys = new Set(), mouse = { fire: false, zoom: false };
let thr = 0, spotted = new Set(), spotT = 0, target = null, lead = [], range = 0, killer = -1, lastHitBy = 0, warnT = 0;

// ---- small DOM helpers ----
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const [k, v] of Object.entries(props.data || {})) e.dataset[k] = v; e.append(...kids); return e; };
const btn = (t, fn, c = 'btn') => el('button', { textContent: t, className: c, type: 'button', onclick: () => { sfx('click'); fn(); } });
const select = (opts, value, fn, label) => { const s = el('select', { onchange: () => { sfx('click'); fn(s.value); } }); s.setAttribute('aria-label', label); for (const [v, t] of opts) s.append(el('option', { value: v, textContent: t })); s.value = value; return s; };
const status = t => { $('status').textContent = t || ''; };

function fitPanel(root, change) {
  const draw = () => {
    const s = SHIPS[fit.kind]; const stat = (n, v) => { const d = el('div', { className: 'stat' }, el('span', { textContent: n }), el('i')); d.lastChild.style.setProperty('--v', Math.round(v * 100) + '%'); return d; };
    root.replaceChildren(el('div', { className: 'tabs' }, ...SHIP_KEYS.map(k => { const b = btn(SHIPS[k].name, () => { fits[fit.kind] = fit.loadout; fit.kind = k; fit.loadout = fits[k] || [...SHIPS[k].loadout]; done(); }, ''); b.setAttribute('aria-pressed', k === fit.kind); return b; })),
      el('div', { className: 'fit' }, el('div', { className: 'role' }, el('span', { textContent: s.role }), el('span', { textContent: SPECIALS[s.special].name })), stat('Speed', s.speed / 38), stat('Turning', s.turn / 0.9), stat('Climb', s.climb / 16), stat('Armour', s.armour / 760), stat('Hull', s.hull / 1300), stat('Balloon', s.balloon / 1200),
        ...s.slots.map((q, i) => el('div', { className: 'slot' }, el('span', { textContent: q.name }), select(GUN_KEYS.filter(k => GUNS[k].size === q.size).map(k => [k, `${GUNS[k].name} (${GUNS[k].best})`]), fit.loadout[i], v => { fit.loadout[i] = v; done(); }, q.name)))));
  }, done = () => { fits[fit.kind] = [...fit.loadout]; store.set('fit', fit); store.set('fits', fits); draw(); change?.(); }; draw();
}
function options(root) { const o = (n, opts, k, num) => el('label', { className: 'opt' }, el('span', { textContent: n }), select(opts, String(set[k]), v => { set[k] = num ? +v : v; saveSet(); }, n)); root.replaceChildren(o('Mode', [['any', 'Any'], ...Object.entries(MODES).map(([k, m]) => [k, m.name])], 'mode'), o('Map', [['any', 'Any'], ...Object.entries(MAPS).map(([k, m]) => [k, m.name])], 'map'), o('Ships per team', [2, 3, 4, 5, 6].map(n => [String(n), String(n)]), 'size', true), o('Bots', LEVELS.map((n, i) => [String(i), n]), 'level', true)); }
const play = () => ({ mode: set.mode, map: set.map, size: set.size, level: set.level });

// ---- sheets ----
let openAt = 0;
function sheet(title, kids, wide) { $('sheet').className = 'panel' + (wide ? ' wide' : ''); $('sheet').replaceChildren(el('h2', { textContent: title }), ...kids); $('modal').hidden = false; if (!menuOpen) openAt = performance.now(); menuOpen = true; document.exitPointerLock?.(); $('sheet').querySelector('button, select, input')?.focus({ preventScroll: true }); }
function closeSheet() { $('modal').hidden = true; menuOpen = false; if (S?.world) { S.paused = false; lock(); } }
const back = () => (S?.world ? pause() : closeSheet());
function pause() {
  if (!S?.world) return; S.paused = true; const online = !!S.room, k = [];
  if (online) { const link = location.origin + location.pathname + (location.search || '') + '#' + S.code, b = btn('Copy link', () => { navigator.clipboard?.writeText(link).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = link; }); }); k.push(el('div', { className: 'code' }, el('span', { textContent: 'Code' }), el('b', { textContent: S.code }), b)); }
  k.push(el('div', { className: 'menu' }, btn('Resume', closeSheet, 'btn main'), ...(coach ? [] : [btn('Ship', shipSheet), btn('Crew', crewSheet)]), btn('Controls', controls), btn('Settings', settings), btn(coach ? 'Leave tutorial' : 'Leave match', () => { leave(); closeSheet(); }))); sheet('Menu', k);
}
function shipSheet() { let changed = false; const b = el('div'); fitPanel(b, () => { changed = true; }); sheet('Ship', [b, el('div', { className: 'row' }, btn('Use this ship', () => { if (changed || S?.myShip()?.kind !== fit.kind) S?.act({ t: 'fit', fit, now: true }); closeSheet(); }, 'btn main'), btn('Back', back))]); }
function crewSheet() {
  const w = S.world, me = S.me(), seat = (s, k, n) => { const p = S.roster.find(q => q.ship === s.id && q.seat === k), b = el('button', { className: 'seat' + (p ? '' : ' free'), type: 'button', disabled: !!p }, el('span', { textContent: n }), el('span', { textContent: p ? p.name : 'Take seat' })); b.onclick = () => { S.act({ t: 'seat', ship: s.id, seat: k }); setTimeout(() => menuOpen && crewSheet(), 250); }; return b; };
  sheet('Crew', [el('div', { className: 'seats' }, ...[0, 1].map(t => el('div', {}, el('b', { textContent: TEAMS[t].name, style: `color:${TEAMS[t].css}` }), ...w.ships.filter(s => s.team === t).map(s => el('div', { className: 'crew' }, el('span', { textContent: `${s.spec.name}${s.pilot || s.gunner ? '' : ' (bot)'}` }), seat(s, 'pilot', 'Pilot'), seat(s, 'gunner', 'Gunner')))))), el('div', { className: 'row' }, btn('Back', back))], true);
}
function controls() { const K = [['W S', 'Throttle'], ['A D', 'Steer'], ['Space C', 'Climb, descend'], ['Shift', 'Boost'], ['Mouse', 'Aim'], ['Left button', 'Fire all guns that bear'], ['Right button', 'Zoom'], ['R', 'Reload'], ['Q', 'Special'], ['1 2 3 4 5', 'Deckhand: armour, balloon, engines, guns, fire'], ['V', 'Outside or deck view'], ['F', 'Mark a spot for the team'], ['B', 'Ship'], ['Enter', 'Team chat'], ['Tab', 'Scores'], ['Esc', 'Menu']]; sheet('Controls', [el('dl', { className: 'keys' }, ...K.flatMap(([a, b]) => [el('dt', {}, ...a.split(a.includes('button') ? '|' : ' ').map(x => el('kbd', { textContent: x }))), el('dd', { textContent: b })])), el('div', { className: 'row' }, btn('Back', back))]); }
function settings() {
  const r = (n, v, fn, max = 1) => { const i = el('input', { type: 'range', min: 0, max, step: 0.01, value: v }); i.oninput = () => fn(+i.value); return el('label', { className: 'opt' }, el('span', { textContent: n }), i); }, inv = el('input', { type: 'checkbox', checked: set.invert }); inv.onchange = () => { set.invert = inv.checked; saveSet(); };
  sheet('Settings', [el('label', { className: 'opt' }, el('span', { textContent: 'Graphics' }), select(TIER_NAMES.map((n, i) => [String(i), n]), String(gfx.tier), v => gfx.setTier(+v, true), 'Graphics')), r('Sound', audio.vol.sfx, v => audio.setVol('sfx', v)), r('Music', audio.vol.music, v => audio.setVol('music', v)), r('Mouse speed', set.sens, v => { set.sens = Math.max(v, 0.1); saveSet(); }, 3), el('label', { className: 'opt' }, el('span', { textContent: 'Invert mouse' }), inv), el('div', { className: 'row' }, btn('Back', back))]);
}

// ---- session flow ----
const handlers = {
  match(w) {
    demoOff(); over = null; status(''); $('title').hidden = true; $('hud').hidden = false; $('table').hidden = true; fleet.clear(); arena.build(w.terrain, w.mode); const s = S.myShip(); hud.match(w, s ? s.team : 0); thr = 0; target = null; lead = []; cam.yaw = s?.team ? Math.PI / 2 : -Math.PI / 2; cam.pitch = -0.1; cam.dead = 0; spotted.clear(); sfx('bell'); if (!coach) hud.big(w.md.name, `${w.def.name}. ${w.md.goal}.`); if (!menuOpen) lock();
  },
  swap(w) { hud.match(w, S.myShip()?.team ?? 0); },
  roster() { const s = S.myShip(); if (s && hud.team !== s.team) hud.match(S.world, s.team); },
  chat: m => hud.chat(m), ping: m => { hud.pings.push({ ...m, t: 0 }); sfx('ping'); }, status,
  closed(why) { leave(); note(why); }, move(code) { hud.chat({ sys: 'Joining a match with more players' }); start(s => s.join(code)); },
  event(e) {
    const w = S.world, me = S.myShip(), id = me?.id ?? -1; if (!w) return; coach?.event(e); fleet.event(e, w, S.pose, id); const T = i => [w.ships[i].name, w.ships[i].team], mine = i => i === id;
    if (e[0] === 'hit' && e[7] === id && e[5] >= 0) { hud.hit(e[6]); sfx('hitmark'); }
    if (e[0] === 'hit' && e[5] === id) lastHitBy = performance.now();
    if (e[0] === 'die') { e[2] >= 0 ? hud.feed(T(e[2]), [' destroyed ', -1], T(e[1])) : hud.feed(T(e[1]), [' crashed', -1]); if (e[2] === id) { sfx('kill'); hud.toast(`${w.ships[e[1]].name} destroyed`); } if (mine(e[1])) { killer = e[2]; cam.dead = 0; thr = 0; } }
    if (e[0] === 'spawn' && mine(e[1])) { thr = 0; cam.yaw = me.team ? Math.PI / 2 : -Math.PI / 2; cam.pitch = -0.1; }
    if (e[0] === 'break') { if (mine(e[1])) { hud.toast({ 0: 'Armour broken', 2: 'Balloon torn', 3: 'Port engine out', 4: 'Starboard engine out' }[e[2]] || `${me.guns[e[2] - PART.GUN]?.gun.name} out`); sfx('warn'); } else if (target && target.id === e[1]) { sfx('broke'); if (e[2] === 0) hud.toast('Enemy armour broken'); if (e[2] === 2) hud.toast('Enemy balloon torn'); } }
    if (e[0] === 'fixed' && mine(e[1])) sfx('fixed');
    if (e[0] === 'go') { hud.big(''); sfx('bell'); }
    if (e[0] === 'well') { const own = e[2]; if (own >= 0) { hud.toast(`Well ${LETTER[e[1]]}: ${TEAMS[own].name}`, own); sfx(own === hud.team ? 'good' : 'bad'); } else hud.toast(`Well ${LETTER[e[1]]}: neutral`); }
    if (e[0] === 'crate') { const [, k, i] = e; if (k === 1) { hud.toast('Crate dropped'); sfx('bell'); } if (k === 3) { hud.toast(mine(i) ? 'Crate aboard' : `Crate: ${w.ships[i].name}`, w.ships[i].team); sfx(w.ships[i].team === hud.team ? 'good' : 'bad'); } if (k === 2) hud.toast('Crate loose'); if (k === 0) { hud.toast(`Crate delivered: ${TEAMS[w.ships[i].team].name}`, w.ships[i].team); sfx(w.ships[i].team === hud.team ? 'good' : 'bad'); } if (k === 4) hud.toast('Crate lost'); }
    if (e[0] === 'over') { const win = e[1]; over = { win, t: 0 }; sfx(win === hud.team ? 'win' : 'lose'); }
  },
};
async function start(run, wait, ship = fit) {
  audio.unlock(); S?.leave(); S = null; coach = null; coachPanel(); closeSheet(); $('title').hidden = true; const s = S = new Session(RAPIER, { name: $('name').value, fit: ship }, handlers);
  const cancel = btn('Cancel', () => { if (S === s && !s.world) { leave(); } }); if (wait) { status(''); $('status').replaceChildren(el('span', { textContent: wait + ' ' }), cancel); const show = handlers.status; s.on = { ...handlers, status: t => { if (t) $('status').replaceChildren(el('span', { textContent: t + ' ' }), cancel); else show(''); } }; }
  try { const ok = await run(s); if (S !== s) return; if (!s.world) { leave(); note(s.why || 'No match found with this code'); return ok; } } catch (e) { console.error(e); if (S === s) { leave(); note('Could not connect'); } }
}
function note(t) { sheet(t, [el('div', { className: 'row' }, btn('OK', closeSheet, 'btn main'))]); }
function leave() { S?.leave(); S = null; coach = null; coachPanel(); status(''); $('hud').hidden = true; $('table').hidden = true; $('title').hidden = false; document.exitPointerLock?.(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); fleet.clear(); demoOn(); audio.engine(0, 0, false); }

// ---- tutorial ----
function tutorial() {
  start(async s => { coach = new Tutorial({ cam, keys }, { step: () => { coachPanel(); if (coach.i) sfx('bell'); }, tick: () => sfx('good'), done: tutorialDone }); s.solo(TUTORIAL_PLAY, coach); coachPanel(); }, '', TUTORIAL_FIT);
}
function tutorialDone() {
  coachPanel(); sfx('win'); if (S) S.paused = true; const K = [['V', 'Outside or deck view'], ['B', 'Change ship and guns'], ['F', 'Mark a spot for the team'], ['Tab', 'Scores'], ['Enter', 'Team chat'], ['Esc', 'Menu']];
  sheet('Tutorial complete', [el('dl', { className: 'keys' }, ...K.flatMap(([a, b]) => [el('dt', {}, el('kbd', { textContent: a })), el('dd', { textContent: b })])), el('div', { className: 'menu' }, btn('Solo match', () => start(async s => s.solo(play())), 'btn main'), btn('Quick match', () => start(s => s.quick(play()), 'Looking for a match')), btn('Title screen', () => { leave(); closeSheet(); }))]);
}
// Builds the panel for the current step; coachBars() keeps it up to date.
function coachPanel() {
  const st = coach?.step; $('hud').classList.toggle('train', !!coach); $('hud').classList.toggle('nowells', !!coach && !st?.wells); $('coach').hidden = !st; if (!st) return;
  $('coach').replaceChildren(el('header', {}, el('b', { textContent: st.name }), el('span', { textContent: `${coach.i + 1} / ${coach.count}` })), el('ul', {}, ...st.tasks.map(t => el('li', {}, t.key ? el('kbd', { textContent: t.key }) : '', el('span', { textContent: t.text }), el('i', { className: t.bar ? '' : 'plain' })))), ...(st.note ? [el('p', { textContent: st.note })] : []), el('footer', {}, el('kbd', { textContent: 'N' }), 'Skip step')); coachBars();
}
function coachBars() { if (coach?.step) [...$('coach').querySelectorAll('li')].forEach((li, i) => { const v = coach.state[i]; li.classList.toggle('done', v.done); li.style.setProperty('--v', Math.round(v.bar * 100) + '%'); }); }
function lock() { if (!S?.world || menuOpen) return; try { const p = gfx.r.domElement.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* the next click tries again */ } }

// ---- title backdrop: the chosen ship at anchor ----
function demoOn() { const t = makeTerrain('reach'); arena.build(t, 'kills'); demo = { ships: [], wells: [], tethers: [], crate: null, terrain: t }; demoShip(); gfx.dof = true; }
function demoShip() { if (!demo) return; fleet.clear(); const s = makeShip(0, 0, fit.kind, fit.loadout); s.dead = false; s.p = v3(262, 96, 122); s.q = yawQuat(-2.75); s.hull = s.spec.hull; s.balloon = s.spec.balloon; s.armour = s.spec.armour; s.eng = [s.spec.engine, s.spec.engine]; s.thr = 0.25; demo.ships = [s]; }
function demoOff() { demo = null; gfx.dof = false; fleet.clear(); }

// ---- input ----
const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range';
addEventListener('keydown', e => {
  if (e.code === 'Escape') { if (!$('say').hidden) return endSay(); if (menuOpen) { if (performance.now() - openAt > 200) closeSheet(); } else if (S?.world) pause(); return; }
  if (!S?.world || typing()) return; if (menuOpen) return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'Quote', 'Slash'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
  if (/^Digit[0-5]$/.test(e.code)) { const n = +e.code[5], s = S.myShip(); S.act({ t: 'order', n: s?.order === n ? 0 : n }); sfx('click'); }
  if (e.code === 'KeyV') { cam.first = !cam.first; store.set('first', cam.first); } if (e.code === 'KeyB' && !coach) shipSheet(); if (e.code === 'KeyF') S.act({ t: 'ping', p: aim.p }); if (e.code === 'Enter') { $('say').hidden = false; $('sayIn').focus(); keys.clear(); } if (e.code === 'KeyN') coach ? coach.skip() : over && S.skip();
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); mouse.fire = mouse.zoom = false; });
const endSay = () => { $('say').hidden = true; $('sayIn').value = ''; $('sayIn').blur(); };
addEventListener('mousedown', e => { audio.unlock(); if (!S?.world || menuOpen || e.target !== $('view')) return; if (!document.pointerLockElement) { lock(); if (e.button === 0) return; } if (e.button === 0) mouse.fire = true; if (e.button === 2) mouse.zoom = true; if (e.button === 1) { e.preventDefault(); S.act({ t: 'ping', p: aim.p }); } });
addEventListener('mouseup', e => { if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.zoom = false; }); addEventListener('contextmenu', e => S?.world && e.preventDefault());
addEventListener('mousemove', e => { if (!document.pointerLockElement || menuOpen) return; const k = 0.0021 * set.sens * gfx.cam.fov / 62; cam.yaw = wrap(cam.yaw - clamp(e.movementX, -300, 300) * k); cam.pitch = clamp(cam.pitch - clamp(e.movementY, -300, 300) * k * (set.invert ? -1 : 1), -1.2, 0.95); });
addEventListener('wheel', e => { if (S?.world && !menuOpen) cam.zoomOut = clamp((cam.zoomOut ?? 1) + Math.sign(e.deltaY) * 0.1, 0.7, 1.6); }, { passive: true });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) { mouse.fire = mouse.zoom = false; keys.clear(); if (S?.world && !menuOpen && $('say').hidden && !document.hidden && performance.now() - (lockAt || 0) > 200) pause(); } else lockAt = performance.now(); }); let lockAt = 0, lostAt = 0;
addEventListener('resize', () => { gfx?.resize(); hud?.resize(); });

// ---- aiming ----
const aim = { p: v3(), d: 260 };
function clearLine(w, a, b) {
  const d = dist(a, b), n = scale(sub(b, a), 1 / d); for (let t = 6; t < d - 8;) { const p = add(a, n, t), r = w.terrain.dist(p.x, p.y, p.z); if (r < 0.5) return false; t += Math.max(r * 0.8, 5); }
  if (d > 70) for (const [x, y, z, r] of gfx.puffs) { const c = v3(x, y, z), k = clamp(dot(sub(c, a), n), 0, d), p = add(a, n, k); if (Math.hypot(p.x - x, (p.y - y) * 1.9, p.z - z) < r * 0.62) return false; } return true;
}
function look(w, me, seat) {
  const o = v3(gfx.cam.position.x, gfx.cam.position.y, gfx.cam.position.z), f = dirOf(cam.yaw, cam.pitch); let best = null, bs = 0.17, hit = null, hd = 1e9;
  for (const s of w.ships) { if (s.dead || s.team === me.team || !spotted.has(s.id)) continue; const p = add(S.pose(s.id).p, v3(0, s.spec.bag.y * 0.4, 0)), r = sub(p, o), D = len(r), a = Math.acos(clamp(dot(r, f) / D, -1, 1)), c = a - Math.atan(s.spec.len * 0.5 / D); if (c < bs && a < 1.2) { bs = c; best = s; } if (c < 0.02 && D < hd) { hd = D; hit = s; } }
  target = best && !best.dead ? best : null; let d = 0, t = 0; while (t < 700) { const p = add(o, f, t), r = w.terrain.dist(p.x, p.y, p.z); if (r < 1) { d = t; break; } t += Math.max(r * 0.8, 2); }
  const td = target ? dist(S.pose(target.id).p, o) : 0; let D = hit ? hd : td && bs < 0.12 ? td : d || Math.max(260, 0); if (d && d < D) D = d; aim.d = Math.max(D, 25); aim.p = add(o, f, aim.d); range = hit || d || td ? dist(aim.p, S.pose(me.id).p) : 0;
  // Where to aim so that shells meet the target.
  lead = []; if (target) { const crewed = me.pilot != null && me.gunner != null, seen = new Set(), tp = add(S.pose(target.id).p, rot(target.q, v3(0, -0.5, 0))), gs = me.guns.filter(g => !crewed || (g.slot.helm ? seat === 'pilot' : seat === 'gunner')).sort((a, b) => b.on - a.on); for (const g of gs) { if (seen.has(g.gun.speed) || g.gun.mine || g.gun.key === 'burner') continue; seen.add(g.gun.speed); const D2 = dist(tp, me.p); lead.push({ p: add(add(tp, target.v, flight(g.gun, D2)), v3(0, g.gun.mult.balloon > 1 ? target.spec.bag.y : 0, 0)), main: !lead.length, far: D2 > g.gun.range }); } }
}
function spot(w, me) { spotted.clear(); const mates = w.ships.filter(s => s.team === hud.team && !s.dead); for (const e of w.ships) { if (e.team === hud.team || e.dead) continue; if (e.carry || mates.some(m => { const d = dist(m.p, e.p), smoke = e.spOn > 0 && e.spec.special === 'steam' && d > 90; return !smoke && d < (m === me ? 620 : 420) && clearLine(w, add(m.p, v3(0, 5, 0)), add(e.p, v3(0, 5, 0))); })) spotted.add(e.id); } }

// ---- frame ----
const Q = new THREE.Quaternion(), E3 = new THREE.Euler(0, 0, 0, 'YXZ');
function setCam(p, yaw, pitch, fov, roll = 0) { const c = gfx.cam, k = fleet.shake ** 2; c.position.set(p.x + rand(-1, 1) * k * 0.35, p.y + rand(-1, 1) * k * 0.35, p.z + rand(-1, 1) * k * 0.35); c.quaternion.setFromEuler(E3.set(pitch + rand(-1, 1) * k * 0.012, yaw + rand(-1, 1) * k * 0.012, roll + rand(-1, 1) * k * 0.014)); if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); }
function camera(dt, w, me, seat) {
  cam.zoom = damp(cam.zoom, mouse.zoom ? 1 : 0, 10, dt); let fov = lerp(62, 24, cam.zoom);
  if (!me || me.dead) { cam.dead += dt; const k = killer >= 0 && !w.ships[killer].dead && cam.dead > 2.5 ? S.pose(killer).p : cam.last || v3(0, 100, 0), f = dirOf(cam.yaw, Math.min(cam.pitch, -0.1)); cam.look = cam.look ? v3(damp(cam.look.x, k.x, 3, dt), damp(cam.look.y, k.y, 3, dt), damp(cam.look.z, k.z, 3, dt)) : k; setCam(add(cam.look, f, -70), cam.yaw, Math.min(cam.pitch, -0.1), 62); gfx.focus.set(cam.look.x, cam.look.y, cam.look.z); return; }
  const P = S.pose(me.id), sp = me.spec, W = (x, y, z) => add(P.p, rot(P.q, v3(x, y, z))); cam.last = P.p; cam.look = P.p; let pos;
  if (cam.first) {
    if (seat === 'gunner') { const crewed = me.pilot != null, sc = me.guns.map((g, i) => (crewed && g.slot.helm ? 9 : Math.abs(wrap(cam.yaw - yawOf(P.q) - g.slot.yaw)) / g.slot.arc)); let b = cam.gun < sc.length ? cam.gun : 0; sc.forEach((v, i) => { if (v < sc[b] - 0.25) b = i; }); cam.gun = b; const g = me.guns[b].slot, a = g.yaw + me.guns[b].yaw; pos = W(g.x + Math.sin(a) * 1.7, g.y + 2.25, g.z + Math.cos(a) * 1.7); }
    else { const h = fleet.v[me.id]?.m.parts.helm || [0, 1, 4]; pos = W(h[0], h[1] + 2.25, h[2] + 0.5); } const k = 1 - Math.exp(-dt * 18), rel = sub(pos, P.p); cam.rel = cam.rel && dist(cam.rel, rel) < 40 ? add(cam.rel, sub(rel, cam.rel), k) : rel; pos = add(P.p, cam.rel); if (len(cam.rel) < 0.01) pos = W(0, 3, 0);
  } else {
    cam.rel = null; const top = sp.bag.y + sp.bag.r + 4.5, D = (sp.len * 0.95 + 17) * (cam.zoomOut ?? 1) * lerp(1, 0.55, cam.zoom), f = dirOf(cam.yaw, cam.pitch), piv = add(P.p, v3(0, top, 0)); let d = D; for (let t = 4; t <= D; t += 4) { const p = add(piv, f, -t); if (w.terrain.dist(p.x, p.y, p.z) < 2.5) { d = Math.max(t - 4, 3); break; } } cam.dist = d < cam.dist ? d : damp(cam.dist, d, 4, dt); pos = add(piv, f, -cam.dist);
  }
  fov += me.boosting || me.spOn > 0 && sp.special !== 'brace' ? (cam.bf = damp(cam.bf || 0, 7, 4, dt)) : (cam.bf = damp(cam.bf || 0, 0, 4, dt)); setCam(pos, cam.yaw, cam.pitch, fov, cam.first ? 0 : 0); const fo = add(P.p, dirOf(cam.yaw, 0), 45); gfx.focus.set(fo.x, fo.y, fo.z);
}
function control(dt, me, seat) {
  const i = S.input, on = !menuOpen && $('say').hidden, k = c => on && keys.has(c); if (!me || me.dead) { Object.assign(i, neutral()); thr = 0; return; }
  if (seat === 'pilot') { const d = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0), z = thr; thr = clamp(thr + d * dt * 1.1, -0.5, 1); if (d && Math.sign(z) !== Math.sign(thr) && z !== 0) { thr = 0; cam.stop = 0.25; } if (cam.stop > 0) { cam.stop -= dt; thr = 0; } i.thr = thr; i.turn = (k('KeyA') || k('ArrowLeft') ? 1 : 0) - (k('KeyD') || k('ArrowRight') ? 1 : 0); i.climb = (k('Space') ? 1 : 0) - (k('KeyC') ? 1 : 0); i.boost = k('ShiftLeft') || k('ShiftRight'); i.special = k('KeyQ'); }
  i.fire = on && mouse.fire; i.reload = k('KeyR'); i.aim = aim.p;
}
let prev = performance.now(), hudT = 0, tableOn = false;
function frame(now) {
  requestAnimationFrame(frame); const ms = now - prev; prev = now; if (window.__bw?.hold) return; gfx.watch(ms); audio.tick(); if (ms > 0) advance(Math.min(ms / 1000, 0.1), now);
}
function advance(dt, now) {
  if (!S?.world) { if (demo) title(dt); return; }
  const me0 = S.myShip(), seat = S.me()?.seat; control(dt, me0, seat); S.update(dt); const w = S?.world; if (!w) return; const me = S.myShip(); if (!me) return; if (coach && !S.paused) coach.update(dt, w, me);
  for (const s of w.ships) if (!s.dead && s.id === me.id) S.pose(s.id); camera(dt, w, me, seat); fleet.shake = Math.max(0, fleet.shake - dt * 1.9);
  if ((spotT -= dt) <= 0) { spotT = 0.2; spot(w, me); } if (!me.dead) look(w, me, seat); else { target = null; lead = []; range = 0; }
  tracers.begin(); fleet.update(dt, w, S.pose, me.id, cam.first); arena.update(dt, w, S.pose, tracers); tracers.end(); fx.flush();
  const c = gfx.cam.position, r = dirOf(cam.yaw - Math.PI / 2, 0); audio.listener(c, r); audio.engine(me.dead ? 0 : me.thr, len(me.v), !me.dead); const near = w.ships.some(s => s.team !== me.team && !s.dead && spotted.has(s.id) && dist(s.p, me.p) < 260); audio.vol.heat = damp(audio.vol.heat, near || now - lastHitBy < 6000 ? 1 : 0.1, 0.5, dt);
  gfx.grey = damp(gfx.grey, me.dead ? 0.55 : 0, 3, dt); gfx.render(dt); hud.draw({ world: w, pose: S.pose, me, seat, gfx, target, spotted, lead, range, yaw: cam.yaw, dt, wells: !coach || !!coach.step?.wells, mark: coach?.mark }); if ((hudT -= dt) <= 0) { hudT = 0.05; panels(w, me, seat); }
}
function panels(w, me, seat) {
  coachBars();
  hud.panels(w, me, seat); if (!me.dead && me.p.y < 0 && performance.now() - warnT > 1600) { warnT = performance.now(); sfx('warn'); hud.toast('Storm below: climb'); }
  const now = performance.now(); $('unlock').hidden = !!document.pointerLockElement || menuOpen || !!over || me.dead || !$('say').hidden || now - lostAt < 400; if (document.pointerLockElement || menuOpen) lostAt = now;
  if (over) { const t = over.win; $('table').hidden = false; hud.big(''); hud.table(w, S.roster, S.self, t < 0 ? 'Draw' : `${TEAMS[t].name} wins`, `Next match ${Math.max(0, Math.ceil(w.phaseT))}${S.isHost ? '  N: skip' : ''}`); }
  else { const tab = keys.has('Tab'); $('table').hidden = !tab; if (tab) hud.table(w, S.roster, S.self, w.md.name, w.def.name); if (w.phase === 'warm' && !coach) hud.big(w.md.name, `${w.def.name}  ${Math.max(1, Math.ceil(w.phaseT))}`); else if (me.dead) hud.big(killer >= 0 ? `Destroyed by ${w.ships[killer].name}` : 'Ship lost', `Respawn ${Math.max(0, Math.ceil(me.respawn))}`, killer >= 0 ? w.ships[killer].team : -1); else if (S.lag > 2500) hud.big('Connection problem', 'Waiting for the host'); else hud.big(''); }
}
function title(dt) {
  const t = shared.time.value, s = demo.ships[0]; s.pp = s.p; const y = Math.sin(t * 0.5) * 0.8, P = { p: add(s.p, v3(0, y, 0)), q: s.q }; s.q = yawQuat(-2.75 + Math.sin(t * 0.2) * 0.03); s.guns.forEach((g, i) => { g.yaw = Math.sin(t * 0.4 + i) * 0.4; g.pitch = 0.1 + Math.sin(t * 0.3 + i * 2) * 0.1; });
  const a = -0.55 + Math.sin(t * 0.07) * 0.4, D = s.spec.len * 1.05 + 17, f = dirOf(a, -0.10), look = add(P.p, v3(0, s.spec.bag.y * 0.42, 0)); setCam(add(look, f, -D), a, -0.10, 48); gfx.focus.set(P.p.x, P.p.y, P.p.z); gfx.m.blur.uniforms.focus.value.set(D, s.spec.len * 0.8, 220); fleet.shake = 0; gfx.grey = 0;
  tracers.begin(); fleet.update(dt, demo, () => P, -1, false); arena.update(dt, demo, () => P, tracers); tracers.end(); fx.flush(); gfx.render(dt); hud.draw({}); audio.vol.heat = 0;
}

// ---- boot ----
async function boot() {
  try { gfx = new Gfx($('view')); } catch (e) { console.error(e); return status('This browser has no WebGL 2'); }
  const warn = console.warn; console.warn = () => {}; await RAPIER.init(); console.warn = warn; fx = new Fx(gfx); tracers = new Tracers(gfx); arena = new Arena(gfx, fx); fleet = new Fleet(gfx, fx, tracers, audio, arena); hud = new Hud();
  $('name').value = store.get('name', '') || pick(['Ash', 'Brindle', 'Cog', 'Fern', 'Gale', 'Moss', 'Rook', 'Tinder']) + ' ' + pick(['Hale', 'Locke', 'Marsh', 'Quill', 'Reed', 'Stroud']); $('name').onchange = () => store.set('name', $('name').value);
  fitPanel($('fitTitle'), demoShip); options($('opts')); const go = (id, fn) => { $(id).onclick = () => { sfx('click'); store.set('name', $('name').value); fn(); }; };
  go('bSolo', () => start(async s => s.solo(play()))); go('bTut', tutorial); go('bQuick', () => start(s => s.quick(play()), 'Looking for a match')); go('bHost', () => start(async s => { await s.host(play()); setTimeout(pause, 300); }, 'Opening match')); go('bKeys', controls); go('bSet', settings);
  const join = c => start(s => s.join(c), 'Connecting'); $('join').onsubmit = e => { e.preventDefault(); const c = $('code').value.trim().toUpperCase(); if (c.length === 5) join(c); else $('code').focus(); };
  $('say').onsubmit = e => { e.preventDefault(); const t = $('sayIn').value.trim(); if (t) S?.act({ t: 'chat', text: t }); endSay(); lock(); };
  demoOn(); $('title').hidden = false; status(''); requestAnimationFrame(frame); const h = location.hash.slice(1).toUpperCase(); if (/^[A-Z2-9]{5}$/.test(h)) join(h);
  // Browsers stop animation frames in hidden or covered windows. A worker keeps a host's match running for the others.
  const wk = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); let last = performance.now(); wk.onmessage = () => { const n = performance.now(); if (n - prev > 250 && S?.room && S.world && !window.__bw?.manual) { S.input.fire = false; S.update(Math.min((n - last) / 1000, 0.25)); } last = n; };
}
if (new URLSearchParams(location.search).has('dev')) window.__bw = { step(n = 1, dt = 1 / 30, draw) { const r = gfx.render; if (!draw) gfx.render = d => { if (n < 1) r.call(gfx, d); else { shared.time.value += d; gfx.hurt *= 0.93; for (const p of gfx.pts) p.intensity *= 0.7; } }; try { while (n-- > 0) advance(dt, performance.now()); } finally { gfx.render = r; } }, get S() { return S; }, get coach() { return coach; }, get gfx() { return gfx; }, get arena() { return arena; }, get fleet() { return fleet; }, get fx() { return fx; }, get hud() { return hud; }, cam, keys, mouse, aim, set, fit, get target() { return target; }, get spotted() { return spotted; } };
boot().catch(e => { console.error(e); status('Could not start'); });
