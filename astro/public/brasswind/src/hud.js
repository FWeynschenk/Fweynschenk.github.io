// Heads-up display: DOM panels plus one canvas for the sight, markers and the map.
import { BOUNDS, SPECIALS, TEAMS } from './data.js';
import { DOCK_R, PART, WELL_R } from './sim.js';
import { add, clamp, dist, len, rot, scale, sub, v3, yawOf } from './util.js';

const $ = id => document.getElementById(id), LETTER = ['A', 'B', 'C'], FONT = '"Barlow Semi Condensed", sans-serif';
const css = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; el.style.setProperty('--' + k, v); } }, text = (el, v) => { v = String(v); if (el._t !== v) { el._t = v; el.textContent = v; } }, cls = (el, c, on) => el.classList.toggle(c, !!on);
const pct = x => Math.round(clamp(x) * 100) + '%', clock = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

export class Hud {
  constructor() { this.c = $('over'); this.x = this.c.getContext('2d'); this.hits = []; this.pings = []; this.sig = ''; this.resize(); }
  resize() { const d = Math.min(devicePixelRatio || 1, 2); this.d = d; this.w = innerWidth; this.h = innerHeight; this.c.width = this.w * d; this.c.height = this.h * d; }
  match(world, team) { this.team = team; this.sig = ''; $('wells').innerHTML = world.wells.map((_, i) => `<span>${LETTER[i]}</span>`).join(''); this.base = null; this.pings = []; $('feed').innerHTML = ''; $('toast').innerHTML = ''; }
  toast(t, team = -1) { const e = document.createElement('div'); e.textContent = t; if (team >= 0) e.className = 't' + team; $('toast').replaceChildren(e); }
  feed(...parts) { const li = document.createElement('li'); for (const [t, team] of parts) { const e = document.createElement(team >= 0 ? 'b' : 'span'); e.textContent = t; if (team >= 0) e.className = 't' + team; li.append(e); } $('feed').append(li); while ($('feed').children.length > 6) $('feed').firstChild.remove(); setTimeout(() => li.remove(), 6000); }
  chat(m) { const li = document.createElement('li'); if (m.from) { const b = document.createElement('b'); b.className = 't' + m.team; b.textContent = m.from + ' '; li.append(b); } li.append(m.sys || m.text); $('log').append(li); while ($('log').children.length > 7) $('log').firstChild.remove(); setTimeout(() => li.remove(), 12000); }
  big(t, s = '', team = -1) { $('big').hidden = !t; text($('bigT'), t || ''); text($('bigS'), s); $('big').className = team >= 0 ? 't' + team : ''; }
  hit(part) { this.hits.push({ t: 0, part }); if (this.hits.length > 12) this.hits.shift(); }

