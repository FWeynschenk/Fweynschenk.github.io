// Campaign machines and bosses.
import { BOSSES, FOES } from './data.js';
import { DIRS, FL, OCC } from './maps.js';

export function spawnFoe(w, type, x, y) { const d = FOES[type], f = { id: (w.nextId = (w.nextId % 60000) + 1), type, x, y, tx: Math.round(x), ty: Math.round(y), dir: Math.floor(w.rand() * 4), hp: d.hp, max: d.hp, st: 0, tm: 1 + w.rand(), stun: 0, inv: 0, kind: 0, step: 0 }; w.foes.push(f); return f; }

const hot = (w, x, y) => w.flames.some(f => f.x === x && f.y === y) || w.warns.some(k => k.x === x && k.y === y && k.k !== 'crate');
const threatened = (w, x, y) => hot(w, x, y) || w.bombs.some(b => b.air <= 0 && ((Math.round(b.x) === x && Math.abs(b.y - y) <= b.r) || (Math.round(b.y) === y && Math.abs(b.x - x) <= b.r)));
function open(w, f, x, y) {
  const o = w.at(x, y); if (x < 1 || y < 1 || x > w.W - 2 || y > w.H - 2 || o === OCC.SOLID || o === OCC.SLAB) return false; if (f.type === 'wisp') return true;
  if (o || w.gateUp(w.fl(x, y)) || w.fl(x, y) === FL.PIT || w.bombAt(x, y)) return false; if (w.fl(x, y) === FL.RAIL) { const t = w.train(y); if (t.b != null || t.warn) return false; }
  return !w.foes.some(g => g !== f && g.type !== 'boss' && g.type !== 'wisp' && g.tx === x && g.ty === y);
}
const seen = p => p.alive && p.cloak <= 0 && p.air <= 0;
function nearest(w, f) { let b = null, d = 1e9; for (const p of w.players) if (seen(p)) { const l = Math.hypot(p.x - f.x, p.y - f.y); if (l < d) { d = l; b = p; } } return b && { p: b, d }; }
// First direction on the shortest path to a player within reach, or -1.
function chase(w, f, max) {
  const goal = new Set(w.players.filter(seen).map(p => w.i(Math.round(p.x), Math.round(p.y)))), s = w.i(f.tx, f.ty), from = new Map([[s, -1]]); let q = [s];
  for (let n = 0; n < max && q.length; n++) { const next = []; for (const i of q) for (let k = 0; k < 4; k++) { const x = (i % w.W) + DIRS[k][0], y = Math.floor(i / w.W) + DIRS[k][1], j = w.i(x, y); if (from.has(j) || !open(w, f, x, y)) continue; from.set(j, n === 0 ? k : from.get(i)); if (goal.has(j)) return from.get(j); next.push(j); } q = next; } return -1;
}
function look(w, f, range) { // straight line of sight
  for (let k = 0; k < 4; k++) for (let n = 1; n <= range; n++) { const x = f.tx + DIRS[k][0] * n, y = f.ty + DIRS[k][1] * n; if (w.blocked(x, y) || w.bombAt(x, y)) break; if (w.players.some(p => seen(p) && Math.round(p.x) === x && Math.round(p.y) === y)) return k; } return -1;
}

