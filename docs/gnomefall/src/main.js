// Game: run structure, piles, planning, aiming, screens.
import * as THREE from 'three';
import RAPIER from '../vendor/rapier.js';
import { Gfx } from './gfx.js';
import { Fx, Aim } from './fx.js';
import { Sim } from './sim.js';
import { HALF, PAD_OFF, roadShape } from './world.js';
import { build, gnomeMesh } from './models.js';
import { BIOMES, HAZARDS, biomeOf } from './biomes.js';
import * as K from './campaign.js';
import { campaignUI } from './campui.js';
import { CARDS, TYPES, KEYWORDS, ENGRAVE, KITS, TRINKETS, ROADS, GIMMICKS, PRICE, mk, def, words, has, baseCost, textOf, val, offerCards, canEngrave } from './cards.js';
import { KINDS, BIT, BOSSES, RUN, pickFoes, makeWave, tally, traits, versus, rate } from './foes.js';
import { audio, sfx, tick, unlock, setSound, suspend } from './audio.js';
import { rep, repReset, repGrab, repMark, repDraw, repFlush, saveClip, setSaver } from './replay.js';
import { clamp, damp, lerp, rand, rng, hash, shuffle, store, smooth } from './util.js';

const $ = id => document.getElementById(id), show = (id, on = true) => { $(id).hidden = !on; };
const el = (tag, cls = '', ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const fmt = n => Math.round(n).toLocaleString('en-US');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const gimmickOf = day => GIMMICKS[(((Date.parse(day) / 864e5) % GIMMICKS.length) + GIMMICKS.length) % GIMMICKS.length | 0];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const HAND = 5, HANDMAX = 9, ENERGY = 3, LIVES = 18;

let gfx, fx, aim, sim, ui, G = null, screen_ = 'title';
const art = {}, face = {};
let ts = 1, slowT = 0, slowTo = 1, fast = store.get('fast', false);
const small = () => innerWidth <= 640 || innerHeight <= 560;

/* ---------- Camera ---------- */
const rig = { c: new THREE.Vector3(), d: 60, az: 0, pt: 0.9, fit: null, focus: null, ft: 0, roll: 0 };
const dirOf = (az, pt) => new THREE.Vector3(Math.sin(az) * Math.cos(pt), Math.sin(pt), Math.cos(az) * Math.cos(pt));
function fitCamera() {
  const w = innerWidth, h = innerHeight, tall = h > w * 1.05, W = sim.world, cam = gfx.cam, sm = small();
  const az = tall ? Math.PI / 2 : -0.1, pt = tall ? 0.98 : 0.9, dir = dirOf(az, pt), c = new THREE.Vector3(0, 1, 0); let d = 60;
  const x1 = 1 - 24 / w, x0 = -1 + (w > 1000 ? 440 : 24) / w, top = 1 - 2 * (tall ? 112 : 46) / h, bot = -1 + 2 * (sm ? (tall ? 192 : 150) : 222) / h, pts = [];
  for (let i = 0; i <= W.N; i += 6) for (const s of [-HALF, HALF]) { const p = W.at(i * W.step, s); pts.push(new THREE.Vector3(p.x, p.y, p.z)); }
  for (const p of W.pads) pts.push(new THREE.Vector3(p.x, p.y + 1.5, p.z));
  const b = W.at(0); for (const [q, r] of [[W.home, 3.9], [new THREE.Vector3(b.x - b.t.x * 2.6, b.y, b.z - b.t.z * 2.6), 3]]) for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(q.x + Math.cos(i * 0.785) * r, q.y + (i % 2 ? 1.6 : 0), q.z + Math.sin(i * 0.785) * r));
  const v = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3();
  for (let k = 0; k < 24; k++) {
    cam.position.copy(c).addScaledVector(dir, d); cam.up.set(0, 1, 0); cam.lookAt(c); cam.updateMatrixWorld(true); let a = 9, b = -9, e = 9, f = -9;
    for (const p of pts) { v.copy(p).project(cam); a = Math.min(a, v.x); b = Math.max(b, v.x); e = Math.min(e, v.y); f = Math.max(f, v.y); }
    const t = Math.tan(cam.fov * Math.PI / 360) * d; R.setFromMatrixColumn(cam.matrixWorld, 0); U.setFromMatrixColumn(cam.matrixWorld, 1);
    c.addScaledVector(R, ((a + b) / 2 - (x0 + x1) / 2) * t * cam.aspect).addScaledVector(U, ((e + f) / 2 - (top + bot) / 2) * t); d = clamp(d * lerp(1, Math.max((b - a) / (x1 - x0), (f - e) / (top - bot)), 0.8), 20, 220);
  }
  rig.fit = { c, d, az, pt };
}
const mapped = () => ui?.map && ['map', 'level', 'build', 'guide'].includes(screen_) && !G;
function mapCamera(real, snap = false) {
  const m = ui.map, V = m.view(innerWidth, innerHeight, gfx.cam.fov), k = snap ? 1 : 1 - Math.exp(-14 * real); m.view_d = V.d; rig.c.lerp(V.c, k); rig.d = lerp(rig.d, V.d, k); rig.az = V.az; rig.pt = V.pt; rig.roll = 0; const cam = gfx.cam; cam.position.copy(rig.c).addScaledVector(dirOf(rig.az, rig.pt), rig.d); cam.up.set(0, 1, 0); cam.lookAt(rig.c); cam.updateMatrixWorld(true); gfx.m.final.uniforms.focus.value.set(rig.d, 13, 46);
}
const staged = () => G && screen_ !== 'choice'; // The table view; choices orbit the island instead.
function moveCamera(dt, real) {
  const cam = gfx.cam, F = rig.fit; let c = F.c.clone(), d = F.d, az = F.az, pt = F.pt; const on = staged();
  if (!on) { const t = performance.now() / 1000; az += Math.sin(t * 0.07) * 0.35 + 0.35; pt = 0.36; d = Math.min(F.d * 0.62, 44); c.set(innerWidth > innerHeight ? -4 : 0, 1 - d * 0.03, 0); }
  if (rig.ft > 0 && rig.focus && !calm.matches) { rig.ft -= real; const k = smooth(0, 0.35, rig.ft) * 0.42; c.lerp(rig.focus, k); d *= 1 - k * 0.75; }
  const k = on ? 5 : 1.2; rig.c.lerp(c, 1 - Math.exp(-k * real)); rig.d = damp(rig.d, d, k, real); rig.az = damp(rig.az, az, k, real); rig.pt = damp(rig.pt, pt, k, real);
  const dir = dirOf(rig.az, rig.pt); cam.position.copy(rig.c).addScaledVector(dir, rig.d);
  const s = calm.matches ? 0 : Math.min(sim.shake, 1) ** 2 * 1.1, t = performance.now() / 1000; cam.position.x += Math.sin(t * 61) * s * 0.6; cam.position.y += Math.sin(t * 73 + 1) * s * 0.6; cam.position.z += Math.sin(t * 67 + 2) * s * 0.6; sim.shake = Math.max(0, sim.shake - real * 1.9);
  const roll = calm.matches ? 0 : sim.tilt > 0 ? -0.15 * sim.tiltSide * smooth(0, 0.5, sim.tilt) : sim.rock ? -0.09 * sim.rock : 0; rig.roll = damp(rig.roll, roll, 5, real);
  cam.up.set(0, 1, 0); cam.lookAt(rig.c.x + Math.sin(t * 57) * s * 0.2, rig.c.y, rig.c.z); cam.rotateZ(rig.roll); cam.updateMatrixWorld(true);
  gfx.m.final.uniforms.focus.value.set(rig.d, on ? 18 : 13, on ? 60 : 38);
}
function focusOn(p, t = 1.1) { rig.focus = new THREE.Vector3(p.x, p.y, p.z); rig.ft = t; }
function slowmo(to, t) { slowTo = to; slowT = Math.max(slowT, t); }

