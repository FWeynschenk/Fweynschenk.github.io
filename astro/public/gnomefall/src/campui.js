// Campaign screens: map, level panel, deck builder and gnome guide.
import * as THREE from 'three';
import { CampMap, STEP } from './map.js';
import { BIOMES, HAZARDS } from './biomes.js';
import { CARDS, KITS, TRINKETS, ROADS, TYPES, mk } from './cards.js';
import { KINDS, traits, rate, tally } from './foes.js';
import * as K from './campaign.js';
import { clamp } from './util.js';

const { LEVELS, GOALS, PER } = K, $ = id => document.getElementById(id);
export function campaignUI(api) {
  const { el, rich, picture, cardEl, setScreen, art, face, gfx, sfx, unlock, click, traitRows } = api; let map = null, sel = 0, nodes = [], back = 'map', tab = 'cards', drag = null, bio = -1;
  const star = (on, cls = '') => { const t = document.createElement('template'); t.innerHTML = `<svg class="star ${on ? 'on' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.800l3.100 6.500 7.100.9-5.200 4.900 1.300 7.100L12 17.800l-6.300 3.400L7 14.100 1.800 9.200l7.100-.9z"/></svg>`; return t.content.firstChild; };
  const stars = n => { const m = K.camp.st[n] || 0; return el('span', 'stars', ...[1, 2, 4].map(b => star(m & b))); };
  const prize = (r, coins = true) => (r.card ? [art[r.card], CARDS[r.card].name, 'Card'] : r.kit ? [art[KITS[r.kit].art], KITS[r.kit].name, 'Kit'] : r.trinket ? [null, TRINKETS[r.trinket].name, 'Trinket'] : coins ? [null, `${r.coins} coins`, 'Coins'] : null);
  const facts = rows => el('dl', 'facts', ...rows.filter(r => r && r[1]).map(([a, b]) => el('div', '', el('dt', '', a), el('dd', '', b))));

  /* ---------- Map ---------- */
  function layer() {
    nodes = LEVELS.map(l => { const b = el('button', 'node'); b.append(el('b', '', String(l.n + 1))); b.setAttribute('aria-label', `Level ${l.n + 1}`); b.onclick = () => { if (drag?.moved) return; unlock(); panel(l.n); }; $('mapNodes').append(b); return b; });
    const area = $('map'); area.addEventListener('pointerdown', e => { if (e.target.closest('.bar')) return; drag = { y: e.clientY, t: performance.now(), moved: false, v: 0 }; map.held = true; map.goal = null; map.v = 0; });
    addEventListener('pointermove', e => { if (!drag || !map.held) return; const dy = e.clientY - drag.y; if (!drag.moved && Math.abs(dy) < 7) return; const now = performance.now(), dz = -dy / map.px * 1.25; drag.moved = true; map.move(dz); drag.v = dz / Math.max(0.008, (now - drag.t) / 1000); drag.y = e.clientY; drag.t = now; });
    const up = () => { if (!map?.held) return; map.held = false; if (drag?.moved && performance.now() - drag.t < 80) map.v = clamp(drag.v, -90, 90); const d = drag; setTimeout(() => { if (drag === d) drag = null; }, 0); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    area.addEventListener('wheel', e => { map.goal = null; map.v = clamp(map.v + e.deltaY * 0.09, -90, 90); }, { passive: true });
  }
  function paint() {
    const { camp } = K; nodes.forEach((b, n) => { const l = LEVELS[n], done = n < camp.top, cur = n === camp.top; b.className = `node${done ? ' done' : cur ? ' cur' : ' lock'}${l.boss ? ' chief' : ''}`; b.style.setProperty('--c', '#' + BIOMES[l.b].ui.toString(16).padStart(6, '0')); b.querySelectorAll('.stars,.prize,.face').forEach(x => x.remove()); if (done) b.append(stars(n)); else { const p = prize(l.reward, false); if (p) { const i = p[0] ? picture(p[0]) : el('span', 'wide', 'Trinket'); i.classList.add('prize'); i.title = p[1]; b.append(i); } } if (l.boss) { const f = picture(face[l.boss]); f.classList.add('face'); b.append(f); } });
    $('mCoins').textContent = camp.coins; $('mStars').textContent = `${K.totalStars()}/${LEVELS.length * 3}`; const cur = Math.min(camp.top, LEVELS.length - 1); $('bPlayNext').textContent = camp.top >= LEVELS.length ? 'All levels done' : `Level ${cur + 1}`; bio = -1;
  }
  function open(focus = null) {
    api.toMap(); if (!map) { map = new CampMap(gfx); layer(); } map.show(true); paint(); const n = focus ?? Math.min(K.camp.top, LEVELS.length - 1); map.goal = null; map.z = map.nodes[n].z - 2; setScreen('map'); api.snapCamera();
  }
  const leave = () => { map?.show(false); };
  const v = new THREE.Vector3();
  function tick(dt) {
    map.update(dt); const w = innerWidth, h = innerHeight, cam = gfx.cam;
    nodes.forEach((b, n) => { const p = map.nodes[n]; if (Math.abs(p.z - map.z) > 40) { if (!b.hidden) b.hidden = true; return; } v.set(p.x, 0.3, p.z).project(cam); const y = (1 - v.y) * h / 2, on = y > -60 && y < h + 60; if (b.hidden === on) b.hidden = !on; if (on) { const k = clamp(map.px * (cam.position.distanceTo(p) > 0 ? map.view_d / cam.position.distanceTo(p) : 1) / 27, 0.62, 1.2); b.style.transform = `translate(${((v.x + 1) * w / 2).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${k.toFixed(3)})`; } });
    const b = clamp(Math.floor((-map.z + 5) / STEP), 0, BIOMES.length - 1); if (b !== bio) { bio = b; const B = BIOMES[b]; $('mName').textContent = B.name; $('mSub').textContent = `Levels ${b * PER + 1}–${(b + 1) * PER}`; $('mBio').textContent = `${K.totalStars(b)}/${PER * 3}`; }
  }

  /* ---------- Level panel ---------- */
  const foeCard = k => { const F = KINDS[k], d = el('div', 'fi', picture(face[k]), el('div', '', el('b', '', F.name), el('p', '', F.text), traitRows(k))); if (F.boss) d.classList.add('boss'); return d; };
  function panel(n) {
    sel = n; const l = LEVELS[n], open_ = n <= K.camp.top, c = ROADS[l.cond], saved = api.saved(), run = saved && saved.lv === n, p = prize(l.reward), m = K.camp.st[n] || 0; $('lTitle').textContent = `Level ${n + 1}`;
    const kinds = tally(K.allWaves(l)).map(x => x[0]); $('lFacts').replaceChildren(facts([['Place', BIOMES[l.b].name], ['Waves', String(l.waves)], ['Road', l.cond === 'quiet' ? '' : `${c.name}: ${c.text}`], ['Hazard', l.haz ? `${HAZARDS[l.haz].name}: ${HAZARDS[l.haz].text}` : ''], ['Boss', l.boss ? KINDS[l.boss].name : ''], ['Help', K.help(n) ? `${Math.round(K.help(n) * 100)}% fewer gnomes after your losses here` : ''], ['Reward', n < K.camp.top ? '' : `${p[1]}${p[2] === 'Coins' ? '' : ` (${p[2].toLowerCase()})`}`]]), el('ul', 'goals', ...[[1, 'Win'], [2, 'Lose at most 3 lives'], [4, GOALS[l.goal.t].text(l.goal.n)]].map(([b, t]) => el('li', '', star(m & b), t))));
    $('lFoes').replaceChildren(...kinds.map(foeCard)); const b = $('bPlay'); b.textContent = run ? `Continue at wave ${saved.wave + 1}` : 'Play'; b.disabled = !open_; $('lLock').hidden = open_; $('lLock').textContent = `Unlocks after level ${n}`; $('bRestart').hidden = !run; $('bEdit').hidden = $('bAuto').hidden = !open_; deckLine(); setScreen('level');
  }
  function deckLine() { const w = K.allWaves(LEVELS[sel]), d = K.camp.deck, up = d.filter(id => rate(CARDS[id], w) > 0).length, dn = d.filter(id => rate(CARDS[id], w) < 0).length; $('lDeck').replaceChildren(el('span', '', `Deck: ${d.length} cards`), el('span', 'good', `${up} strong here`), el('span', 'bad', `${dn} weak here`)); }

  /* ---------- Deck builder ---------- */
  function build(from) { back = from; tab = 'cards'; draw(); setScreen('build'); $('buildList').scrollTop = 0; }
  const change = f => { f(); K.saveCamp(); draw(); };
  function draw() {
    const { camp } = K, wave = back === 'level' ? K.allWaves(LEVELS[sel]) : null, have = K.cards(), n = camp.deck.length, list = $('buildList'), count = id => camp.deck.filter(x => x === id).length;
    $('dSize').textContent = `${n}/${K.DECK_MAX}`; $('dSize').className = n < K.DECK_MIN ? 'low' : ''; $('dCost').textContent = K.avgCost().toFixed(1); $('dCoins').textContent = camp.coins; for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === tab); $('bDone').disabled = n < K.DECK_MIN; $('bDone').textContent = n < K.DECK_MIN ? `${K.DECK_MIN} cards needed` : 'Done';
    if (tab === 'cards') {
      const order = Object.keys(CARDS).filter(id => id !== 'rust'), ty = Object.keys(TYPES), key = id => (have.includes(id) ? 0 : 1000 + K.levelFor('card', id)) + (have.includes(id) ? ty.indexOf(CARDS[id].type) * 100 - (wave ? K.suits(id, wave) * 10 : 0) - (count(id) ? 50 : 0) : 0); order.sort((a, b) => key(a) - key(b));
      list.className = ''; list.replaceChildren(...order.map(id => {
        if (!have.includes(id)) return el('div', 'own locked', el('div', 'blank', el('b', '', CARDS[id].name), el('small', '', TYPES[CARDS[id].type])), el('span', 'lk', `Level ${K.levelFor('card', id) + 1}`));
        const up = K.isUp(id), k = count(id), max = K.maxOf(id), price = K.UP_PRICE[Math.max(0, CARDS[id].rar)], minus = el('button', '', '−'), plus = el('button', '', '+'), u = el('button', 'upg', up ? 'Upgraded' : `Upgrade ${price}`), d = el('div', 'own' + (k ? ' in' : ''), cardEl(mk(id, up), 'span', wave), el('div', 'step', minus, el('b', '', `${k}/${max}`), plus), u);
        minus.setAttribute('aria-label', `Remove ${CARDS[id].name}`); plus.setAttribute('aria-label', `Add ${CARDS[id].name}`); minus.disabled = !k; plus.disabled = k >= max || n >= K.DECK_MAX; u.disabled = up || camp.coins < price; minus.onclick = () => change(() => camp.deck.splice(camp.deck.lastIndexOf(id), 1)); plus.onclick = () => change(() => camp.deck.push(id)); u.onclick = () => { sfx('gold'); change(() => { camp.coins -= price; camp.up.push(id); }); }; return d;
      }));
    } else if (tab === 'kit') {
      const mine = K.kits(); list.className = 'opts'; list.replaceChildren(...Object.entries(KITS).map(([id, k]) => { const own = mine.includes(id), b = el('button', 'opt' + (camp.kit === id ? ' on' : ''), picture(art[k.art]), el('b', '', k.name), el('p', '', ...rich(own ? k.text : `Unlocks after level ${K.levelFor('kit', id) + 1}`))); b.disabled = !own; b.onclick = () => change(() => { camp.kit = id; }); return b; }));
    } else {
      const mine = K.trinkets(), s = K.slots(); list.className = 'opts'; list.replaceChildren(el('p', 'slots', s ? `Slots: ${camp.trk.length}/${s}` : 'The first slot opens after level 12'), ...Object.entries(TRINKETS).filter(([id]) => !K.NOT.includes(id)).sort(([a], [b]) => mine.includes(b) - mine.includes(a) || K.levelFor('trinket', a) - K.levelFor('trinket', b)).map(([id, t]) => { const own = mine.includes(id), on = camp.trk.includes(id), b = el('button', 'opt plain' + (on ? ' on' : ''), el('b', '', t.name), el('p', '', ...rich(own ? t.text : `Unlocks after level ${K.levelFor('trinket', id) + 1}`))); b.disabled = !own || (!on && camp.trk.length >= s); b.onclick = () => change(() => { if (on) camp.trk.splice(camp.trk.indexOf(id), 1); else camp.trk.push(id); }); return b; }));
    }
  }

  /* ---------- Gnome guide ---------- */
  function guide(from, all = false) {
    back = from; const seen = k => all || k === 'gnome' || K.camp.seen.includes(k) || LEVELS.slice(0, K.camp.top + 1).some(l => l.boss === k || l.foes.includes(k)), first = k => LEVELS.find(l => l.boss === k || l.foes.includes(k))?.n ?? 0;
    $('guideList').replaceChildren(...Object.keys(KINDS).sort((a, b) => !!KINDS[a].boss - !!KINDS[b].boss || first(a) - first(b)).map(k => (seen(k) ? foeCard(k) : el('div', 'fi lock', el('div', '', el('b', '', KINDS[k].boss ? 'Unknown boss' : 'Unknown gnome'), el('p', '', `Level ${first(k) + 1}`)))))); setScreen('guide'); $('guideList').scrollTop = 0;
  }
  const goBack = () => { if (back === 'level') panel(sel); else if (back === 'map') { paint(); setScreen('map'); } else setScreen(back); };

  click('bPlayNext', () => { if (K.camp.top < LEVELS.length) panel(K.camp.top); }); click('bMapDeck', () => build('map')); click('bMapGuide', () => guide('map')); click('bMapMenu', () => { leave(); api.menu(); });
  click('bPlay', () => { const s = api.saved(); if (s && s.lv === sel) return api.play(sel, s); if (K.camp.deck.length >= K.DECK_MIN) api.play(sel); else build('level'); }); click('bRestart', () => api.play(sel)); click('bEdit', () => build('level')); click('bAuto', () => { K.camp.deck = K.autoDeck(LEVELS[sel]); K.saveCamp(); deckLine(); }); click('bLevelBack', () => { map.goal = map.nodes[sel].z - 2; paint(); setScreen('map'); });
  click('bDone', goBack); click('bGuideBack', goBack); for (const b of $('tabs').children) b.addEventListener('click', () => { tab = b.dataset.tab; draw(); $('buildList').scrollTop = 0; });

  // Result rows for the end screen.
  function results(l, r) {
    const out = [el('div', 'big', ...[1, 2, 4].map((b, i) => { const s = star(r.mask & b, 'pop'); s.style.animationDelay = 0.25 + i * 0.28 + 's'; return s; }))]; [1, 2, 4].forEach((b, i) => r.mask & b && setTimeout(() => api.screen() === 'over' && sfx('star', i), 300 + i * 280)); const p = r.reward && prize(r.reward, false);
    if (p) { const x = el('div', 'gift', el('small', '', `New ${p[2].toLowerCase()}`), ...(r.reward.card ? [cardEl(mk(r.reward.card), 'span')] : [el('b', '', p[1]), el('p', '', ...rich((r.reward.kit ? KITS[r.reward.kit] : TRINKETS[r.reward.trinket]).text))]));
      const w = r.reward, c = K.camp, full = w.card ? c.deck.length >= K.DECK_MAX : w.trinket ? c.trk.length >= K.slots() : false, b = el('button', '', w.card ? 'Add to deck' : 'Use'); b.type = 'button';
      if (w.card || w.kit || w.trinket) { b.disabled = full; if (full) b.textContent = w.card ? `Deck is full: ${K.DECK_MAX} cards` : 'Trinket slots are full'; b.onclick = () => { if (b.disabled) return; if (w.card) c.deck.push(w.card); else if (w.kit) c.kit = w.kit; else c.trk.push(w.trinket); K.saveCamp(); sfx('play'); b.disabled = true; b.textContent = w.card ? 'In deck' : 'In use'; }; x.append(b); }
      out.push(x); setTimeout(() => api.screen() === 'over' && sfx('unlock'), 1200); }
    if (r.slot) out.push(el('p', 'slot', 'New trinket slot')); return out;
  }
  return { open, leave, tick, panel, guide, results, build, goBack, get map() { return map; }, get sel() { return sel; }, paint };
}