export function stepFoe(w, f, dt) {
  if (w.phase !== 'play') return; if (f.stun > 0) { f.stun -= dt; return; } if (f.type === 'boss') return boss(w, f, dt);
  const d = FOES[f.type]; for (const p of w.players) if (p.alive && p.air <= 0 && p.dash <= 0 && Math.hypot(p.x - f.x, p.y - f.y) < d.r + 0.24) w.hurt(p, -1, 'touch', { dx: Math.sign(p.x - f.x), dy: Math.sign(p.y - f.y) }); f.tm -= dt;
  if (f.type === 'turret') {
    if (f.st === 0 && f.tm <= 0) { const k = look(w, f, 9); if (k >= 0) { f.dir = k; f.st = 1; f.tm = 0.85; const cells = []; for (let n = 1; n <= 9; n++) { const x = f.tx + DIRS[k][0] * n, y = f.ty + DIRS[k][1] * n; if (w.blocked(x, y)) break; cells.push([x, y]); } w.warn(cells, 0.85, 'laser'); } else f.tm = 0.12; }
    else if (f.st === 1 && f.tm <= 0) { f.st = 0; f.tm = 1.8; w.emit('zap', f.id, f.dir); } return;
  }
  let sp = d.speed; if (f.type === 'hound' && f.st === 1) sp = 3.7;
  const gx = f.tx - f.x, gy = f.ty - f.y, l = Math.abs(gx) + Math.abs(gy), m = sp * dt;
  if (l > m) { f.x += Math.sign(gx) * Math.min(m, Math.abs(gx)); f.y += Math.sign(gy) * Math.min(m, Math.abs(gy)); return; }
  f.x = f.tx; f.y = f.ty; const go = k => { const x = f.tx + DIRS[k][0], y = f.ty + DIRS[k][1]; if (!open(w, f, x, y)) return false; f.dir = k; f.tx = x; f.ty = y; return true; };
  let want = -1; const wise = f.type === 'hound' || f.type === 'sapper' || f.type === 'guard';
  if (wise && threatened(w, f.tx, f.ty)) { const ks = [0, 1, 2, 3].filter(k => open(w, f, f.tx + DIRS[k][0], f.ty + DIRS[k][1])).sort((a, b) => threatened(w, f.tx + DIRS[a][0], f.ty + DIRS[a][1]) - threatened(w, f.tx + DIRS[b][0], f.ty + DIRS[b][1])); if (ks.length && w.rand() < 0.75) want = ks[0]; }
  else if (f.type === 'hound') { const k = look(w, f, 6); if (k >= 0) { if (!f.st) w.emit('growl', f.id); f.st = 1; want = k; } else { f.st = 0; want = w.rand() < 0.7 ? chase(w, f, 8) : -1; } }
  else if (f.type === 'guard') want = chase(w, f, 12); else if (f.type === 'mite') want = w.rand() < 0.6 ? chase(w, f, 7) : -1;
  else if (f.type === 'wisp') { const n = nearest(w, f); if (n && n.d < 7 && w.rand() < 0.65) { const dx = n.p.x - f.x, dy = n.p.y - f.y; want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; } }
  else if (f.type === 'sapper' && f.tm <= 0) { const n = nearest(w, f), exits = DIRS.filter(([a, b]) => open(w, f, f.tx + a, f.ty + b)).length; if (n && n.d < 4 && exits > 1 && !w.bombs.some(b => b.o === -1 && b.src === f.id)) { w.addBomb(-1, f.tx, f.ty, { r: 2, src: f.id }); w.emit('place', -1, f.tx, f.ty, 0); f.tm = 5; } else want = chase(w, f, 9); }
  if (wise && want >= 0 && threatened(w, f.tx + DIRS[want][0], f.ty + DIRS[want][1]) && !threatened(w, f.tx, f.ty)) { return; }
  if (want >= 0 && go(want)) return; if (w.rand() < 0.82 && go(f.dir)) return; const r = Math.floor(w.rand() * 4); for (let i = 0; i < 4; i++) { const k = (r + i) % 4; if (k !== (f.dir + 2) % 4 && go(k)) return; } go((f.dir + 2) % 4);
}