  panels(world, s, seat, first) {
    text($('s0'), Math.floor(world.score[0])); text($('s1'), Math.floor(world.score[1])); cls(document.querySelector('#score .t0'), 'own', this.team === 0); cls(document.querySelector('#score .t1'), 'own', this.team === 1); text($('clock'), world.time >= world.md.limit ? 'Overtime' : clock(world.md.limit - world.time)); text($('goal'), `${world.md.goal}: ${world.md.target}`);
    if (world.mode === 'wells' && !$('goal')._w) text($('goal'), `Hold the wells: ${world.md.target}`);
    world.wells.forEach((w, i) => { const e = $('wells').children[i]; if (!e) return; css(e, 'w', w.own < 0 ? '#b8b2a4' : TEAMS[w.own].css); css(e, 'g', TEAMS[w.cap < 0 ? 0 : 1].css); css(e, 'v', pct(Math.abs(w.cap))); });
    if (!s) return; const sp = s.spec, sig = s.kind + s.loadout.join() + s.id + seat;
    if (sig !== this.sig) {
      this.sig = sig; const row = (k, n, l, c) => `<div class="r" data-k="${l}">${k ? `<kbd>${k}</kbd>` : '<span></span>'}<span>${n}</span><div class="bars">${'<i></i>'.repeat(c)}</div></div>`;
      $('ship').innerHTML = row('', 'Hull', 'hull', 1) + row(1, 'Armour', 'armour', 1) + row(2, 'Balloon', 'balloon', 1) + row(3, 'Engines', 'eng', 2) + row(4, 'Guns', 'guns', s.guns.length) + row(5, 'Fire', 'fire', 1); this.rows = Object.fromEntries([...$('ship').children].map(e => [e.dataset.k, e])); css(this.rows.fire.querySelector('i'), 'k', '#ff7a35');
      $('guns').innerHTML = s.guns.map(g => `<div class="gun"><span>${g.gun.name}</span><b></b><i></i></div>`).join(''); text($('hSpecN'), SPECIALS[sp.special].name);
    }
    const bar = (e, v, broken) => { cls(e, 'x', broken); css(e, 'v', pct(v)); css(e, 'w', broken && s.workT ? pct(s.workT) : '0%'); if (e.parentNode.parentNode.dataset.k !== 'fire') css(e, 'k', v < 0.3 ? '#ff5c45' : v < 0.6 ? '#f0b050' : '#d8d2c2'); }, B = k => this.rows[k].querySelectorAll('i'), br = p => s.broken & (1 << p), w = s.work;
    const cur = p => br(p) && w !== p; const set = (e, v, p) => { bar(e, v, br(p)); if (cur(p)) css(e, 'w', '0%'); }; bar(B('hull')[0], s.hull / sp.hull); set(B('armour')[0], s.armour / sp.armour, PART.ARMOUR); set(B('balloon')[0], s.balloon / sp.balloon, PART.BALLOON); B('eng').forEach((e, i) => set(e, s.eng[i] / sp.engine, PART.ENGINE + i)); B('guns').forEach((e, i) => set(e, s.guns[i].hp / sp.gunHp, PART.GUN + i)); bar(B('fire')[0], s.fire / 12);
    const key = p => (p === PART.ARMOUR ? 'armour' : p === PART.BALLOON ? 'balloon' : p === PART.FIRE ? 'fire' : p >= PART.GUN ? 'guns' : 'eng'), O = ['', 'armour', 'balloon', 'eng', 'guns', 'fire'][s.order]; for (const [k, e] of Object.entries(this.rows)) { cls(e, 'work', s.busy && key(w) === k); cls(e, 'ord', O === k); }
    text($('hSpd'), Math.round(len(s.v) * 3.6) + ' km/h'); text($('hAlt'), Math.round(s.p.y) + ' m'); css($('hAlt'), 'color', ''); $('hAlt').style.color = s.p.y < BOUNDS.floor + 14 ? 'var(--bad)' : ''; const T = $('hThr'); css(T, 'a', s.thr < 0 ? (0.5 + s.thr) / 1.5 * 100 + '%' : '33.3%'); css(T, 'v', Math.abs(s.thr) / 1.5 * 100 + '%'); css($('hSteam'), 'v', pct(s.steam));
    const S = SPECIALS[sp.special], sb = $('hSpec').parentNode; cls(sb, 'on', s.spOn > 0); cls(sb, 'ready', s.spCd <= 0); css($('hSpec'), 'v', pct(s.spOn > 0 ? s.spOn / S.time : 1 - s.spCd / S.cd));
    [...$('guns').children].forEach((e, i) => { const g = s.guns[i], mine = s.gunner == null || s.pilot == null || (g.slot.helm ? seat === 'pilot' : seat === 'gunner'); cls(e, 'on', g.on && mine); cls(e, 'x', br(PART.GUN + i)); e.style.opacity = mine ? 1 : 0.45; text(e.children[1], g.reload > 0 ? g.reload.toFixed(1) : `${g.ammo}/${g.gun.clip}`); css(e.children[2], 'v', pct(g.reload > 0 ? 1 - g.reload / g.gun.reload : g.ammo / g.gun.clip)); css(e.children[2], 'k', g.reload > 0 ? '#8a8576' : '#e0b060'); });
  }

