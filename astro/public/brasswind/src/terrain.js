// Island generator: signed distance fields sampled on a grid, turned into meshes with surface nets.
// The same grids answer distance queries for bots and give the physics its triangles.
import { MAPS } from './data.js';
import { clamp, lerp, rng, smooth, TAU } from './util.js';

const P = new Uint8Array(512); { const r = rng(77); const a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const f1 = t => t * t * (3 - 2 * t);
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f1(x - X), v = f1(y - Y), w = f1(z - Z), a = X & 255, b = Y & 255, c = Z & 255;
  const h = (i, j, k) => P[P[P[(a + i) & 255] + ((b + j) & 255)] + ((c + k) & 255)];
  return (lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w) / 127.5) - 1;
}
const fbm = (x, y, z, o = 3) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f, z * f); a *= 0.5; f *= 2.07; } return s; };
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
const smax = (a, b, k) => -smin(-a, -b, k);

// Local space: y = 0 at the walkable top (or crown of the arch).
function field(o, seed) {
  const s = seed * 13.7, { r, h } = o;
  if (o.type === 'float') return (x, y, z) => {
    const a = Math.atan2(z, x), R = r * (1 + 0.24 * noise(Math.cos(a) * 1.3 + s, Math.sin(a) * 1.3, 0.5)), d = Math.hypot(x, z);
    const depth = clamp(-y / h), prof = R * Math.pow(1 - depth * 0.97, 0.62) * (1 - 0.12 * smooth(0, 0.15, depth) * 0);
    const strata = 2 * noise(x * 0.014 + s, y * 0.2, z * 0.014);
    const side = (d - prof) * 0.72 + fbm(x * 0.055 + s, y * 0.035, z * 0.055) * r * 0.26 + strata * 0.5;
    const hill = fbm(x * 0.035 + s, 7, z * 0.035, 3) * r * 0.16 - smooth(R * 0.55, R, d) * r * 0.07;
    return smax(side, y - hill, 2.5);
  };
  if (o.type === 'arch') return (x, y, z) => {
    const w = noise(x * 0.04 + s, y * 0.04, z * 0.04) * 6, yy = y + h * 0.5, q = Math.hypot(x, Math.max(yy + r * 0.6, 0) * 0.92 + Math.min(yy + r * 0.6, 0) * 0) - r;
    const leg = 1 + smooth(0, -r * 1.5, yy) * 0.7, thick = h * 0.42 * leg;
    return (Math.hypot(q, z * 0.8 + w * 0.6) - thick) * 0.8 + fbm(x * 0.06 + s, y * 0.045, z * 0.06) * h * 0.38 + Math.sin(y * 0.5 + w) * 0.7;
  };
  const mesa = o.type === 'mesa';
  return (x, y, z) => {
    const a = Math.atan2(z, x), R = r * (1 + 0.3 * noise(Math.cos(a) * 1.4 + s, Math.sin(a) * 1.4, y * 0.012)), d = Math.hypot(x, z), depth = clamp(-y / h);
    const prof = R * (mesa ? 0.82 + 0.4 * depth : 0.42 + 0.75 * Math.pow(depth, 0.8)) * (1 + 0.1 * Math.sin(depth * 11 + s));
    const crag = fbm(x * 0.05 + s, y * 0.022, z * 0.05, 4) * r * 0.42, strata = 2.2 * noise(x * 0.012 + s, y * 0.17, z * 0.012);
    const top = mesa ? fbm(x * 0.04 + s, 3, z * 0.04) * 6 : fbm(x * 0.06 + s, 3, z * 0.06) * r * 0.7 - d * 0.9;
    return smax((d - prof) * 0.75 + crag + strata * 0.5, y - top, mesa ? 3 : 5);
  };
}

