import * as D from './data.js';
import { S, save, tick, piggyOn, starterOn } from './save.js';
import { level, endless, worldOf } from './levels.js';
import { WORLDS } from './worlds.js';
import { portrait } from './scenery.js';
import * as map from './map.js';
import { Run, RUSH } from './run.js';
import { W, H } from './sim.js';
import { View } from './draw.js';
import { wake, sfx, buzz } from './audio.js';
import { track, video, LIVE } from './money.js';
import { $, open, ico, face, goalPic, hydrate, toast, stack, span, num } from './ui.js';
import * as shop from './shop.js';

const many = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
// Extra tries are counted in drops, and paid out as seconds in a rush.
const amount = (def, n) => def.time ? `${n * RUSH} seconds` : many(n, 'drop');
const goalText = (d, t, n) => typeof t === 'number' ? `${n} × ${D.NAMES[t]}` : { egg: many(n, 'egg'), rock: many(n, 'rock'), boss: `Beat ${WORLDS[d.world].pest}`, free: `${n} trapped`, score: `${num(n)} points` }[t];
const hintFor = d => d.mode !== 'duo' ? D.MODES[d.mode][2] : d.goals.filter(g => typeof g[0] === 'string').map(g => D.MODES[g[0]][2]).join(' ');
const view = new View($('#view'));
let run, cur = 1, mode = 'home', aim = W / 2, pick = '', busy = false, usedAd = false, pressed = false, look = null, shown = '';