/* ---------- Card art and gnome portraits: each model is rendered once ---------- */
const TINT = { tower: 0x2a93a0, trap: 0xe39a2b, spell: 0xe0483f, trick: 0x5a72c4 };
function renderArt() {
  const s = new THREE.Scene(), l = new THREE.DirectionalLight(0xffe6c4, 3.4), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100), c = document.createElement('canvas'); let W, H; l.position.set(-3, 5, 4); s.add(l); s.environment = gfx.env; s.environmentIntensity = 0.8; const x = c.getContext('2d');
  const size = (w, h) => { W = c.width = w; H = c.height = h; cam.aspect = w / h; cam.updateProjectionMatrix(); gfx.r.setPixelRatio(1); gfx.r.setSize(w * 2, h * 2, false); }; size(320, 196); const sh = gfx.r.shadowMap.enabled; gfx.r.shadowMap.enabled = false;
  const front = new Set(['shove', 'poke', 'twice', 'gust', 'dizzy', 'feather', 'match', 'blizzard', 'plan', 'swap', 'permit', 'over', 'cracker', 'hole', 'splash', 'flame', 'lightning', 'meteor', 'crank', 'prism']);
  const snap = (o, r, v, bg) => { s.background = new THREE.Color(bg); cam.position.copy(o).addScaledVector(v.normalize(), r / Math.tan(0.2269) * 1.12); cam.lookAt(o); cam.updateMatrixWorld(); gfx.r.setRenderTarget(null); gfx.r.render(s, cam); x.drawImage(gfx.r.domElement, 0, 0, W, H); return c.toDataURL('image/jpeg', 0.88); };
  for (const [id, d] of Object.entries(CARDS)) {
    const g = new THREE.Group(); if (id === 'domino') for (let i = 0; i < 4; i++) { const m = build.domino(i).group; m.position.set(i * 0.95, Math.max(0, 2 - i) * -0.12, -i * 0.35); m.rotation.set(0, 0.55, 0); m.rotateX(i < 3 ? (3 - i) * 0.17 : 0); g.add(m); } else g.add(build[id === 'shove' ? 'hand' : id]().group);
    s.add(g); const b = new THREE.Box3().setFromObject(g), z = b.getSize(new THREE.Vector3()), o = b.getCenter(new THREE.Vector3()), r = Math.max(z.y, Math.hypot(z.x, z.z) * 0.64) * 0.5;
    art[id] = snap(o, r, front.has(id) ? new THREE.Vector3(0.3, 0.15, 1) : new THREE.Vector3(0.75, 0.5, 1), TINT[d.type]); s.remove(g);
  }
  size(200, 210); const m = gnomeMesh(), a = m.at, M = new THREE.Matrix4(), col = new THREE.Color(), hats = [0, 0xf4b400, 0x2f6fb0], bal = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), new THREE.MeshStandardMaterial({ color: 0xf0567a, roughness: 0.2 })); s.add(m, bal);
  for (const [id, k] of Object.entries(KINDS)) {
    const n = k.totem ? 3 : 1; m.count = n; for (let i = 0; i < n; i++) { m.setMatrixAt(i, M.makeTranslation(0, i * 1.12, 0)); a.iA.setXYZW(i, 0.6, i ? 0.5 : 0, 0, 0); a.iB.setXYZW(i, 0, 0, i ? 0 : (k.bits || 0) | (k.block ? BIT.shield : 0), 0); col.set(i ? hats[i] : k.hat); a.iHat.setXYZ(i, col.r, col.g, col.b); col.set(k.coat || [0x2b6f8f, 0x4f7f3a, 0x8a5a2c][i]); a.iCoat.setXYZ(i, col.r, col.g, col.b); }
    m.instanceMatrix.needsUpdate = true; for (const q in a) a[q].needsUpdate = true; bal.visible = !!k.balloon; bal.position.set(0.62, 1.15, -0.3);
    face[id] = snap(new THREE.Vector3(0, k.totem ? 1.35 : 0.38, 0), k.totem ? 2 : 1.02, new THREE.Vector3(0.45, 0.28, 1), k.boss ? 0xb3262b : 0x7fb9b4);
  }
  s.remove(m); m.geometry.dispose(); gfx.r.shadowMap.enabled = sh; gfx.resize();
}
// *Word* becomes a highlighted keyword.
const rich = t => t.split(/\*([^*]+)\*/).map((x, i) => (i % 2 ? el('i', '', x) : x));
const picture = src => { const i = new Image(); i.src = src; i.alt = ''; i.draggable = false; return i; };
// Small arrow: strong or weak against a set of gnomes.
function fitEl(d, wave) { const r = rate(d, wave); return r ? el('u', r > 0 ? 'fit up' : 'fit dn', r > 0 ? 'Strong' : 'Weak') : ''; }
const names = (d, wave, f) => tally(wave).map(x => x[0]).filter(k => f(versus(d, k))).map(k => KINDS[k].name).join(', ');
function traitRows(k) { const d = el('dl', 'tr'); for (const [a, b] of traits(k)) d.append(el('div', a[0] === 'W' ? 'w' : 'r', el('dt', '', a), el('dd', '', b.join(', ')))); return d; }
function cardEl(c, tag = 'button', wave = null) {
  const d = def(c), w = words(c), p = el('p'); if (w.length) p.append(el('i', '', w.join('. ') + '.'), ' '); p.append(...rich(textOf(c)));
  return el(tag, `card ${d.type}${c.up ? ' up' : ''}`, picture(art[c.id]), el('em', '', has(c, 'Unplayable') ? '–' : String(cost(c))), el('b', '', d.name + (c.up ? '+' : '')), el('small', '', TYPES[d.type]), p, wave ? fitEl(d, wave) : '');
}
// Definitions for every keyword a card uses.
function termsOf(c) { const t = new Set(words(c)); if (['tower', 'trap', 'spell'].includes(def(c).type)) t.add(TYPES[def(c).type]); for (const m of textOf(c).matchAll(/\*([^*]+)\*/g)) t.add(m[1]); return [...t].filter(k => KEYWORDS[k]); }
const defsEl = list => { const d = el('dl', 'defs'); for (const k of list) d.append(el('div', '', el('dt', '', k), el('dd', '', KEYWORDS[k]))); return d; };

/* ---------- Run ---------- */
const R = tag => rng(hash(`${G.seed}|${tag}|${G.level}|${G.wave}`));
const owns = id => !!G?.trinkets.includes(id);
const lvl = () => (G?.mode === 'camp' ? K.LEVELS[G.lv] : null);
const plan = () => RUN[G.mode === 'daily' ? 'daily' : 'random'];
const waves = () => lvl()?.waves ?? plan().waves[G.level], levels = () => (lvl() ? 1 : plan().waves.length);
const tier = () => lvl()?.tier ?? plan().tier?.[G.level] ?? G.level; // difficulty; the daily climbs faster
const money = n => { const k = Math.round(n * (owns('purse') ? 1.4 : 1)); G.gold += k; return k; };

const hooks = {
  fell(g) {
    if (!G) return; if (G.phase === 'over') return sim.sound(1, g); G.chain++; G.chainT = 1.6; G.falls++; G.best = Math.max(G.best, G.chain); const pts = Math.round(g.k.pts * (1 + Math.floor(G.chain / 5) * 0.5) * (1 + G.level * 0.25)); G.score += pts; sim.sound(G.chain, g); pop(g, '+' + pts);
    if (owns('bell') && !G.rang && G.chain >= 6 && G.phase === 'wave') { G.rang = true; gain(1); draw(1); }
    if (g.k.boss) { slowmo(0.22, 1.5); focusOn(g, 1.5); fx.confetti(g, 90); banner(g.k.name + ' down'); sfx('clear'); repMark(40 + G.chain, G.chain, 1.3); }
    else if (G.chain % 10 === 0) { slowmo(0.3, 0.55); fx.confetti(g, 45); gfx.wave(g, 0.8); focusOn(g, 0.6); }
    if (G.chain >= 4) repMark(G.chain, G.chain, 1.1); if (G.chain > 1) { show('chain'); $('chainN').textContent = G.chain; const c = $('chain').classList; c.remove('bump'); void $('chain').offsetWidth; c.add('bump'); }
  },
  flight(d) { if (G && G.phase !== 'over' && d < 200) G.far = Math.max(G.far, d); },
  leak(g) {
    if (!G || G.phase === 'over') return; if (owns('umbrella') && !G.umbrella) { G.umbrella = true; pop(g, 'Umbrella'); return; }
    G.lives = Math.max(0, G.lives - g.k.dmg); G.leaks += g.k.dmg; const c = $('hLives').classList; c.remove('hit'); void $('hLives').offsetWidth; c.add('hit'); if (G.lives <= 0) finish(false);
  },
  eff(g, k) { if (G && G.phase !== 'over') pop(g, k > 0 ? 'Weak spot' : k < 0 ? 'Immune' : 'Resisted', k > 0 ? 'w' : 'r'); },
  jam(t) { pop({ x: t.pad.x, y: t.pad.y + 2, z: t.pad.z }, 'Jammed'); },
};
function newSim(seed, opt) { sim?.dispose(); fx.clear(); gfx.aimSun(); sim = new Sim(gfx, fx, RAPIER, seed, hooks, opt); fitCamera(); gfx.r.compile(gfx.scene, gfx.cam); }

function start(mode, seed, { target = 0, day = null, saved = null, lv = 0 } = {}) {
  G = { lv, built: 0, cast: 0,  mode, seed, target, day, kit: null, trinkets: [], gold: 0, lives: LIVES, level: 0, wave: 0, score: 0, falls: 0, best: 0, far: 0, leaks: 0, hist: [[]], deck: [], road: null, chain: 0, chainT: 0, energy: 0, draw: [], hand: [], disc: [], exh: [], phase: 'choice', played: 0, spells: 0, removed: 0 };
  show('chain', false); show('hTargetBox', target > 0); $('hTarget').textContent = fmt(target); for (const k in last) delete last[k]; $('hand').replaceChildren(); els.clear(); repReset();
  $('hud').classList.toggle('camp', mode === 'camp'); $('hGoldL').textContent = mode === 'camp' ? 'Coins' : 'Gold'; if (saved) return restore(saved);
  if (mode === 'camp') { const l = lvl(); G.lives = K.LIVES; G.kit = K.camp.kit; G.trinkets = K.camp.trk.slice(0, K.slots()); G.deck = K.deckCards(); return enter({ seed: l.seed, cond: l.cond, foes: l.foes, boss: l.boss, biome: BIOMES[l.b].id, haz: l.haz }); }
  newSim(seed, mode === 'daily' ? { gim: gimmickOf(day).id } : {}); gfx.mood(mode === 'daily' ? gimmickOf(day).mood : 'day'); chooseKit();
}