function build(o, seed) {
  const f = field(o, seed), arch = o.type === 'arch', rx = arch ? o.r + o.h * 1.25 : o.r * (o.type === 'float' ? 1.55 : 2.3), rz = arch ? o.h * 1.5 + 6 : rx;
  // Only the part of a spire above the storm is ever visible.
  const down = o.type === 'float' ? o.h * 1.15 : Math.min(o.y + 62, arch ? 999 : o.h * 1.02), up = arch ? o.h * 1.1 : Math.max(10, o.r * 0.6);
  const c = clamp(Math.cbrt((2 * rx) * (2 * rz) * (down + up) / 150000), 1.5, 4);
  const nx = Math.ceil(2 * rx / c) + 2, ny = Math.ceil((down + up) / c) + 2, nz = Math.ceil(2 * rz / c) + 2, g = new Float32Array(nx * ny * nz), ox = -rx - c / 2, oy = -down, oz = -rz - c / 2;
  let i = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let l = 0; l < nx; l++) {
    let d = f(ox + l * c, oy + j * c, oz + k * c);
    if (l === 0 || k === 0 || l === nx - 1 || k === nz - 1 || j === ny - 1) d = Math.max(d, c * 0.5);
    g[i++] = d;
  }
  return { ...nets(g, nx, ny, nz, c, ox, oy, oz), g, nx, ny, nz, c, ox, oy, oz };
}

function nets(g, nx, ny, nz, c, ox, oy, oz) {
  const pos = [], nor = [], idx = [], map = new Int32Array(nx * ny * nz).fill(-1), sx = 1, sy = nx, sz = nx * ny, off = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const i = x + y * sy + z * sz; let m = 0; for (let k = 0; k < 8; k++) { v[k] = g[i + off[k]]; if (v[k] < 0) m |= 1 << k; }
    if (m === 0 || m === 255) continue;
    let n = 0, px = 0, py = 0, pz = 0;
    for (const [a, b] of E) if (((m >> a) ^ (m >> b)) & 1) { const t = v[a] / (v[a] - v[b]); px += (a & 1) + t * ((b & 1) - (a & 1)); py += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); pz += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
    px /= n; py /= n; pz /= n; map[i] = pos.length / 3; pos.push(ox + (x + px) * c, oy + (y + py) * c, oz + (z + pz) * c);
    const L = (a, b, t) => a + (b - a) * t;
    let gx = L(L(v[1] - v[0], v[3] - v[2], py), L(v[5] - v[4], v[7] - v[6], py), pz), gy = L(L(v[2] - v[0], v[3] - v[1], px), L(v[6] - v[4], v[7] - v[5], px), pz), gz = L(L(v[4] - v[0], v[5] - v[1], px), L(v[6] - v[2], v[7] - v[3], px), py);
    const l = Math.hypot(gx, gy, gz) || 1; nor.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, c2, d, flip) => (flip ? idx.push(a, b, c2, a, c2, d) : idx.push(a, c2, b, a, d, c2));
  for (let z = 1; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const i = x + y * sy + z * sz, s = g[i] < 0;
    if (y > 0 && s !== g[i + sx] < 0) quad(map[i], map[i - sy], map[i - sy - sz], map[i - sz], s);
    if (s !== g[i + sy] < 0) quad(map[i], map[i - sz], map[i - sz - sx], map[i - sx], s);
    if (y > 0 && s !== g[i + sz] < 0) quad(map[i], map[i - sx], map[i - sx - sy], map[i - sy], s);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
}