// ---- home: a title screen for new players, the map for everyone else
function home() {
  pick = ''; shown = '';
  const title = S.level === 1;
  mode = title ? 'home' : 'map';
  if (title) {
    view.setWorld(0);
    run = new Run(endless, 7);
    [[8, 100, 300], [7, 262, 330], [6, 300, 190], [5, 60, 170], [4, 180, 150], [3, 250, 90], [2, 120, 60], [1, 200, 40], [0, 160, 20]].forEach(([t, x, y]) => run.sim.add(t, x, y));
    for (let i = 0; i < 150; i++) run.update(1 / 60);
    run.status = 'toy';
  }
  $('#home').hidden = false; $('#hud').hidden = true;
  $('#map').hidden = title; $('#view').hidden = !title; $('#home h1').hidden = !title; $('#tiles').hidden = title; $('#mile').hidden = title;
  if (!title) { map.build(); map.focus(); }
  paint(true);
}
// After a win: walk to the next level, open what was earned, meet the next world.
async function advance() {
  const from = S.level - 1;
  home(); map.build(from); map.focus();
  await new Promise(r => setTimeout(r, 450));
  if (from % 5 === 0 && map.mileOpen(from)) { await shop.mile(from); map.build(from); }
  sfx.squeak(); await map.hop(S.level); paint(true);
  await meet();
  await start();
}
async function meet() {
  const k = Math.floor((S.level - 1) / 10), w = worldOf(S.level);
  if (!k || S.seen['world' + k]) return;
  S.seen['world' + k] = 1; save();
  await open(WORLDS[w].name, `<canvas class="portrait"></canvas><p class="mid"><b>This is ${WORLDS[w].beast}.</b> ${WORLDS[w].note}</p><button class="go" data-r="y">Let's go</button>`, { setup: d => portrait(d.querySelector('.portrait'), w) });
}
$('#map').onclick = e => {
  const g = e.target.closest('[data-g]'), b = e.target.closest('[data-n]');
  if (g) return go(async () => { await shop.mile(+g.dataset.g); map.build(); })();
  if (!b) return; const n = +b.dataset.n;
  if (n > S.level) { wake(); sfx.tap(); return toast(`Win level ${S.level}${n - S.level > 1 ? ` to ${n - 1}` : ''} first`); }
  go(() => start(n))();
};
$('#mile').onclick = () => go(async () => { const n = map.nextMile(S.level); await shop.mile(n); })();
addEventListener('resize', () => { if (mode === 'map') map.resized(); });
let sig = '';
function paint(force) {
  tick();
  const full = S.lives >= D.LIVES.max, L = level(S.level), t = shop.tiles();
  const now = JSON.stringify([S.lives, full || span(S.lifeAt - Date.now()), S.coins, S.level, S.best, S.streak, t]);
  if (now === sig && !force) return; sig = now;
  $('#hLives').innerHTML = `${ico('heart', 'h')}${S.lives} <small>${full ? 'Full' : span(S.lifeAt - Date.now())}</small>`;
  $('#hCoins').innerHTML = `${ico('coin')}${num(S.coins)}`;
  $('#play').innerHTML = `Level ${S.level}${L.hard ? `<small>${['', 'Hard', 'Very hard'][L.hard]}</small>` : ''}`;
  $('#nEndless').innerHTML = `${ico('loop')} Endless`;
  const mi = map.nextMile(S.level), left = mi - S.level + 1;
  $('#mile').innerHTML = `<span><b>${mi % 10 ? 'Gift' : 'Beast treasure'}</b> ${left === 1 ? 'when you win this level' : `in ${left} levels`}</span><i>${[0, 1, 2, 3, 4].map(k => `<u class="${k < 5 - left ? 'on' : ''}"></u>`).join('')}</i>${ico(mi % 10 ? 'gift' : 'chest')}`;
  const T = $('#tiles');
  // Update in place so a tap is never lost to a timer redraw.
  t.forEach(([id, i, n, s, dot], k) => { let b = T.children[k]; if (!b) T.append(b = document.createElement('button')); if (b.dataset.id !== id) { b.dataset.id = id; b.innerHTML = `${ico(i)}${n}<small></small>`; } b.lastChild.textContent = s; b.className = dot ? 'dot' : ''; });
  while (T.children.length > t.length) T.lastChild.remove();
}
$('#hSet').innerHTML = ico('gear'); $('#quit').innerHTML = ico('x');
$('#nShop').innerHTML = `${ico('bag')} Shop`; $('#nSkins').innerHTML = `${ico('hat')} Skins`;
const go = f => async () => { if (busy) return; busy = true; wake(); sfx.tap(); try { await f(); } finally { busy = false; save(); if (mode !== 'play') paint(true); else hud(true); } };
$('#hSet').onclick = go(shop.settings); $('#nShop').onclick = $('#hCoins').onclick = go(shop.shop); $('#nSkins').onclick = go(shop.skins); $('#hLives').onclick = go(shop.lives);
$('#tiles').onclick = e => { const b = e.target.closest('button'); if (b) go(shop[b.dataset.id])(); };
$('#play').onclick = go(() => start());
$('#nEndless').onclick = go(() => begin(endless));

