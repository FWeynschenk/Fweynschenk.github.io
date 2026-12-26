export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const TAU = Math.PI * 2
export const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI }
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
export const dampA = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt))
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const h2 = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
export function noise2(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(h2(i, j, s), h2(i + 1, j, s), u), lerp(h2(i, j + 1, s), h2(i + 1, j + 1, s), u), v) }
export function fbm(x, y, o = 4, s = 0) { let r = 0, a = .5, n = 0; for (let k = 0; k < o; k++) { r += a * noise2(x, y, s + k); n += a; a *= .5; x *= 2.03; y *= 2.03 } return r / n }
export function ridge(x, y, o = 5, s = 0) { let r = 0, a = .5, n = 0; for (let k = 0; k < o; k++) { const q = 1 - Math.abs(noise2(x, y, s + k) * 2 - 1); r += a * q * q; n += a; a *= .5; x *= 2.07; y *= 2.07 } return r / n }
// quaternions and vectors as flat arrays with offsets (x y z w)
export const qmul = (o, i, a, j, b, k) => { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz }
export const qrot = (o, i, q, j, x, y, z) => { const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[i] = x + w * tx + b * tz - c * ty; o[i + 1] = y + w * ty + c * tx - a * tz; o[i + 2] = z + w * tz + a * ty - b * tx }
export const qaxis = (o, i, x, y, z, a) => { const s = Math.sin(a / 2); o[i] = x * s; o[i + 1] = y * s; o[i + 2] = z * s; o[i + 3] = Math.cos(a / 2) }
export const qnlerp = (o, i, a, j, b, k, t) => { const s = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3] < 0 ? -t : t, r = 1 - t; const x = a[j] * r + b[k] * s, y = a[j + 1] * r + b[k + 1] * s, z = a[j + 2] * r + b[k + 2] * s, w = a[j + 3] * r + b[k + 3] * s, l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l }
export const qfromto = (o, i, ax, ay, az, bx, by, bz) => { let w = ax * bx + ay * by + az * bz + 1, x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; if (w < 1e-5) { x = -az; y = 0; z = ax; w = 0; if (x * x + z * z < 1e-6) { x = 0; y = 1 } } const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l }
export const qframe = (o, i, xx, xy, xz, yx, yy, yz, zx, zy, zz) => { // columns X Y Z -> quaternion
  const t = xx + yy + zz; let x, y, z, w
  if (t > 0) { const s = .5 / Math.sqrt(t + 1); w = .25 / s; x = (yz - zy) * s; y = (zx - xz) * s; z = (xy - yx) * s }
  else if (xx > yy && xx > zz) { const s = 2 * Math.sqrt(1 + xx - yy - zz); w = (yz - zy) / s; x = .25 * s; y = (yx + xy) / s; z = (zx + xz) / s }
  else if (yy > zz) { const s = 2 * Math.sqrt(1 + yy - xx - zz); w = (zx - xz) / s; x = (yx + xy) / s; y = .25 * s; z = (zy + yz) / s }
  else { const s = 2 * Math.sqrt(1 + zz - xx - yy); w = (xy - yx) / s; x = (zx + xz) / s; y = (zy + yz) / s; z = .25 * s }
  o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = w }