/* ---------- Choices at the start and between levels ---------- */
function choose(title, items, { note = '', buttons = [], cls = '' } = {}) {
  cancelDrag(); $('cTitle').textContent = title; $('cNote').textContent = note; show('cNote', !!note); $('cItems').className = cls; $('cItems').replaceChildren(...items);
  $('cRow').replaceChildren(...buttons.map(([t, f, c]) => { const b = el('button', c || '', t); b.onclick = f; return b; }));
  const f = $('cFacts'); f.replaceChildren(); if (G.kit) { for (const [a, b] of [['Lives', G.lives], [lvl() ? 'Coins' : 'Gold', G.gold], ['Deck', G.deck.length]]) f.append(el('div', '', el('dt', '', a), el('dd', '', String(b)))); } setScreen('choice');
}
// A choice can only be taken once, also when it is double-tapped.
const once = f => { let used = false; return () => { if (used || screen_ !== 'choice') return; used = true; unlock(); sfx('play'); f(); }; };
const tile = (name, text, f, extra = []) => { const b = el('button', 'tile', el('h3', '', name), el('p', '', ...rich(text)), ...extra); b.onclick = once(f); return b; };
const counted = ids => { const m = new Map(); for (const i of ids) m.set(i, (m.get(i) || 0) + 1); return [...m].map(([i, n]) => (n > 1 ? `${n} ` : '') + CARDS[i].name).join(', '); };
function chooseKit() {
  const g = G.mode === 'daily' && gimmickOf(G.day);
  choose('Choose a kit', Object.entries(KITS).map(([id, k]) => { const t = tile(k.name, k.text, () => { G.kit = id; G.deck = k.deck.map(c => mk(c)); chooseTrinket('Choose a trinket', nextRoad); }, [el('p', 'sub', counted(k.deck))]); t.prepend(picture(art[k.art])); return t; }), { note: g ? `${g.name}: ${g.text}` : '', cls: 'kits' });
}
function chooseTrinket(title, then) {
  const pool = shuffle(Object.keys(TRINKETS).filter(t => !owns(t)), R('trinket' + G.trinkets.length)).slice(0, 3); if (!pool.length) return then();
  choose(title, pool.map(id => tile(TRINKETS[id].name, TRINKETS[id].text, () => { G.trinkets.push(id); then(); })));
}
function roadOptions() {
  const r = R('road'), lastLv = G.level === levels() - 1, easy = shuffle(['quiet', 'quiet', 'narrow'], r), hard = shuffle(Object.keys(ROADS).filter(k => ROADS[k].hard), r), daily = G.mode === 'daily', n = daily ? 1 : owns('map') ? 3 : 2, prev = G.road?.foes || [];
  const chiefs = shuffle(BOSSES.slice(), r), used = [], land = shuffle((plan().biomes?.[G.level] || BIOMES.map(b => b.id)).slice(), r); // Options differ in boss and, where possible, in gnomes.
  const crew = () => { let f; for (let i = 0; i < 6; i++) { f = pickFoes(Math.floor(tier()), r, prev); const k = f.slice().sort().join(); if (!used.includes(k)) { used.push(k); break; } } return f; };
  return Array.from({ length: n }, (_, i) => ({ seed: Math.floor(r() * 2e9), cond: daily ? (G.level ? hard[0] : 'quiet') : i ? hard[i] : easy[0], foes: crew(), boss: lastLv ? 'emperor' : chiefs[i], biome: land[i % land.length], haz: daily || i % 2 || !G.level || biomeOf(land[i % land.length]).haz === 'any' ? null : biomeOf(land[i % land.length]).haz || null }));
}
function mapSvg(seed) {
  const { pts } = roadShape(seed), c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), p = c.getPoints(50).map(v => `${v.x.toFixed(1)} ${v.z.toFixed(1)}`), [ex, ez] = pts.at(-1);
  const t = document.createElement('template'); t.innerHTML = `<svg viewBox="-17 -10 34 20" aria-hidden="true"><path d="M${p.join('L')}" fill="none" stroke="#c9b48f" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="1.5" fill="#3a2a1a"/><path d="M${ex - 2} ${ez + 1.5}v-2.200l2-1.800 2 1.800v2.200z" fill="#d8232a"/></svg>`; return t.content.firstChild;
}
const faces = list => el('span', 'faces', ...list.map(k => { const i = picture(face[k]); i.alt = KINDS[k].name; i.title = KINDS[k].name; return i; }));
function nextRoad() {
  G.stage = 'road'; save(); const o = roadOptions(); if (o.length === 1) return enter(o[0]);
  choose(`Level ${G.level + 1} of ${levels()}`, o.map(q => { const c = ROADS[q.cond], t = tile(c.name, c.text, () => enter(q), [el('dl', 'facts', ...[['Place', biomeOf(q.biome).name], ...(q.haz ? [['Hazard', HAZARDS[q.haz].text]] : []), ['Waves', waves()], ['Gnomes', q.foes.map(k => KINDS[k].name).join(', ')], ['Boss', KINDS[q.boss].name], ['Reward', c.hard ? 'Trinket' : '35 gold']].map(([a, b]) => el('div', '', el('dt', '', a), el('dd', '', String(b)))))]); t.prepend(mapSvg(q.seed)); return t; }), { cls: 'roads' });
}