// ---- starting a level
const bonus = () => cur !== S.level ? 0 : D.STREAK[Math.min(S.streak, D.STREAK.length - 1)];
const mercy = () => cur !== S.level || S.fails <= D.MERCY.after - 1 ? 0 : Math.min(D.MERCY.max, (S.fails - D.MERCY.after + 1) * D.MERCY.per);
async function start(n = S.level) {
  cur = n; tick();
  const back = () => { if (mode === 'play') home(); };
  if (S.lives <= 0 && !await shop.lives()) return back();
  const L = level(n);
  for (const [k, t] of Object.entries(D.TOOLS)) if (S.level >= t.level && !S.seen[k]) {
    S.seen[k] = 1; S.tools[k] += 2; save();
    await open(`New booster: ${t.name}`, `<p>${t.text} Here are two to try.</p><button class="go" data-r="y">Nice</button>`);
  }
  if (n > 3 || S.level > n) {
    const b = bonus(), m = mercy();
    const r = await open(`Level ${n}`, `
      ${L.hard ? `<p class="mid"><b>${['', 'Hard level', 'Very hard level'][L.hard]}.</b> Expect a few tries.</p>` : ''}
      <div class="pics">${L.goals.map(([t, n]) => `<div>${goalPic(t)}${goalText(L, t, n)}</div>`).join('')}</div>
      <p class="mid"><b>${D.MODES[L.mode][0]}${L.mode === 'duo' ? '.' : ':'}</b> ${hintFor(L)}</p>
      <p class="mid"><b>${L.time ? `${L.time + (b + m) * RUSH} seconds` : many(L.drops + b + m, 'drop')}</b></p>
      ${b ? `<p class="mid note">+${amount(L, b)} for ${S.streak > 1 ? `winning ${S.streak} in a row` : 'winning the last level'}</p>` : ''}${m ? `<p class="mid note">+${amount(L, m)} because this one is putting up a fight</p>` : ''}
      ${n < S.level ? `<p class="mid note">You have ${S.stars[n] || 0} of 3 stars here. Each new one is ${D.REPLAY} coins and a step in the season.</p>` : ''}
      <button class="go big" data-r="y">Play</button>`);
    if (!r) return back();
  }
  begin(L, bonus() + mercy());
}
function begin(def, extra = 0) {
  run = new Run(def, (Math.random() * 2 ** 32) >>> 0, extra);
  mode = 'play'; pick = ''; usedAd = false; aim = W / 2; shown = ''; 
  $('#home').hidden = $('#map').hidden = true; $('#hud').hidden = $('#view').hidden = false;
  view.setWorld(worldOf(def.n || S.level)); view.parts = []; view.texts = [];
  track('level_start', { n: def.n, mode: def.mode });
  hud(true);
}

function hud(force) {
  const r = run, k = JSON.stringify([r.goals, r.spare, r.next, S.tools, pick, r.score, r.status]);
  if (k === shown && !force) return; shown = k;
  const end = r.def === endless;
  $('#goals').className = r.goals.length > 2 || r.goals.some(g => g.t === 'score') && r.goals.length > 1 ? 'tight' : '';
  $('#goals').innerHTML = end ? `<span style="padding-left:14px">${num(r.score)}</span>` : r.goals.map(g => `<span class="${g.got >= g.n ? 'done' : ''}" aria-label="${goalText(r.def, g.t, g.n)}, ${g.got} done">${goalPic(g.t)}${g.t === 'boss' ? g.n - g.got : `${num(g.got)}/${num(g.n)}`}</span>`).join('');
  hydrate($('#goals'));
  const nx = $('#next canvas'); nx.dataset.j = r.next; hydrate($('#next'));
  $('#next').style.visibility = r.left > 1 ? '' : 'hidden';
  $('#left').hidden = end; $('#left b').textContent = r.spare; $('#left span').textContent = r.def.time ? 'seconds' : 'drops'; $('#left').classList.toggle('low', r.spare <= (r.def.time ? 10 : 5));
  $('#tools').innerHTML = Object.entries(D.TOOLS).map(([k, t]) => S.level < t.level ? `<button disabled>${ico('lock')}Level ${t.level}</button>` : `<button data-t="${k}" class="${pick === k ? 'on' : ''}">${ico(k)}${t.name}<i>${S.tools[k] || '+'}</i></button>`).join('');
  const h = $('#hint'), say = pick ? pick === 'pop' ? 'Tap a jelly or a rock to pop it' : 'Tap a jelly to grow it' : cur === 1 && S.level === 1 && !end && r.used < 3 ? ['Slide to aim, let go to drop', 'Two of the same smoosh into a bigger one', 'Make the jelly shown at the top'][r.used] : '';
  h.hidden = !say; h.textContent = say;
}
$('#tools').onclick = e => {
  const b = e.target.closest('[data-t]'); if (!b || busy || run.status !== 'play') return;
  const k = b.dataset.t; wake(); sfx.tap();
  if (pick) { const same = pick === k; pick = ''; if (same) return hud(); }
  if (!S.tools[k]) return go(() => shop.offerTool(k))();
  if (k === 'shake') { S.tools.shake--; save(); run.sim.shake = 0.9; run.quiet = 0; buzz(200); track('tool', { k }); }
  else pick = k;
  hud();
};
$('#quit').onclick = go(async () => {
  if (run.def === endless) return finishEndless();
  if (!run.used) return home();
  const r = await open('Leave this level?', `<p>Leaving costs a life${S.streak && cur === S.level ? ` and ends your run of ${S.streak} wins` : ''}.</p><button class="go" data-r="">Keep playing</button><button class="go plain" data-r="y">Leave</button>`);
  if (r) { fail(); home(); }
});