const cache = new Map();
export function makeTerrain(key) {
  if (cache.has(key)) return cache.get(key);
  const def = MAPS[key], parts = [], props = [], r = rng(key.length * 991 + key.charCodeAt(0));
  def.islands.forEach((o, n) => {
    const seed = n + 1 + key.charCodeAt(1), mesh = build(o, seed), ao = occlusion(mesh);
    parts.push({ ...o, mesh, ao, copies: o.half ? [{ x: o.x, z: o.z, flip: 1 }, { x: -o.x, z: -o.z, flip: -1 }] : [{ x: o.x, z: o.z, flip: 1 }] });
    scatter(o, mesh, r, def).forEach(p => { props.push({ ...p, x: o.x + p.x, y: o.y + p.y, z: o.z + p.z }); if (o.half) props.push({ ...p, x: -o.x - p.x, y: o.y + p.y, z: -o.z - p.z, rot: p.rot + Math.PI }); });
  });
  const t = { key, def, parts, props };
  // Approximate distance to the nearest rock.
  t.dist = (x, y, z) => {
    let best = 1e3;
    for (const o of parts) {
      const m = o.mesh, hx = (m.nx - 1) * m.c / 2, hy = (m.ny - 1) * m.c, hz = (m.nz - 1) * m.c / 2, ly = y - o.y - m.oy;
      for (const c of o.copies) {
        const lx = (x - c.x) * c.flip, lz = (z - c.z) * c.flip;
        const ex = Math.max(Math.abs(lx) - hx + m.c, 0), ey = Math.max(-ly, ly - hy + m.c, 0), ez = Math.max(Math.abs(lz) - hz + m.c, 0), e = Math.hypot(ex, ey, ez);
        if (e >= best) continue;
        const gx = clamp((lx - m.ox) / m.c, 0, m.nx - 1.001), gy = clamp(ly / m.c, 0, m.ny - 1.001), gz = clamp((lz - m.oz) / m.c, 0, m.nz - 1.001), i = gx | 0, j = gy | 0, k = gz | 0, u = gx - i, v = gy - j, w = gz - k, q = i + j * m.nx + k * m.nx * m.ny, S = m.nx * m.ny, g = m.g;
        const d = lerp(lerp(lerp(g[q], g[q + 1], u), lerp(g[q + m.nx], g[q + m.nx + 1], u), v), lerp(lerp(g[q + S], g[q + S + 1], u), lerp(g[q + S + m.nx], g[q + S + m.nx + 1], u), v), w);
        best = Math.min(best, e > 0 ? Math.hypot(e, Math.max(d, 0)) : d);
      }
    }
    return best;
  };
  cache.set(key, t); return t;
}

// Ambient occlusion per vertex: compare the field a few steps along the normal with the step length.
function occlusion(m) {
  const n = m.pos.length / 3, out = new Float32Array(n), S = m.nx * m.ny;
  const at = (x, y, z) => { const i = clamp(Math.round((x - m.ox) / m.c), 0, m.nx - 1), j = clamp(Math.round((y - m.oy) / m.c), 0, m.ny - 1), k = clamp(Math.round((z - m.oz) / m.c), 0, m.nz - 1); return m.g[i + j * m.nx + k * S]; };
  for (let i = 0; i < n; i++) { let o = 0, w = 1, t = 0; for (const s of [4, 9, 16]) { const d = at(m.pos[i * 3] + m.nor[i * 3] * s, m.pos[i * 3 + 1] + m.nor[i * 3 + 1] * s, m.pos[i * 3 + 2] + m.nor[i * 3 + 2] * s); o += w * clamp(1 - d / (s * 0.62)); t += w; w *= 0.7; } out[i] = 1 - 0.75 * o / t; }
  return out;
}

function scatter(o, m, r, def) {
  const out = [], n = m.pos.length / 3; if (o.type === 'arch') return out;
  const flat = []; for (let i = 0; i < n; i++) if (m.nor[i * 3 + 1] > 0.86 && m.pos[i * 3 + 1] > -14 - (o.type === 'spire' ? 40 : 0)) flat.push(i);
  const count = Math.min(flat.length, Math.round(o.r * (def.cover === 'ash' ? 0.7 : 1.9))), used = [];
  const free = (x, z, d) => used.every(u => Math.hypot(u[0] - x, u[1] - z) > d + u[2]);
  const put = (kind, d, s) => { for (let t = 0; t < 14; t++) { const i = flat[Math.floor(r() * flat.length)], x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; if (free(x, z, d)) { used.push([x, z, d]); out.push({ kind, x, y: y - 0.35, z, rot: r() * TAU, s }); return; } } };
  if (flat.length > 30) {
    if (o.type !== 'spire') { put(def.cover === 'ash' ? 'stack' : 'mill', 7, 1); for (let i = 0; i < o.r / 9; i++) put('house', 4.5, 0.85 + r() * 0.4); if (o.r > 38) put('crane', 6, 1); } else if (r() < 0.6) put('beacon', 4, 1);
    for (let i = 0; i < count; i++) put(def.cover === 'ash' ? (r() < 0.6 ? 'rock' : 'dead') : r() < 0.86 ? 'pine' : 'rock', 1.4, 0.7 + r() * 0.8);
  }
  return out;
}