/* ---------- Level ---------- */
function openRoad(road) {
  const c = ROADS[road.cond], g = G.mode === 'daily' ? gimmickOf(G.day) : null; G.road = road;
  newSim(road.seed, { half: c.half, pads: c.pads, massK: (c.mass || 1) * (1 + tier() * 0.07), speedK: (c.speed || 1) * 1.1, gim: g?.id, kit: G.kit, biome: road.biome, haz: road.haz }); for (const t of G.trinkets) if (TRINKETS[t].sim) sim.perk[TRINKETS[t].sim] = 1; gfx.mood(g ? g.mood : biomeOf(road.biome).mood);
}
function enter(road) {
  openRoad(road); G.wave = 0; G.umbrella = false; G.anvil = false; Object.assign(G, { hand: [], disc: [], exh: [] });
  const pile = G.deck.slice(); for (let i = 0; i < (ROADS[road.cond].rust || 0); i++) pile.push({ ...mk('rust'), junk: true });
  G.draw = shuffle(pile, R('deck')); const front = G.draw.filter(c => has(c, 'Opener')); G.draw = [...G.draw.filter(c => !front.includes(c)), ...front];
  $('hand').replaceChildren(); els.clear(); setScreen('play'); banner(`Level ${(lvl() ? G.lv : G.level) + 1}`); beginPlan();
}
const waveAt = w => { if (w >= waves()) return null; if (lvl()) return K.waveOf(lvl(), w); const c = ROADS[G.road.cond], g = G.mode === 'daily' ? gimmickOf(G.day) : null, r = rng(hash(`${G.seed}|wave|${G.level}|${w}`)); return makeWave(tier(), w, waves(), G.road.foes, G.road.boss, r, (c.count || 1) * (g?.count || 1)); };
function beginPlan() {
  Object.assign(G, { phase: 'plan', stage: 'plan', leaks: 0, played: 0, spells: 0, towersPlayed: 0, rang: false, twice: false, permit: false, drumK: 0, next: waveAt(G.wave), after: waveAt(G.wave + 1), ducks: [] });
  G.energy = ENERGY + towers('wheel').length + (owns('fuse') && !G.wave ? 2 : 0); const r = R('duck'); if (sim.opt.gim === 'duck') G.ducks.push({ s: lerp(12, sim.world.len - 8, r()), t: lerp(4, 9, r()) }); if (owns('duckling') && G.wave === waves() - 1) G.ducks.push({ s: sim.world.len * 0.55, t: 9 });
  draw(HAND + (owns('watch') ? 1 : 0) + towers('sign').reduce((a, t) => a + (t.lv > 1 ? 2 : 1), 0)); foePanel(); show('bStart'); $('bStart').textContent = 'Start wave'; save();
  if (!store.get('taught2', false)) tip('Place towers and traps. Save energy for spells during the wave.');
}
const towers = id => sim.towers.filter(t => t.id === id);
function startWave() {
  if (G.phase !== 'plan') return; cancelDrag(); tip(''); G.phase = 'wave'; show('bStart', false); G.queue = G.next.slice(); G.wt = 0; sim.beginWave(); const boss = G.wave === waves() - 1; const chief = boss && G.road.boss; for (const q of G.next) if (!K.camp.seen.includes(q.k)) K.camp.seen.push(q.k); banner(chief ? KINDS[chief].name : boss ? 'Last wave' : `Wave ${G.wave + 1}`); sfx(chief ? 'boss' : 'wave'); foePanel(); refresh();
  if (!store.get('taught2', false)) { tip('Drag spells onto the gnomes'); store.set('taught2', true); }
}
function stepRun(h) {
  if (G.chain && (G.chainT -= h) < 0) { G.chain = 0; show('chain', false); }
  if (G.phase === 'plan') { if ((G.mark = (G.mark || 0) - h) < 0) { G.mark = 0.9; for (const d of G.ducks) fx.ring(sim.world.at(d.s), 4.4, 0xffd04a, 0.9, 1.2); } return; }
  if (G.phase === 'wave') {
    G.wt += h; while (G.queue.length && G.queue[0].t < G.wt) { const q = G.queue.shift(), n = G.spawned = (G.spawned || 0) + 1, sh = ROADS[G.road.cond].shields; sim.enter(q.k, sh && n % sh === 0 ? { shield: true } : null); }
    for (const d of G.ducks) if (!d.done && G.wt > d.t) { d.done = true; sim.cast(mk('duck'), { s: d.s, lat: 0 }); }
    if (G.wt > 70) for (const g of sim.g) if (!g.sunk) { g.sunk = true; sim.topple(g); if (!g.dead) g.c.setCollisionGroups(0); } // Failsafe: no wave runs forever.
    if (!G.queue.length && !sim.born.length && !sim.g.some(g => g.st !== 3)) { G.phase = 'clear'; G.wt = 1.1; }
  } else if (G.phase === 'clear' && (G.wt -= h) <= 0) endWave();
}
function endWave() {
  cancelDrag(); sim.endWave(); G.hist[G.level].push(G.leaks ? 'y' : 'g'); if (!G.leaks) G.score += 50 * (G.level + 1); money(G.leaks ? 5 : 9); sfx('clear');
  const keep = []; for (const c of G.hand) { delete c.wild; if (has(c, 'Fleeting')) exhaust(c, false); else if (has(c, 'Keep')) keep.push(c); else G.disc.push(c); } G.hand = keep; rebuildHand();
  G.wave++; if (G.wave >= waves()) return levelDone(); if (G.wave % 2 === 0) { G.phase = 'choice'; pickNew('Add a card', beginAgain); } else beginPlan();
}
function beginAgain() { setScreen('play'); beginPlan(); }
function pickNew(title, then, boost = 0) {
  const o = lvl() ? offerCards(R('offer'), owns('lens') ? 4 : 3, 0.6 + G.lv / 40, K.cards()).map(c => ({ ...c, up: c.up || K.isUp(c.id) })) : offerCards(R('offer'), owns('lens') ? 4 : 3, G.level + boost), ahead = [waveAt(G.wave), waveAt(G.wave + 1)].filter(Boolean).flat();
  choose(title, o.map(c => { const b = el('button', 'offer', cardEl(c, 'span', G.wave < waves() ? ahead : null), defsEl(termsOf(c))); b.onclick = once(() => { G.deck.push(c); if (G.phase === 'choice' && G.wave < waves()) G.disc.push(c); then(); }); return b; }), { cls: 'cards', note: lvl() ? 'For this level only' : '', buttons: [[lvl() ? 'Skip for 8 coins' : 'Skip for 8 gold', once(() => { money(8); then(); })], ['View deck', () => viewCards('Deck', G.deck, 'choice')]] });
}
function levelDone() {
  G.phase = 'choice'; for (const c of G.deck) { if (c.tmp) { c.up = false; delete c.tmp; } delete c.wild; } Object.assign(G, { draw: [], hand: [], disc: [], exh: [] }); rebuildHand(); G.score += 250 * (G.level + 1);
  if (lvl()) { G.score += G.lives * 50; return finish(true); } if (G.level === levels() - 1) { G.score += G.lives * 100; return finish(true); }
  const hard = ROADS[G.road.cond].hard; money(hard ? 20 : 55); G.lives += owns('acorn') ? 6 : 3;
  const on = () => { G.level++; G.wave = 0; G.hist.push([]); openShop(); }; pickNew('Boss down: add a card', () => (hard ? chooseTrinket('Choose a trinket', on) : on()), 2);
}

/* ---------- Workshop ---------- */
function openShop() {
  G.stage = 'shop'; save(); const r = R('shop'), t = shuffle(Object.keys(TRINKETS).filter(x => !owns(x)), r)[0]; G.shop = { cards: offerCards(r, 3, G.level + 1), trinket: t, eng: ENGRAVE[Math.floor(r() * ENGRAVE.length)], done: {} }; shop();
}
function shop() {
  const S = G.shop, buy = (key, price, f) => () => { if (screen_ !== 'choice' || S.done[key] || G.gold < price) return; unlock(); f(() => { G.gold -= price; S.done[key] = true; sfx('gold'); shop(); }); };
  const price = n => el('strong', G.gold < n ? 'no' : '', `${n} gold`), items = [];
  S.cards.forEach((c, i) => { const p = PRICE.card[Math.max(0, def(c).rar)] + (c.up ? 15 : 0), b = el('button', 'offer', cardEl(c, 'span'), price(p)); b.title = termsOf(c).map(k => `${k}: ${KEYWORDS[k]}`).join('\n'); b.disabled = !!S.done['c' + i] || G.gold < p; b.onclick = buy('c' + i, p, ok => { G.deck.push(c); ok(); }); items.push(b); });
  const rm = PRICE.remove + G.removed * 15, list = el('div', 'services'), row = (key, name, text, p, f, off) => { const b = el('button', 'service', el('span', '', el('b', '', name), el('small', '', text)), price(p)); b.disabled = !!S.done[key] || G.gold < p || !!off; b.onclick = buy(key, p, f); list.append(b); };
  const pickFor = (title, cards, faceOf, act) => ok => viewCards(title, cards, 'choice', c => { act(c); ok(); }, faceOf);
  if (S.trinket) row('t', TRINKETS[S.trinket].name, TRINKETS[S.trinket].text, PRICE.trinket, ok => { G.trinkets.push(S.trinket); ok(); });
  row('u', 'Upgrade a card', 'Shows each card as it would become', PRICE.upgrade, pickFor('Upgrade a card', G.deck.filter(c => !c.up), c => ({ ...c, up: true }), c => { c.up = true; }));
  row('e', `Engrave ${S.eng}`, KEYWORDS[S.eng], PRICE.engrave, pickFor(`Engrave ${S.eng}`, G.deck.filter(c => canEngrave(c, S.eng)), c => ({ ...c, eng: [...c.eng, S.eng] }), c => { c.eng.push(S.eng); }));
  row('r', 'Remove a card', 'Takes it out of the deck', rm, pickFor('Remove a card', G.deck, null, c => { G.deck = G.deck.filter(x => x !== c); G.removed++; }), G.deck.length <= 5);
  row('l', '3 lives', `You have ${G.lives}`, PRICE.lives, ok => { G.lives += 3; ok(); });
  choose('Workshop', [...items, list], { cls: 'shop', buttons: [['Next level', once(nextRoad), 'go'], ['View deck', () => viewCards('Deck', G.deck, 'choice')]] });
}
let backTo = 'play';
function viewCards(title, cards, back, onPick = null, faceOf = null) {
  backTo = back; $('dTitle').textContent = title; const extra = $('dFacts'); extra.replaceChildren(); if (!onPick && G.kit) for (const o of [KITS[G.kit], ...G.trinkets.map(t => TRINKETS[t])]) extra.append(el('div', '', el('dt', '', o.name), el('dd', '', ...rich(o.text))));
  $('deckList').replaceChildren(...cards.map(c => { const e = cardEl(faceOf ? faceOf(c) : c, onPick ? 'button' : 'span'); e.title = termsOf(c).map(k => `${k}: ${KEYWORDS[k]}`).join('\n'); if (onPick) e.onclick = () => { if (screen_ !== 'deck') return; screen_ = back; onPick(c); }; return e; })); if (!cards.length) $('deckList').append(el('p', '', 'No cards')); $('bBack').textContent = onPick ? 'Cancel' : 'Back'; setScreen('deck');
}

/* ---------- Saving ---------- */
const slot = () => (G.mode === 'camp' ? 'camprun' : 'run2');
function save() {
  const ix = c => G.deck.indexOf(c), pile = p => p.map(ix).filter(i => i >= 0), pick = ['mode', 'seed', 'target', 'day', 'kit', 'trinkets', 'gold', 'lives', 'level', 'wave', 'score', 'falls', 'best', 'far', 'hist', 'deck', 'road', 'energy', 'stage', 'removed', 'umbrella', 'anvil', 'lv', 'built', 'cast'];
  store.set(slot(), { ...Object.fromEntries(pick.map(k => [k, G[k]])), piles: ['draw', 'hand', 'disc', 'exh'].map(k => pile(G[k])), junk: [...G.draw, ...G.hand, ...G.disc].filter(c => c.junk).length, towers: sim.towers.map(t => [t.pad.i, pile(t.cards)]), traps: sim.traps.map(t => [ix(t.card), t.s, t.lat]) });
}
function restore(s) {
  Object.assign(G, s); if (s.stage === 'plan') {
    openRoad(s.road); ['draw', 'hand', 'disc', 'exh'].forEach((k, i) => { G[k] = s.piles[i].map(n => G.deck[n]); }); for (let i = 0; i < s.junk; i++) G.disc.push({ ...mk('rust'), junk: true });
    for (const [p, cs] of s.towers) for (const c of cs) sim.addTower(sim.world.pads[p], G.deck[c]); for (const [c, at, lat] of s.traps) if (G.deck[c]) sim.addTrap(G.deck[c], { s: at, lat });
    const hand = G.hand; G.hand = []; setScreen('play'); const e = s.energy, D = G.draw; G.draw = []; const X = G.disc; G.disc = []; beginPlan(); G.draw = D; G.disc = X; G.energy = e; G.hand = hand; rebuildHand(); save(); return;
  }
  newSim(G.seed, {}); if (s.stage === 'shop') openShop(); else nextRoad();
}