// ---- input
const cv = $('#view');
const at = e => view.world(e.clientX, e.clientY);
const hitBody = ([x, y]) => run.sim.bodies.find(b => Math.hypot(b.x - x, b.y - y) < b.r + 6);
cv.addEventListener('pointerdown', e => {
  wake(); const p = at(e);
  if (mode === 'home') {
    look = p;
    const b = hitBody(p); if (b) { sfx.squeak(); buzz(10); for (const c of run.sim.bodies) { const d = Math.hypot(c.x - p[0], c.y - p[1]) || 1; if (d < 150) { c.vx += (c.x - p[0]) / d * 220; c.vy -= 380 * (1 - d / 190); } } }
    return;
  }
  if (busy || run.status !== 'play') return;
  if (pick) {
    const b = hitBody(p); if (!b || !(pick === 'pop' ? run.canPop(b) : run.canGrow(b))) return;
    S.tools[pick]--; track('tool', { k: pick });
    if (pick === 'pop') { run.remove(b); view.burst(b.x, b.y, b.t < 0 ? '#9a95ad' : b.t, 24); } else { run.grow(b); view.burst(b.x, b.y, b.t); }
    sfx.merge(Math.max(0, b.t), 2); buzz(30); pick = ''; save(); return hud();
  }
  pressed = true; aim = p[0]; try { cv.setPointerCapture(e.pointerId); } catch {}
});
cv.addEventListener('pointermove', e => { const p = at(e); if (mode === 'home') look = p; else if (pressed || e.pointerType === 'mouse') aim = p[0]; });
cv.addEventListener('pointerup', e => { if (!pressed) return; pressed = false; aim = at(e)[0]; drop(); });
cv.addEventListener('pointercancel', () => { pressed = false; });
addEventListener('keydown', e => {
  if (mode !== 'play' || busy || stack.length || e.target.closest?.('button')) return;
  if (e.key === 'ArrowLeft') aim = run.clampX(aim - 14); else if (e.key === 'ArrowRight') aim = run.clampX(aim + 14);
  else if (e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); drop(); }
});
function drop() { if (busy || pick) return; if (run.drop(aim)) { wake(); sfx.drop(); buzz(8); hud(); } }

// ---- results
function fail() { S.lives = Math.max(0, S.lives - 1); if (cur === S.level) { S.streak = 0; S.fails++; } tick(); save(); track('level_fail', { n: cur, left: run.goals }); }

async function finishEndless() {
  const best = run.score > S.best; if (best) S.best = run.score; save();
  track('endless_end', { score: run.score });
  const r = await open(best ? 'New best' : 'Pit is full', `<div class="sum total"><span>Score</span><span>${num(run.score)}</span></div><div class="sum"><span>Your best</span><b>${num(S.best)}</b></div><button class="go" data-r="y">Again</button><button class="go plain" data-r="">Home</button>`, { close: false });
  r ? begin(endless) : home();
}