  // o: { world, pose, me, seat, gfx, target, spotted, lead, zoom, dt }
  draw(o) {
    const { x: c, w: W, h: H, d } = this, { world, pose, me, gfx, spotted } = o; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); if (!world) return; const team = this.team, cx = W / 2, cy = H / 2;
    const P = p => { const s = gfx.project(p); return { x: s.x * W, y: (1 - s.y) * H, on: s.z < 1 && s.z > -1 }; }, cam = gfx.cam.position, lbl = (t, x, y, col, size = 14, w = 600) => { c.font = `${w} ${size}px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,12,15,.7)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }, bar = (x, y, w, v, col) => { c.fillStyle = 'rgba(12,14,18,.7)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 6); c.fillStyle = col; c.fillRect(x - w / 2, y, w * clamp(v), 4); };
    // Screen position kept inside the edges for objectives.
    const edge = p => { const s = P(p), m = 46; let { x, y } = s; const out = !s.on || x < m || x > W - m || y < 110 || y > H - 190; if (out) { let dx = x - cx, dy = y - cy; if (!s.on) { dx = -dx; dy = Math.abs(dy) + 200; } const k = Math.min((W / 2 - m) / Math.max(Math.abs(dx), 1), (dy > 0 ? H / 2 - 190 : H / 2 - 110) / Math.max(Math.abs(dy), 1)); x = cx + dx * k; y = cy + dy * k; } return { x, y, out }; };
    const placed = [], mark = (p, t, col, fill = 0, sub2 = true) => { const e = edge(p), r = 15; if (e.out) { for (let i = 0; i < 4; i++) { const q = placed.find(q => Math.abs(q.x - e.x) < 44 && Math.abs(q.y - e.y) < 50); if (!q) break; e.y = q.y - 51; } placed.push(e); } c.beginPath(); c.moveTo(e.x, e.y - r); c.lineTo(e.x + r, e.y); c.lineTo(e.x, e.y + r); c.lineTo(e.x - r, e.y); c.closePath(); c.fillStyle = 'rgba(14,17,21,.72)'; c.fill(); if (fill > 0) { c.save(); c.clip(); c.fillStyle = col; c.globalAlpha = 0.5; c.fillRect(e.x - r, e.y + r - 2 * r * fill, 2 * r, 2 * r); c.restore(); } c.lineWidth = 2; c.strokeStyle = col; c.stroke(); lbl(t, e.x, e.y + 5, '#fff', 14, 700); if (sub2 && me) lbl(Math.round(dist(p, me.p)) + ' m', e.x, e.y + 31, col, 13); };
    if (o.wells !== false) world.wells.forEach((w, i) => mark(w.p, LETTER[i], w.own < 0 ? '#d5cfc0' : TEAMS[w.own].css, Math.abs(w.cap) < 0.99 ? Math.abs(w.cap) : 0));
    if (o.mark && edge(o.mark).out) mark(o.mark, '!', '#ffd36b');
    if (world.crate?.state) { const k = world.crate; if (k.by !== me?.id) mark(k.p, k.state === 3 ? '!' : '■', k.state === 3 ? TEAMS[world.ships[k.by].team].css : '#f4c95d'); if (me && me.carry) mark(world.docks[me.team], '▼', TEAMS[me.team].css); }
    if (me && !me.dead && me.hull < me.spec.hull * 0.45 && !me.docked) mark(world.docks[me.team], '+', '#d8d2c2');
    // Ships
    for (const s of world.ships) {
      if (s.dead || s === me) continue; const foe = s.team !== team; if (foe && !spotted.has(s.id)) continue; const p = pose(s.id).p, D = dist(p, cam), e = P(add(p, v3(0, s.spec.bag.y + s.spec.bag.r + 4 + D * 0.012, 0))); if (!e.on || e.x < -50 || e.x > W + 50) continue; const col = TEAMS[s.team].css;
      if (s === o.target) { lbl(s.name, e.x, e.y - 24, col, 17, 700); lbl(`${s.spec.name}  ${Math.round(D)} m`, e.x, e.y - 8, '#efe8d8', 14, 500); bar(e.x, e.y - 2, 96, s.armour / s.spec.armour, s.broken & 1 ? '#7a2a20' : '#cfd6dc'); bar(e.x, e.y + 5, 96, s.hull / s.spec.hull, '#ff5c45'); bar(e.x, e.y + 12, 96, s.balloon / s.spec.balloon, '#e6cf97'); if (s.broken & 1) lbl('Armour broken', e.x, e.y + 32, '#ff8a70', 14); }
      else { if (D < 420 || !foe) lbl(s.name, e.x, e.y - 6, col, 13); c.globalAlpha = 0.9; bar(e.x, e.y - 1, 38, s.hull / s.spec.hull, col); c.globalAlpha = 1; } if (s.carry) lbl('Crate', e.x, e.y - (s === o.target ? 44 : 22), '#f4c95d', 13);
    }
    for (const g of this.pings = this.pings.filter(g => (g.t += o.dt) < 6)) { const e = edge(g.p); c.strokeStyle = '#ffe08a'; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y, 8 + (g.t * 22) % 20, 0, 7); c.stroke(); lbl(g.from, e.x, e.y + 34, '#ffe08a', 13); }
    if (me && !me.dead) this.#sight(o, c, cx, cy, P, lbl);
    this.#map(o, c, W);
  }
  #sight(o, c, cx, cy, P, lbl) {
    const { me, seat } = o, crewed = me.pilot != null && me.gunner != null, gs = me.guns.map((g, i) => ({ g, i })).filter(({ g }) => !crewed || (g.slot.helm ? seat === 'pilot' : seat === 'gunner'));
    c.lineCap = 'round'; const on = gs.some(({ g }) => g.on); c.strokeStyle = 'rgba(0,0,0,.5)'; for (const [w, s] of [[4, 'rgba(0,0,0,.45)'], [2, on ? '#fff3d6' : '#b9b3a6']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(cx + a * 9, cy + b * 9); c.lineTo(cx + a * 17, cy + b * 17); } c.stroke(); } c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(cx, cy, 1.8, 0, 7); c.fill();
    // One arc per gun: bright when it bears on the aim point, sweeping while it reloads.
    const n = gs.length, span = 0.42; gs.forEach(({ g, i }, k) => { const a0 = Math.PI / 2 + (n / 2 - k) * span - span + 0.05, a1 = a0 + span - 0.1, dead = me.broken & (1 << (PART.GUN + i)), v = g.reload > 0 ? 1 - g.reload / g.gun.reload : g.ammo / g.gun.clip; c.lineWidth = 7; c.strokeStyle = 'rgba(12,14,18,.6)'; c.beginPath(); c.arc(cx, cy, 44, a0, a1); c.stroke(); c.lineWidth = 4; c.strokeStyle = dead ? '#ff5c45' : g.reload > 0 ? '#8f8a7c' : g.on ? '#ffc861' : '#7f7a6e'; c.beginPath(); c.arc(cx, cy, 44, a0, dead ? a1 : a0 + (a1 - a0) * v); c.stroke(); });
    for (const l of o.lead) { const p = P(l.p); if (!p.on) continue; const r = l.main ? 8 : 5; c.lineWidth = l.main ? 2.5 : 1.5; c.strokeStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.arc(p.x, p.y, r + 1.5, 0, 7); c.stroke(); c.strokeStyle = l.far ? '#8f8a7c' : '#ffd36b'; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.stroke(); }
    const NAMES = ['Armour', 'Hull', 'Balloon', 'Engine', 'Engine', 'Gun', 'Gun', 'Gun', 'Gun', 'Gun'], broke = o.target?.broken & 1; this.hits = this.hits.filter(h => (h.t += o.dt) < 0.45); const h = this.hits[this.hits.length - 1]; if (h) { const k = 1 - h.t / 0.45, col = h.part === 1 && !broke ? '#dfe6ea' : h.part === 1 ? '#ff5c45' : h.part === 2 ? '#f3dc9f' : '#ffb35c'; c.globalAlpha = k; c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { c.moveTo(cx + a * 12, cy + b * 12); c.lineTo(cx + a * 21, cy + b * 21); } c.stroke(); lbl(h.part === 1 && !broke ? 'Armour' : NAMES[h.part], cx + 66, cy + 5, col, 15); c.globalAlpha = 1; }
    if (o.range) lbl(Math.round(o.range) + ' m', cx, cy + 72, '#d8d2c2', 13, 500);
  }
  #map(o, c, W) {
    const { world, me, pose, spotted, yaw } = o, R = 98, x0 = W - R - 18, y0 = R + 18, k = (R - 6) / (BOUNDS.r + 20), team = this.team, ry = yaw, T = (x, z) => { const a = Math.cos(ry), b = Math.sin(ry); return [x0 + (x * a - z * b) * k, y0 + (x * b + z * a) * k]; };
    c.save(); c.beginPath(); c.arc(x0, y0, R, 0, 7); c.fillStyle = 'rgba(17,20,25,.72)'; c.fill(); c.strokeStyle = '#8a6d3e'; c.lineWidth = 2; c.stroke(); c.clip(); c.fillStyle = 'rgba(160,150,130,.32)'; for (const i of world.terrain.parts) for (const p of i.copies) { const [x, y] = T(p.x, p.z); c.beginPath(); c.arc(x, y, i.r * (i.type === 'arch' ? 0.5 : 0.95) * k, 0, 7); c.fill(); }
    world.docks.forEach((p, t) => { const [x, y] = T(p.x, p.z); c.strokeStyle = TEAMS[t].css; c.lineWidth = 2; c.strokeRect(x - 5, y - 5, 10, 10); }); world.wells.forEach((w, i) => { const [x, y] = T(w.p.x, w.p.z), col = w.own < 0 ? '#d5cfc0' : TEAMS[w.own].css; c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, WELL_R * k, 0, 7); c.stroke(); c.font = `700 12px ${FONT}`; c.textAlign = 'center'; c.fillStyle = col; c.fillText('ABC'[i], x, y + 4); });
    if (world.crate?.state) { const [x, y] = T(world.crate.p.x, world.crate.p.z); c.fillStyle = '#f4c95d'; c.fillRect(x - 4, y - 4, 8, 8); }
    for (const s of world.ships) { if (s.dead || (s.team !== team && !spotted.has(s.id))) continue; const p = pose(s.id), [x, y] = T(p.p.x, p.p.z), a = yawOf(p.q) - ry; c.save(); c.translate(x, y); c.rotate(-a); c.fillStyle = s === me ? '#fff' : TEAMS[s.team].css; const r = s === me ? 8 : 6.5; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.65, r * 0.8); c.lineTo(0, r * 0.45); c.lineTo(-r * 0.65, r * 0.8); c.fill(); c.restore(); }
    for (const g of this.pings) { const [x, y] = T(g.p.x, g.p.z); c.strokeStyle = '#ffe08a'; c.beginPath(); c.arc(x, y, 3 + (g.t * 12) % 10, 0, 7); c.stroke(); } c.restore();
  }
  table(world, roster, self, title, note) {
    const row = s => { const me = roster.find(p => p.id === self)?.ship === s.id, names = [s.names?.[0], s.names?.[1]].filter(Boolean).join(' + ') || s.name; const tr = document.createElement('tr'); if (me) tr.className = 'me'; const td = document.createElement('td'); td.textContent = names; const sm = document.createElement('small'); sm.textContent = s.spec.name; td.append(sm); tr.append(td); for (const v of [s.kills, s.deaths, Math.round(s.dmg), Math.round(s.obj)]) { const d = document.createElement('td'); d.textContent = v; tr.append(d); } return tr; };
    const el = $('table'); el.innerHTML = `<h2><span></span><small></small></h2><div class="teams">${[0, 1].map(t => `<table class="t${t}"><thead><tr><th>${TEAMS[t].name} ${Math.floor(world.score[t])}</th><th>Kills</th><th>Deaths</th><th>Damage</th><th>Objective</th></tr></thead><tbody></tbody></table>`).join('')}</div>`; el.querySelector('h2 span').textContent = title; el.querySelector('h2 small').textContent = note;
    [0, 1].forEach(t => el.querySelectorAll('tbody')[t].append(...world.ships.filter(s => s.team === t).sort((a, b) => b.kills * 50 + b.dmg / 20 + b.obj - a.kills * 50 - a.dmg / 20 - a.obj).map(row)));
  }
}