/* ---------- Piles ---------- */
function draw(n) {
  for (let i = 0; i < n && G.hand.length < HANDMAX; i++) { if (!G.draw.length) { const back = G.disc.filter(c => c.used !== wkey()); if (!back.length) break; G.draw = shuffle(back, R('shuffle' + G.played + G.disc.length)); G.disc = G.disc.filter(c => c.used === wkey()); } const c = G.draw.pop(); if (sim.opt.gim === 'wild') c.wild = Math.floor(R('wild' + G.hand.length + G.draw.length + G.played)() * 4); G.hand.push(c); addHand(c, i); }
  fan();
}
const gain = n => { G.energy += n; sfx('energy'); refresh(); };
function exhaust(c, visible = true) { if (!c.copy && !c.junk) G.exh.push(c); if (visible && owns('lantern')) draw(1); }
function cost(c) {
  if (c.copy) return 0; let n = c.wild ?? baseCost(c); if (!G || !G.hand.includes(c)) return n; if (def(c).type === 'tower') { if (G.permit) return 0; if (G.kit === 'tinker' && !G.towersPlayed) n--; } return Math.max(0, n);
}
const blocked = c => (has(c, 'Unplayable') ? 'Cannot be played' : def(c).type === 'spell' && G.phase !== 'wave' ? 'Only during a wave' : cost(c) > G.energy ? `Costs ${cost(c)} energy` : def(c).type === 'tower' && !freePads(c).length ? 'No free pad' : '');

// Resolves a card. at: pad for towers, road position for the rest.
function play(c, at, bot = false) {
  const d = def(c), pay = cost(c); if (blocked(c)) return false; G.energy -= pay; G.hand.splice(G.hand.indexOf(c), 1); els.get(c)?.remove(); els.delete(c); sfx('play');
  const boost = has(c, 'Combo') && G.played ? 1.5 : 1; let gone = false;
  if (d.type === 'tower') { if (owns('anvil') && !G.anvil) { G.anvil = true; if (!c.up) { c.up = true; c.tmp = true; } } G.permit = false; G.towersPlayed++; G.built++; sim.addTower(at, c); gone = true; }
  else if (d.type === 'trap') sim.addTrap(c, at);
  else if (d.type === 'spell') { G.spells++; G.cast++; sim.cast(c, at, boost); if (G.twice) { G.twice = false; let t = 0.55; sim.act.push({ step: h => (t -= h) > 0 || (sim.cast(c, at, boost), false) }); } if (G.kit === 'brawler' && G.spells % 3 === 0) gain(1); if (['tilt', 'hole', 'duck'].includes(c.id) && !bot) slowmo(0.4, 0.5); }
  G.played++; c.used = wkey(); if (G.drumK) sim.drum += G.drumK;
  if (has(c, 'Echo') && !c.copy && c.echoed !== wkey()) { c.echoed = wkey(); const q = { ...mk(c.id, c.up, c.eng.slice()), copy: true }; if (G.hand.length < HANDMAX) { G.hand.push(q); addHand(q); } }
  if (!gone) { delete c.wild; if (has(c, 'Exhaust') || c.copy) exhaust(c); else G.disc.push(c); }
  if (c.id === 'battery') gain(val(c, 2, 3)); else if (c.id === 'plan') draw(val(c, 3, 4)); else if (c.id === 'over') sim.over = val(c, 2, 3); else if (c.id === 'drums') G.drumK = (G.drumK || 0) + val(c, 0.12, 0.18); else if (c.id === 'permit') G.permit = true; else if (c.id === 'twice') G.twice = true;
  else if (c.id === 'crank') sim.crank(); else if (c.id === 'prism') { sim.prism = true; sfx('energy'); }
  else if (c.id === 'tools') { for (const x of G.hand) if (!x.up && !x.junk) { x.up = true; x.tmp = true; } rebuildHand(); }
  else if (c.id === 'swap') { const n = G.hand.length + val(c, 0, 1); for (const x of G.hand) { delete x.wild; if (x.copy) continue; G.disc.push(x); } G.hand = []; rebuildHand(); draw(n); }
  if (has(c, 'Quick')) draw(1); fan(); return true;
}
const wkey = () => G.level * 100 + G.wave;