async function lost() {
  if (run.def === endless) return finishEndless();
  const over = run.status === 'over', C = D.CONTINUE;
  sfx.lose(); track('continue_offer', { n: cur, why: run.status });
  for (;;) {
    const need = run.goals.filter(g => g.got < g.n).map(g => `<div>${goalPic(g.t)}${num(g.n - g.got)} to go</div>`).join('');
    const r = await open(over ? 'Too full' : run.def.time ? 'Out of time' : 'Out of drops', `<div class="pics">${need}</div>
      ${over ? '<p class="mid">Carrying on clears the jellies near the line.</p>' : ''}
      <button class="go" data-r="pay">+${amount(run.def, C.drops)} for ${C.coins} ${ico('coin')}<small>about ${D.worth(C.coins)}</small></button>
      ${usedAd ? '' : `<button class="go alt" data-r="ad">${ico('video')} Watch a video for +${amount(run.def, C.adDrops)}</button>`}
      <button class="go plain" data-r="end">End level</button>
      <p class="note mid">Ending costs a life${S.streak && cur === S.level ? ` and your run of ${S.streak} win${S.streak > 1 ? 's' : ''}` : ''}. You have ${num(S.coins)} coins.</p>`, { close: false });
    if (r === 'pay' && await shop.spend(C.coins, `Carrying on`)) { run.resume(C.drops); sfx.coin(); return; }
    if (r === 'ad' && await video('continue')) { usedAd = true; run.resume(C.adDrops); return; }
    if (r === 'end') break;
  }
  fail();
  const r = await open(`Level ${cur} got you`, `<div class="pics"><div>${face(run.def.mode === 'boss' ? -3 : 6)}</div></div><p class="mid">${S.lives} ${S.lives === 1 ? 'life' : 'lives'} left.${mercy() ? ` Next try starts with ${amount(run.def, mercy())} extra.` : ''}</p><button class="go" data-r="y">Try again</button><button class="go plain" data-r="">Map</button>`, { close: false });
  r ? await start(cur) : home();
}

async function won() {
  sfx.win(); buzz([30, 40, 60]);
  for (let i = 0; i < 5; i++) view.burst(Math.random() * W, 160 + Math.random() * 200, i * 2, 12);
  await new Promise(r => setTimeout(r, 900));
  const share = run.share, stars = share >= 0.25 ? 3 : share >= 0.1 ? 2 : 1, first = !S.fails, had = S.stars[cur] || 0;
  if (stars > had) S.stars[cur] = stars;
  if (cur < S.level) return replayed(stars, Math.max(0, stars - had));
  const parts = [['Level', D.WIN.base], [`${stars} star${stars > 1 ? 's' : ''}`, stars * D.WIN.star], [`${many(run.spare, run.def.time ? 'second' : 'drop')} left`, Math.round(run.spare * D.WIN.perDrop / (run.def.time ? RUSH : 1))]];
  if (first) parts.push(['First try', D.WIN.firstTryBonus]);
  const sum = parts.reduce((a, p) => a + p[1], 0), n = S.level;
  S.coins += sum; S.level++; S.streak++; S.fails = 0; S.season.goo += stars;
  if (piggyOn()) S.piggy = Math.min(D.PIGGY.max, S.piggy + D.PIGGY.perWin);
  tick(); save(); track('level_win', { n, mode: run.def.mode, stars, left: run.spare });
  let doubled = false, r, still = false;
  do {
    r = await open('Smooshed it!', `<div class="stars" aria-label="${stars} of 3 stars">${[1, 2, 3].map(i => ico('star', i <= stars ? 'on' : '')).join('')}</div>
      ${parts.filter(p => p[1]).map(p => `<div class="sum"><span>${p[0]}</span><b>${p[1]}</b></div>`).join('')}
      <div class="sum total"><span>Coins</span><span>${doubled ? sum * 2 : sum} ${ico('coin')}</span></div>
      <button class="go" data-r="next">On to level ${S.level}</button>
      ${doubled || n < 4 ? '' : `<button class="go alt" data-r="ad">${ico('video')} Watch a video to double it</button>`}
      <button class="go plain" data-r="home">Map</button>
      ${S.streak > 1 ? `<p class="note mid">${S.streak} wins in a row. Next level starts with +${amount(level(S.level), D.STREAK[Math.min(S.streak, D.STREAK.length - 1)])}.</p>` : ''}`, { close: false, still });
    still = true;
    if (r === 'ad' && await video('double')) { doubled = true; S.coins += sum; save(); sfx.coin(); }
  } while (r === 'ad');
  if (!S.noads && !doubled && n >= D.ADS.fromLevel && n % D.ADS.every === 0) await video('break');
  if (starterOn() && !S.seen.starter) { S.seen.starter = 1; save(); await shop.starter(); }
  if (r === 'next') return advance();
  home();
}