// st: 0 drift, 1 wind-up, 2 acting, 3 recovering
function boss(w, f, dt) {
  const B = BOSSES[f.kind], rage = f.hp <= f.max / 2 ? 1.3 : 1; for (const p of w.players) if (p.alive && p.air <= 0 && Math.hypot(p.x - f.x, p.y - f.y) < 1.25) w.hurt(p, -1, 'touch', { dx: Math.sign(p.x - f.x), dy: Math.sign(p.y - f.y) });
  f.tm -= dt * rage; const n = nearest(w, f), cx = Math.round(f.x), cy = Math.round(f.y); if (Math.hypot(f.x - cx, f.y - cy) < 0.3 || f.st === 2) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = cx + a, y = cy + b, o = w.at(x, y); if (o === OCC.CRATE) w.breakCrate(x, y, a, b); if (o === OCC.BARREL && f.st === 2) { w.occ[w.i(x, y)] = 0; w.addBomb(-1, x, y, { r: 2, f: 0.1 }).barrel = true; } }
  if (f.st === 0) {
    if (n) { const l = n.d || 1, s = B.speed * rage * dt; if (l > 1.6) { f.x += ((n.p.x - f.x) / l) * s; f.y += ((n.p.y - f.y) / l) * s; } f.dir = Math.abs(n.p.x - f.x) > Math.abs(n.p.y - f.y) ? (n.p.x > f.x ? 1 : 3) : n.p.y > f.y ? 2 : 0; }
    clampIn(w, f); if (f.tm <= 0 && n) {
      f.move = B.moves[f.step++ % B.moves.length]; f.st = 1; f.tm = 1; const x = cx, y = cy, cells = [], put = (a, b) => { if (a > 0 && b > 0 && a < w.W - 1 && b < w.H - 1 && w.at(a, b) !== OCC.SOLID) cells.push([a, b]); };
      if (f.move === 'charge') { const [dx, dy] = DIRS[f.dir]; for (let k = 2; k < w.W; k++) for (let s = -1; s <= 1; s++) put(x + dx * k + (dy ? s : 0), y + dy * k + (dx ? s : 0)); w.warn(cells, 1, 'mark'); }
      if (f.move === 'laser') { for (let k = 2; k < w.W; k++) for (const [dx, dy] of DIRS) for (let s = 0; s <= (rage > 1 ? 1 : 0); s++) put(x + dx * k + (dy ? s : 0), y + dy * k + (dx ? s : 0)); w.warn(cells, 1.15 / rage, 'laser'); f.tm = 1.2; }
      if (f.move === 'checker') { const o = f.step % 2; for (let a = 1; a < w.W - 1; a++) for (let b = 1; b < w.H - 1; b++) if ((((a >> 1) + (b >> 1)) & 1) === o && Math.hypot(a - x, b - y) < 9) put(a, b); w.warn(cells, 1.5 / rage, 'fire'); f.tm = 1.55; } w.emit('windup', f.id, f.move);
    } return;
  }
  if (f.st === 1) {
    if (f.tm > 0) return; f.st = 2; f.tm = 0.5;
    if (f.move === 'charge') f.tm = 1.5; if (f.move === 'spawn') { for (let k = 0; k < 2 + (rage > 1); k++) { const m = spawnFoe(w, w.rand() < 0.5 ? 'crawler' : 'mite', cx, cy); m.stun = 0.4; } w.emit('foespawn', f.x, f.y); }
    if (f.move === 'bombs') { const t = [0, 1, 2, 3].slice(0, rage > 1 ? 4 : 3).map(() => { const p = n ? n.p : f; return [Math.round(p.x + (w.rand() - 0.5) * 6), Math.round(p.y + (w.rand() - 0.5) * 6)]; }); for (const [x, y] of t) if (x > 0 && y > 0 && x < w.W - 1 && y < w.H - 1 && w.freeFloor(x, y)) { const b = w.addBomb(-1, f.x, f.y, { r: 2 + f.kind % 3, f: 2.6 }); Object.assign(b, { tx: x, ty: y, air: 0.6, at: 0.6 }); w.emit('throw', b.id, b.x, b.y); } } return;
  }
  if (f.st === 2) {
    if (f.move === 'charge') { const [dx, dy] = DIRS[f.dir], s = 9 * dt, x = f.x, y = f.y; f.x += dx * s; f.y += dy * s; clampIn(w, f); if (Math.abs(f.x - x) + Math.abs(f.y - y) < s * 0.5) { f.tm = 0; w.emit('slam', f.x + dx, f.y + dy, 2); f.stun = 1.1; } } if (f.tm <= 0) { f.st = 0; f.tm = 2.3; }
  }
}
function clampIn(w, f) { f.x = Math.min(w.W - 2.8, Math.max(1.8, f.x)); f.y = Math.min(w.H - 2.8, Math.max(1.8, f.y)); }