/* ---------- End of a run ---------- */
function finish(won) {
  if (G.phase === 'over') return; if (!won) G.hist[G.level].push('r'); G.won = won; store.set(slot(), null); cancelDrag(); const L = lvl(), res = L && K.complete(L, { lost: K.LIVES - G.lives, best: G.best, built: G.built, cast: G.cast, gold: G.gold }, won), key = L ? 'camp.' + G.lv : G.mode === 'daily' ? 'daily2.' + G.day : 'best2', old = store.get(key, 0); if (G.score > old) store.set(key, G.score); if (won && !L) store.set('wins', store.get('wins', 0) + 1);
  sfx(won ? 'clear' : 'over'); if (won) for (let i = 0; i < 4; i++) fx.confetti(sim.world.at(sim.world.len * (0.2 + i * 0.2)), 60); else slowmo(0.25, 1.2); focusOn(sim.world.home, 1.6); G.phase = 'over'; const run = G;
  setTimeout(() => {
    if (G !== run) return; $('over').classList.toggle('camp', !!L); show('oCamp', !!L); show('oSquares', !L); show('bMap', !!L); show('bNext', !!L && won && G.lv + 1 < K.LEVELS.length); $('bAgain').className = L && won ? '' : 'go'; show('bMenu', !L); show('bCopy', !L); if (L) $('oCamp').replaceChildren(...ui.results(L, res)); $('oTitle').textContent = L ? (won ? `Level ${G.lv + 1} done` : `Lost at wave ${Math.min(G.wave + 1, waves())} of ${waves()}`) : won ? (G.mode === 'daily' ? 'Daily complete' : 'Run complete') : `Level ${G.level + 1}, wave ${Math.min(G.wave + 1, waves())}`; $('oScore').textContent = fmt(G.score); $('oSquares').replaceChildren(...G.hist.filter(l => l.length).map(l => el('div', '', ...l.map(h => el('i', h)))));
    const rows = [['Kit', KITS[G.kit]?.name || 'None'], ['Gnomes knocked off', G.falls], ['Best chain', G.best], ['Longest flight', G.far.toFixed(1) + ' m'], ['Personal best', fmt(Math.max(old, G.score))]]; if (L) rows.splice(0, 1, ['Lives lost', K.LIVES - G.lives]), rows.push(['Coins earned', `+${res.coins}`]); if (G.mode === 'daily') rows.unshift(['Daily', gimmickOf(G.day).name]); if (G.target) rows.push(['Target', fmt(G.target)]);
    $('oStats').replaceChildren(...rows.map(([a, b]) => el('div', '', el('dt', '', a), el('dd', '', String(b))))); if (G.score > 0 && !L) try { history.replaceState(null, '', challenge()); } catch { /* sandboxed */ } setScreen('over'); repFlush();
  }, won ? 2200 : 1500);
}
const challenge = () => (G.mode === 'daily' ? `#day-${G.day}-${G.score}` : `#beat-${G.seed.toString(36)}-${G.score}`);
function readChallenge() { let m = /^#beat-([0-9a-z]+)-(\d+)$/.exec(location.hash); if (m) return { mode: 'random', seed: parseInt(m[1], 36), target: +m[2] }; m = /^#day-(\d{4}-\d\d-\d\d)-(\d+)$/.exec(location.hash); return m && !Number.isNaN(Date.parse(m[1])) ? { mode: 'daily', day: m[1], seed: hash('daily-' + m[1]), target: +m[2] } : null; }
const framed = () => { try { return window.self !== window.top || !!window.claude; } catch { return true; } };
function shareText() { const s = { g: '🟩', y: '🟨', r: '🟥' }, head = G.mode === 'daily' ? `Gnomefall ${G.day} · ${gimmickOf(G.day).name}` : `Gnomefall · ${KITS[G.kit]?.name}`; return `${head}\nScore ${fmt(G.score)} · ${G.won ? 'Complete' : `Level ${G.level + 1}/${levels()}`} · Chain ${G.best}\n${G.hist.filter(l => l.length).map(l => l.map(h => s[h]).join('')).join('\n')}${framed() ? '' : '\n' + location.origin + location.pathname + challenge()}`; }
async function copyResult() { const b = $('bCopy'); try { await navigator.clipboard.writeText(shareText()); b.textContent = 'Copied'; } catch { const t = el('textarea'); t.value = shareText(); document.body.append(t); t.select(); b.textContent = document.execCommand('copy') ? 'Copied' : 'Copy blocked'; t.remove(); } setTimeout(() => { b.textContent = 'Copy result'; }, 1600); }

/* ---------- Interface ---------- */
function setScreen(s) { screen_ = s; for (const k of ['title', 'choice', 'deck', 'pause', 'over', 'map', 'level', 'build', 'guide']) show(k, k === s); show('hud', !!G && (s === 'play' || s === 'pause' || (s === 'deck' && backTo === 'play'))); show('info', false); if (s !== 'play') tip(''); }
function tip(t) { $('tip').replaceChildren(...(t instanceof Node ? [t] : [t])); $('tip').classList.toggle('big', t instanceof Node); show('tip', !!t); }
function flashTip(t) { tip(t); clearTimeout(tip.t); tip.t = setTimeout(() => !drag && tip(''), 1100); }
function cardTip(c) { const d = def(c), wave = G.next || [], a = d.f ? names(d, wave, v => v >= 1.4) : '', z = d.f ? names(d, wave, v => v <= 0.7) : '', why = blocked(c), w = el('div', 'cardtip', el('div', 'full', el('b', '', def(c).name + (c.up ? '+' : '')), el('p', '', ...(words(c).length ? [el('i', '', words(c).join('. ') + '. ')] : []), ...rich(textOf(c)))), defsEl(termsOf(c).filter(k => !small() || !TYPES[k.toLowerCase()]))); if (a) w.append(el('p', 'good', 'Strong against ' + a)); if (z) w.append(el('p', 'bad', 'Weak against ' + z)); if (why) w.append(el('strong', '', why)); return w; }
function banner(t) { const b = $('banner'); b.textContent = t; b.hidden = true; void b.offsetWidth; b.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => { b.hidden = true; }, 1500); }
const pops = []; let popI = 0;
function pop(p, text, cls = '') { const s = gfx.project({ x: p.x, y: Math.max(p.y, p.ry ?? p.y), z: p.z }); let o = pops[popI]; if (!o) { o = pops[popI] = el('b'); $('pops').append(o); } popI = (popI + 1) % 18; o.textContent = text; o.className = cls; const x = s.x * innerWidth, y = (1 - s.y) * innerHeight; o.animate([{ opacity: 1, transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(1.5)` }, { opacity: 1, transform: `translate(${x}px,${y - 26}px) translate(-50%,-50%) scale(1)`, offset: 0.25 }, { opacity: 0, transform: `translate(${x}px,${y - 62}px) translate(-50%,-50%)` }], { duration: 900, easing: 'ease-out' }); }
// Coming wave: who, how many, what they do and what beats them.
function foePanel() {
  const box = $('foes'), c = ROADS[G.road.cond], g = G.mode === 'daily' ? gimmickOf(G.day) : null, planning = G.phase === 'plan'; box.classList.toggle('mini', !planning); box.replaceChildren();
  if (planning) for (const o of [g, G.road.cond !== 'quiet' && c]) if (o) box.append(el('p', 'cond', el('b', '', o.name), ' ' + o.text));
  if (planning && G.road.haz) box.append(el('p', 'cond', el('b', '', HAZARDS[G.road.haz].name), ' ' + HAZARDS[G.road.haz].text)); const full = tally(G.next).length < (innerHeight > 820 ? 5 : 3);
  const row = ([k, n]) => { const F = KINDS[k], b = el('button', 'foe' + (F.boss ? ' boss' : ''), picture(face[k]), el('b', '', planning && !small() ? `${F.name}${n > 1 ? ' ×' + n : ''}` : String(n))); if (planning && !small()) b.append(...(full ? [el('span', '', F.text)] : []), traitRows(k)); b.setAttribute('aria-label', `${n} ${F.name}`); b.onclick = () => tip(el('div', 'cardtip', el('b', '', F.name), el('p', '', F.text), traitRows(k))); b.onpointerleave = () => !drag && tip(''); return b; };
  box.append(el('div', 'rows', ...tally(G.next).map(row))); if (planning && G.after) box.append(el('div', 'after', el('span', '', 'Next'), ...tally(G.after).map(([k, n]) => el('span', '', picture(face[k]), String(n)))));
}
const els = new Map();
function addHand(c, i = 0) { const e = cardEl(c); els.set(c, e); e.classList.add('new'); e.style.animationDelay = i * 0.05 + 's'; e.addEventListener('animationend', () => e.classList.remove('new'), { once: true }); setTimeout(() => e.classList.remove('new'), 400 + i * 50); e.addEventListener('pointerdown', ev => grab(ev, c)); e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse' && !drag) tip(cardTip(c)); }); e.addEventListener('pointerleave', () => { if (!drag) tip(''); }); $('hand').append(e); sfx('draw'); }
function fan() { const n = G.hand.length, w = small() ? 76 : 138, room = innerWidth - (small() ? 12 : 300), gap = n > 1 ? Math.min(6, (room - w * n) / (n - 1)) : 0; G.hand.forEach((c, i) => { const k = i - (n - 1) / 2, e = els.get(c); if (!e) return; e.style.setProperty('--r', k * 1.5 + 'deg'); e.style.setProperty('--y', k * k * 1.8 + 'px'); e.style.marginLeft = i ? gap + 'px' : 0; }); refresh(); }
function rebuildHand() { $('hand').replaceChildren(); els.clear(); G.hand.forEach(c => addHand(c)); fan(); }
function refresh() { for (const c of G.hand) { const e = els.get(c); if (!e) continue; const why = blocked(c); e.classList.toggle('wait', why === 'Only during a wave'); e.classList.toggle('poor', !!why && why !== 'Only during a wave'); const q = e.querySelector('em'), n = cost(c); q.textContent = has(c, 'Unplayable') ? '–' : n; q.classList.toggle('less', n < baseCost(c)); e.querySelector('.fit')?.remove(); if (G.next) e.append(fitEl(def(c), G.next)); } }
const last = {};
function setText(id, v) { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } }
function hudTick() {
  setText('hLevel', lvl() ? G.lv + 1 : `${G.level + 1}/${levels()}`); setText('hWave', `${Math.min(G.wave + 1, waves())}/${waves()}`); setText('hLives', G.lives); setText('hGold', G.gold); setText('hScore', fmt(G.score)); setText('eNum', G.energy); setText('nDraw', G.draw.length); setText('nDisc', G.disc.length);
  const k = sim.g.find(g => g.k.boss && g.st !== 3); if (!!k === $('boss').hidden) show('boss', !!k); if (k) { setText('bossN', `${k.k.name} wobble`); setText('bossW', Math.round(k.w * 100) + '%'); $('bossBar').style.transform = `scaleX(${clamp(k.w / 4)})`; }
}

/* ---------- Dragging and aiming ---------- */
let drag = null; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function ground(x, y) { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, gfx.cam); let h = 1.2, n = null; for (let i = 0; i < 3; i++) { plane.constant = -h; if (!ray.ray.intersectPlane(plane, hit)) return null; n = sim.world.near(hit.x, hit.z); h = n.y; } return { ...n, x: hit.x, y: h, z: hit.z }; }
function grab(ev, c) {
  if (screen_ !== 'play' || G.phase === 'over') return; ev.preventDefault(); unlock(); if (drag?.sel && drag.c === c) { cancelDrag(); return; } cancelDrag();
  const why = blocked(c); if (why) { sfx('deny'); els.get(c).animate([{ translate: '-6px' }, { translate: '6px' }, { translate: '0' }], 160); if (ev.pointerType === 'mouse') flashTip(why); else tip(cardTip(c)); return; }
  drag = { c, d: def(c), x0: ev.clientX, y0: ev.clientY, moved: false, sel: false, touch: ev.pointerType === 'touch', at: null }; sfx('card'); tip(cardTip(c));
}
function cancelDrag() { if (!drag) return; els.get(drag.c)?.classList.remove('held', 'sel'); drag.ghost?.removeFromParent(); drag = null; aim.hide(); tip(''); }
const inHand = y => y > $('hand').getBoundingClientRect().top - 6;
function aimAt(x, y) {
  const { d, c } = drag; if (!drag.sel && drag.touch) y -= 46; if (inHand(y + (drag.touch && !drag.sel ? 46 : 0))) { drag.at = null; aim.hide(); if (drag.ghost) drag.ghost.visible = false; if (d.type === 'tower') { aim.begin(0xffffff); aim.pads(freePads(c)); } return; }
  const g = ground(x, y); drag.at = null; const a = d.aim || 'all'; if (d.type !== 'tower' && a === 'all') { drag.at = { s: 0, lat: 0, x: 0, z: 0 }; aim.hide(); return; } if (!g) return; const W = sim.world;
  if (d.type === 'tower') {
    aim.begin(0xffffff); const free = freePads(c); aim.pads(free); let best = null, bd = 3.4; for (const p of free) { const q = Math.hypot(p.x - g.x, p.z - g.z); if (q < bd) { bd = q; best = p; } }
    if (best) { drag.at = best; aim.arrowAt({ x: best.x + best.fwd.x * PAD_OFF, y: best.y, z: best.z + best.fwd.z * PAD_OFF }, best.yaw + (c.id === 'magnet' ? Math.PI : 0), 1.1); if (!drag.ghost) { drag.ghost = build[c.id]().group; gfx.scene.add(drag.ghost); } drag.ghost.visible = !best.tower; drag.ghost.position.set(best.x, best.y + 0.35, best.z); drag.ghost.rotation.y = best.yaw; } else if (drag.ghost) drag.ghost.visible = false; return;
  }
  if (g.d > HALF + 3) { aim.begin(0xff6a5a); aim.circle(g, 1); return; }
  const s = clamp(g.s, 1, W.len - 1), p = W.at(s), lat = clamp(g.lat, -HALF, HALF), free = d.type !== 'trap' || ['ice', 'tar', 'puddle', 'coals'].includes(c.id) || sim.trapFree(s, c.id); aim.begin(free ? 0xffffff : 0xff6a5a); if (free) drag.at = { s, lat, x: g.x, z: g.z }; const sd = g.lat >= 0 ? 1 : -1, yaw = Math.atan2(-p.r.x * sd, -p.r.z * sd);
  if (a === 'side') { aim.road(W, s - d.len / 2, s + d.len / 2, HALF); aim.arrowAt(p, yaw, 1.1); } else if (a === 'circle') aim.circle(p, d.len * (G.kit === 'pyro' && /Blast/.test(d.text) ? 1.25 : 1)); else if (a === 'spot') aim.circle(W.at(s, lat), d.len); else if (a === 'wall') aim.road(W, s - 0.4, s + 0.4, HALF + 0.2); else { aim.road(W, s - d.len, s, 1.4); const q = W.at(Math.max(s - d.len * 0.5, 0)); aim.arrowAt(q, Math.atan2(-q.t.x, -q.t.z), 1.1); }
}
const freePads = c => sim.world.pads.filter(p => !p.tower || (p.tower.id === c.id && p.tower.lv < 3 && !['wheel', 'sign', 'metro'].includes(c.id)));
function playCard() { const { c, at } = drag; if (!at) { cancelDrag(); return false; } cancelDrag(); return play(c, at); }
addEventListener('pointermove', e => { if (!drag) return; if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 9) { drag.moved = true; if (!drag.sel) els.get(drag.c)?.classList.add('held'); } if (drag.moved || drag.sel) aimAt(e.clientX, e.clientY); });
addEventListener('pointerup', e => {
  if (!drag) return; if (drag.sel) { if (e.target.closest?.('button')) return; aimAt(e.clientX, e.clientY); if (drag.at) playCard(); else cancelDrag(); return; }
  if (!drag.moved) { drag.sel = true; els.get(drag.c)?.classList.add('sel'); if (drag.d.type === 'tower') { aim.begin(0xffffff); aim.pads(freePads(drag.c)); } return; }
  if (inHand(e.clientY) || !drag.at) cancelDrag(); else playCard();
});
addEventListener('pointercancel', cancelDrag); addEventListener('contextmenu', e => { e.preventDefault(); cancelDrag(); });
$('view').addEventListener('pointerdown', e => {
  unlock(); if (screen_ !== 'play' || drag) return; show('info', false); tip(''); const g = ground(e.clientX, e.clientY); if (!g) return; let b = null, bd = 2; for (const t of sim.towers) { const q = Math.hypot(t.pad.x - g.x, t.pad.z - g.z); if (q < bd) { bd = q; b = t; } } if (!b) return;
  const s = gfx.project({ x: b.pad.x, y: b.pad.y + 3, z: b.pad.z }), i = $('info'); i.replaceChildren(el('b', '', `${CARDS[b.id].name}, level ${b.lv}`), el('span', '', b.stun > 0 ? 'Jammed' : textOf(mk(b.id, b.lv > 1)).replace(/\*/g, ''))); i.style.left = clamp(s.x * innerWidth, 130, innerWidth - 130) + 'px'; i.style.top = Math.max((1 - s.y) * innerHeight, 150) + 'px'; show('info');
});
addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p') { if (drag) cancelDrag(); else if (screen_ === 'play') pause(); else if (screen_ === 'pause') resume(); else if (screen_ === 'deck') $('bBack').click(); else if (screen_ === 'level') $('bLevelBack').click(); else if (screen_ === 'build') $('bDone').click(); else if (screen_ === 'guide') $('bGuideBack').click(); }
  else if (screen_ === 'play' && e.key >= '1' && e.key <= '9') { const c = G.hand[e.key - 1]; if (c) { grab({ preventDefault() {}, clientX: 0, clientY: 0, pointerType: 'mouse' }, c); if (drag) { drag.sel = true; els.get(c).classList.add('sel'); if (drag.d.type === 'tower') { aim.begin(0xffffff); aim.pads(freePads(c)); } } } } else if (e.key === ' ' && screen_ === 'play') { e.preventDefault(); startWave(); }
});
function pause() { cancelDrag(); $('bQuit').textContent = lvl() ? 'End level' : 'End run'; setScreen('pause'); } function resume() { setScreen('play'); }
const TIERS = ['low', 'medium', 'high']; let gq = store.get('gfx', 'auto');
function labels() { $('bSound').textContent = 'Sound ' + (audio.on ? 'on' : 'off'); $('bGfx').textContent = 'Graphics: ' + gq; $('bSpeed').textContent = fast ? '2×' : '1×'; }
function applyGfx() { gfx.auto = gq === 'auto'; if (gq !== 'auto') gfx.setTier(TIERS.indexOf(gq)); labels(); }
function click(id, f) { $(id).addEventListener('click', e => { unlock(); e.currentTarget.blur(); f(); }); }
const campSeed = n => K.LEVELS[n].seed, playLevel = (n, saved = null) => { ui.leave(); start('camp', campSeed(n), { lv: n, saved }); const F = rig.fit; Object.assign(rig, { c: F.c.clone(), d: F.d * 1.15, az: F.az + 0.1, pt: F.pt, ft: 0 }); };
const toMap = n => { G = null; ts = 1; ui.open(n); };
function menu() {
  ui.leave(); G = null; ts = 1; gfx.mood('day'); newSim(Math.floor(Math.random() * 1e9), { pads: 14 }); demo.t = 0; setScreen('title'); show('menu'); show('status', false); const run = store.get('run2', null), m = readChallenge(), g = gimmickOf(today());
  $('bCamp').textContent = K.camp.top ? `Campaign: level ${Math.min(K.camp.top + 1, K.LEVELS.length)}` : 'Campaign'; $('bCamp').className = m ? '' : 'go'; show('bCont', !!run); if (run) $('bCont').textContent = `Continue run, level ${run.level + 1}`; $('bDaily').textContent = `Daily: ${g.name}`;  show('bBeat', !!m); if (m) { $('bBeat').textContent = `Beat ${fmt(m.target)}`; $('bBeat').onclick = () => { unlock(); start(m.mode, m.seed, m); }; } $('daily').textContent = g.text;
  $('bests').replaceChildren(...[['Best run', fmt(store.get('best2', 0))], ['Best today', fmt(store.get('daily2.' + today(), 0))], ['Wins', store.get('wins', 0)]].filter(x => x[1] && x[1] !== '0').map(([a, v]) => el('div', '', el('dt', '', a), el('dd', '', String(v)))));
}

/* ---------- Title demo: the game plays itself ---------- */
const demo = { t: 0, s: 0, c: 0 };
function stepDemo(h) {
  if (!demo.t) for (const [i, id] of [[1, 'hose'], [2, 'glove'], [3, 'tesla'], [4, 'wrecker'], [5, 'spinner'], [6, 'hammer'], [7, 'cannon']]) if (sim.world.pads[i]) sim.addTower(sim.world.pads[i], mk(id));
  demo.t += h; sim.wt = 0; if ((demo.s -= h) < 0) { demo.s = 0.5; if (sim.g.length < 60) sim.spawn(['gnome', 'gnome', 'gnome', 'runner', 'powder', 'balloon', 'brute', 'shield', 'piper', 'cleat', 'totem', 'iron', 'ember', 'diver', 'icicle', 'pogo', 'wizard', 'janitor'][Math.floor(rand(18))], demo.t < 0.5 ? rand(5, 40) : 0.4); }
  if ((demo.c -= h) < 0) { demo.c = 2.6; const b = crowd(); if (b) sim.cast(mk(['bomb', 'shove', 'twister', 'boulder', 'duck', 'lightning', 'flood'][Math.floor(rand(7))]), b); }
}
function crowd(r = 2.5) { let b = null, n = -1; for (const g of sim.g) { if (g.st === 3 || g.s < 2) continue; const k = sim.g.reduce((a, o) => a + (o.st !== 3 && Math.abs(o.s - g.s) < r ? Math.min(o.k.cost || 6, 5) : 0), 0) + g.s * 0.04; if (k > n) { n = k; b = g; } } return b && { s: clamp(b.s + 0.6, 2, sim.world.len - 2), lat: b.lane || 0.3, x: b.x, z: b.z, n }; }

/* ---------- Autoplayer, used for balance: __gnomefall.bot.on = true ---------- */
const bot = { t: 0, on: false, skill: 1 };
function stepBot(h) {
  if (screen_ === 'choice') {
    const it = [...$('cItems').querySelectorAll('button:not(:disabled)')], row = $('cRow').children; if (G.shop && $('cTitle').textContent === 'Workshop') { const s = it.filter(b => b.className !== 'offer' && !/Remove/.test(b.textContent)); if (s.length && rand() < 0.9) return s[Math.floor(rand(s.length))].click(); return row[0].click(); }
    if (bot.kit && !G.kit) { const i = Object.keys(KITS).indexOf(bot.kit); return it[i].click(); } const w = b => (b.querySelector('.tower') ? 2.2 : b.querySelector('.trap') ? 1.4 : 1) * rand(0.5, 1); it.sort((a, b) => w(b) - w(a)); if (it.length) return it[0].click(); return row[0]?.click();
  }
  if (screen_ === 'deck') { const l = $('deckList').querySelectorAll('button'); return l.length ? l[Math.floor(rand(l.length))].click() : $('bBack').click(); }
  if (screen_ !== 'play' || G.phase === 'over' || G.phase === 'clear' || (bot.t -= h) > 0) return; bot.t = G.phase === 'plan' ? 0.05 : 0.3 / bot.skill;
  const ok = G.hand.filter(c => !blocked(c)), L = sim.world.len, by = t => ok.filter(c => def(c).type === t);
  if (G.phase === 'plan') {
    by('tower').sort((a, b) => K.suits(b.id, G.next) - K.suits(a.id, G.next)); for (const c of ok) if (['battery', 'plan', 'permit', 'over', 'tools'].includes(c.id) && (c.id !== 'plan' || G.energy > 1) && (c.id !== 'over' || sim.towers.length > 2) && (c.id !== 'permit' || by('tower').length)) return play(c, null, true);
    const spells = G.hand.filter(c => def(c).type === 'spell' && baseCost(c) > 0).length, spare = G.energy - Math.min(spells, G.wave || G.level ? 1 : 1);
    for (const c of by('tower')) if (cost(c) <= Math.max(spare, spells ? 0 : 9) || cost(c) === 0) { const f = freePads(c); f.sort((a, b) => Math.abs(a.s - L * 0.5) - Math.abs(b.s - L * 0.5)); return play(c, f[0], true); }
    for (const c of by('trap')) if (cost(c) <= Math.max(spare, spells ? 0 : 9)) for (let i = 0; i < 8; i++) { const s = rand(0.35, 0.8) * L; if (sim.trapFree(s, c.id)) return play(c, { s, lat: rand(-1, 1) }, true); }
    return startWave();
  }
  const b = crowd(); if (!b) return; const near = sim.g.filter(g => g.st < 3 && Math.abs(g.s - b.s) < 4).map(g => ({ k: g.kind })), sp = by('spell').sort((a, b) => cost(b) * K.suits(b.id, near) - cost(a) * K.suits(a.id, near)).filter(c => K.suits(c.id, near) > 0.35), need = G.queue.length ? 3.2 : 0; if (!sp.length) { const t = ok.find(c => ['battery', 'plan', 'swap', 'drums'].includes(c.id)); if (t) play(t, null, true); return; }
  if (b.n > need + 1 || b.s > L * 0.72) { const c = sp[0], at = { ...b, s: clamp(b.s + (def(c).aim === 'up' ? 2 : 0.3), 1, L - 1) }; if (c.id === 'match' && !sim.g.some(g => g.tar > 0)) { if (sp[1]) play(sp[1], at, true); return; } play(c, at, true); }
}

/* ---------- Loop ---------- */
let prev = 0;
function advance(real) {
  slowT -= real; const aiming = drag && (drag.moved || drag.sel), drg = aiming ? 0.14 : 1, want = Math.min(drg, slowT > 0 ? slowTo : 1) * (fast && G && drg === 1 && slowT <= 0 ? 2 : 1); ts = damp(ts, want, want < ts ? 22 : 6, real);
  const run = screen_ !== 'pause' && !(screen_ === 'deck' && G?.phase === 'wave') && !(screen_ === 'over' && sim.g.length > 140), dt = run ? real * ts : 0; if (dt > 0) { const n = Math.ceil(dt / 0.0175); for (let i = 0; i < n; i++) { const h = dt / n; if (G) { if (screen_ === 'play') stepRun(h); if (bot.on) stepBot(h); } else stepDemo(h); sim.step(h); } fx.update(dt); } sim.draw(dt); return dt;
}
function frame(now) {
  requestAnimationFrame(frame); if (window.__gnomefall.hold) return; const ms = now - prev; prev = now; const real = clamp(ms / 1000, 0.001, 0.05); gfx.watch(ms); let dt = real; if (mapped()) { ui.tick(real); mapCamera(real); fx.update(real); gfx.sat = 1.18; gfx.render(real, null); audio.level = 0.1; tick(); return; } dt = advance(real); moveCamera(dt, real); gfx.sat = damp(gfx.sat, drag && (drag.moved || drag.sel) ? 0.85 : 1.18, 10, real); gfx.render(dt, sim.hole); if (G) { if (G.road) hudTick(); if (screen_ === 'play' && G.phase !== 'plan') repGrab(real, gfx); } if (screen_ === 'over') repDraw(real); audio.level = G && G.phase === 'wave' ? clamp(0.25 + G.level * 0.12 + G.chain / 30) : 0.1; tick();
}
async function boot() {
  try {
    await new Promise(r => setTimeout(r, 30)); await RAPIER.init(); gfx = new Gfx($('view')); fx = new Fx(gfx); aim = new Aim(gfx); ui = campaignUI({ el, rich, picture, cardEl, setScreen, art, face, gfx, sfx, unlock, click, traitRows, menu, play: playLevel, saved: () => store.get('camprun', null), screen: () => screen_, toMap: () => { sim.show(false); fx.clear(); aim.hide(); }, snapCamera: () => mapCamera(1, true) }); applyGfx(); menu(); show('menu', false); show('status'); Object.assign(rig, { c: new THREE.Vector3(0, 0, 0), d: 60, az: 0.6, pt: 0.4 }); renderArt(); if (document.fonts) document.fonts.load('800 64px "Grenze Gotisch"').catch(() => {});
    menu(); prev = performance.now(); requestAnimationFrame(frame);
  } catch (e) { console.error(e); $('status').textContent = 'This browser cannot start WebGL 2'; }
}
addEventListener('resize', () => { if (!gfx) return; gfx.resize(); if (mapped()) return; fitCamera(); cancelDrag(); if (G?.road && screen_ === 'play') { fan(); foePanel(); } }); document.addEventListener('visibilitychange', () => { suspend(document.hidden); if (document.hidden && screen_ === 'play' && G.phase === 'wave' && !bot.on) pause(); });
addEventListener('hashchange', () => { if (screen_ === 'title' && sim) menu(); });
click('bDaily', () => start('daily', hash('daily-' + today()), { day: today() })); click('bRandom', () => start('random', Math.floor(Math.random() * 2e9))); click('bCont', () => { const r = store.get('run2', null); if (r) start(r.mode, r.seed, { target: r.target, day: r.day, saved: r }); });
click('bStart', startWave); click('bPause', pause); click('bResume', resume); click('bQuit', () => { setScreen('play'); finish(false); }); click('bMain', () => (lvl() ? toMap(G.lv) : menu())); click('bCamp', () => toMap()); click('bMap', () => toMap(G.lv)); click('bNext', () => { const n = G.lv + 1; toMap(n); ui.panel(n); }); click('bPGuide', () => { ui.guide('pause', !lvl()); }); click('bSound', () => { setSound(!audio.on); labels(); }); click('bGfx', () => { const o = ['auto', ...TIERS]; gq = o[(o.indexOf(gq) + 1) % 4]; store.set('gfx', gq); applyGfx(); fitCamera(); }); click('bSpeed', () => { fast = !fast; store.set('fast', fast); labels(); });
const sorted = p => p.slice().sort((a, b) => def(a).name.localeCompare(def(b).name));
click('bDraw', () => { cancelDrag(); viewCards('Draw pile', sorted(G.draw), 'play'); }); click('bDisc', () => { cancelDrag(); viewCards('Discard pile', sorted(G.disc), 'play'); }); click('bBack', () => setScreen(backTo));
click('bAgain', () => lvl() ? playLevel(G.lv) : start(G.mode, G.mode === 'random' && !G.target ? Math.floor(Math.random() * 2e9) : G.seed, { target: G.target, day: G.day })); click('bCopy', copyResult); click('bClip', saveClip); click('bMenu', menu);
if (typeof MediaRecorder !== 'undefined' && HTMLCanvasElement.prototype.captureStream) { if (!framed()) show('bClip'); else window.claude?.use?.('downloads').then(d => { if (d) { setSaver(d); show('bClip'); } }).catch(() => {}); }
window.__gnomefall = { get G() { return G; }, get sim() { return sim; }, get gfx() { return gfx; }, rig, bot, start, menu, advance, startWave, enter, openShop, play, draw, rebuildHand, mk, get screen() { return screen_; }, get ui() { return ui; }, K, CARDS, KINDS, art, face, toMap, playLevel, frame: r => { if (mapped()) { ui.tick(r); mapCamera(r); gfx.render(r, null); } }, shareText, saveClip, cast: (id, s, lat = 1, up = false) => { const p = sim.world.at(s, lat); sim.cast(mk(id, up), { s, lat, x: p.x, z: p.z }); }, render: () => { moveCamera(0.016, 0.016); if (G?.road) hudTick(); gfx.render(0.016, sim.hole); } };
boot();