async function replayed(stars, fresh) {
  const sum = fresh * D.REPLAY; S.coins += sum; S.season.goo += fresh; save(); track('replay', { n: cur, stars, fresh });
  const r = await open('Smooshed it!', `<div class="stars" aria-label="${stars} of 3 stars">${[1, 2, 3].map(i => ico('star', i <= stars ? 'on' : '')).join('')}</div><p class="mid">${fresh ? `${fresh} new star${fresh > 1 ? 's' : ''}, ${sum} coins.` : 'No new stars this time.'}</p><button class="go" data-r="">Back to the map</button>${stars < 3 ? '<button class="go plain" data-r="y">Try for more</button>' : ''}`, { close: false });
  r ? await start(cur) : home();
}

// ---- loop
let last = 0, acc = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (mode === 'map') return;
  const slot = document.querySelector(mode === 'home' ? '#home .slot' : '#hud .slot').getBoundingClientRect();
  view.size(slot);
  if (!stack.length) acc += dt;
  while (acc >= 1 / 60) {
    acc -= 1 / 60;
    for (const e of run.update(1 / 60)) {
      if (e.e === 'merge') {
        view.burst(e.x, e.y, e.t, 8 + e.t * 2); view.kick = Math.max(view.kick, e.t > 4 ? e.t - 1 : 0);
        if (mode === 'play') { sfx.merge(e.t, e.combo); buzz(8 + e.t * 5); if (e.goal) view.text(e.x, e.y, `${D.NAMES[e.t]}!`, 34); else if (run.goals.some(g => g.t === 'score')) view.text(e.x, e.y, `+${e.pts}`, 20 + Math.min(18, e.combo * 4)); else if (e.combo > 1) view.text(e.x, e.y, `Combo ${e.combo}`, 22 + Math.min(16, e.combo * 3)); }
      } else if (e.e === 'boing') sfx.boing();
      else if (e.e === 'thaw') { view.burst(e.x, e.y, '#dff5ff', 18); sfx.crack(); view.text(e.x, e.y, 'Free!', 26); }
      else if (e.e === 'crack') { view.burst(e.x, e.y, '#9a95ad', 16); sfx.crack(); }
      else if (e.e === 'egg') { view.burst(e.x, e.y, '#ffd94a', 24); sfx.egg(); buzz(40); view.text(e.x, e.y, 'Safe!', 32); }
      else if (e.e === 'hit') { sfx.hit(); buzz(30); view.kick = Math.max(view.kick, 4); view.text(e.x, e.y - 40, `-${e.n}`, 30); }
      else if (e.e === 'down') { view.kick = 14; sfx.boom(); buzz(200); for (const q of ['#7a2f62', '#fff36b', '#ff2d6f']) view.burst(e.x, e.y, q, 26); }
      else if (e.e === 'boom') { view.kick = Math.max(view.kick, 9); sfx.boom(); buzz(80); view.burst(e.x, e.y, '#ff8a2b', 26); view.burst(e.x, e.y, '#ffd94a', 16); }
      else if (e.e === 'puff') view.burst(e.x, e.y, e.t, 10);
      else if (e.e === 'port') { view.burst(e.x, e.y, '#7fffb0', 8); sfx.port(); }
    }
  }
  if (mode === 'play') {
    hud();
    if (!busy && run.status !== 'play') { pick = ''; pressed = false; go(run.status === 'won' ? won : lost)(); }
  }
  view.draw(run, dt, { aim, held: mode === 'play' && !pick, look, skin: S.skin, pick });
}
setInterval(() => { if (mode !== 'play') paint(); else tick(); }, 500);
addEventListener('pagehide', save);
home();
document.fonts?.ready.then(() => paint(true));
requestAnimationFrame(frame);
if (!LIVE) self.pit = { S, view, get run() { return run; }, get mode() { return mode; } };
