// The map: road spline, colliders, tower pads, islands and scenery.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { shared } from './gfx.js';
import { build, bevel, mesh, mat, cottage, burrow } from './models.js';
import { biomeOf, Props } from './biomes.js';
import { clamp, lerp, TAU, rng, smooth } from './util.js';

export const PAD_R = 1.2, FEET = 0.54;
export let HALF = 1.95, PAD_OFF = 4.15; // set per road
export const MAPS = [
  { name: 'S-bend', pts: [[-14, -6], [-6.5, -7], [1, -6.5], [5.6, -2.8], [1, 0.4], [-5, 1.8], [-7.6, 5.2], [-3, 8.2], [4, 7.4], [13, 6]] },
  { name: 'Arch', pts: [[-14.5, 6], [-9, 6.4], [-6.4, 1], [-5, -5], [0, -8], [5, -5], [6.4, 1], [9, 6.4], [14.5, 6]] },
  { name: 'Zigzag', pts: [[-14.5, -6], [-8.6, -6.2], [-5, -1.4], [-6.6, 4.6], [-1.4, 7.8], [3, 3], [4.2, -3.6], [9, -6.6], [14.5, -3.4]] },
  { name: 'Short cut', pts: [[-15, -2], [-10, -7.2], [-3, -6.6], [0, 0], [3, 6.6], [10, 7.2], [15, 2]] },
  { name: 'Switchback', pts: [[-14, -5.6], [-8.6, -6.9], [-1.6, -6.7], [5, -6.4], [8.8, -3.1], [5, -0.1], [-1.6, 0.1], [-7.2, 1], [-9.4, 4.2], [-5.6, 7.4], [1, 7.1], [7.4, 6.8], [14, 5.8]] },
  { name: 'Wave', pts: [[-15, 2.6], [-11.6, -3.4], [-7.4, -6.4], [-3.6, -0.4], [0, 6.2], [3.6, 0.4], [7.4, -6.4], [11.6, -3.4], [15, 2.6]] },
  { name: 'Staircase', pts: [[-15, -7], [-9.4, -7], [-6.6, -3.4], [-4, 0], [1, 0.6], [3.6, 3.8], [6.4, 7], [14.5, 7]] },
  { name: 'Crescent', pts: [[-13.6, 8], [-12, 0], [-7.2, -6.2], [0, -8], [7.2, -6.2], [12, 0], [13.6, 8]] },
];
export function roadShape(seed) { const r = rng(seed ^ 0x51ed), flip = r() < 0.5 ? -1 : 1, m = MAPS[Math.floor(r() * MAPS.length)]; return { r, flip, name: m.name, pts: m.pts.map(([x, z]) => [x, z * flip]) }; }

// Adds triplanar grain, bumps, moss and ice to a standard material.
export function detail(m, { scale = 0.35, bump = 0.5, moss = 0, mossC = [0.2, 0.31, 0.055], ice = false, amount = 0.45 } = {}) {
  m.customProgramCacheKey = () => [scale, bump, moss, mossC, ice, amount].join();
  const ice_ = ice; m.onBeforeCompile = s => {
    s.uniforms.tNoise = shared.tNoise; s.uniforms.uIce = shared.ice; s.uniforms.time = shared.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp; wn=mat3(instanceMatrix)*wn;
        #endif
        vWP=(modelMatrix*wp).xyz; vWN=normalize(mat3(modelMatrix)*wn); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler3D; varying vec3 vWP; varying vec3 vWN; uniform sampler3D tNoise; uniform vec4 uIce[16]; uniform float time; float gH, gIce, gTar, gWet, gHot;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec4 n=texture(tNoise,vWP*${scale.toFixed(3)}), n2=texture(tNoise,vWP*${(scale * 0.31).toFixed(3)}+.3);
          gH=n.a*.55+n.g*.7; diffuseColor.rgb*=1.+(${amount.toFixed(2)})*((n.a-.5)*1.1+(n2.b-.5)*.9+(n.g-.45)*.7);
          float mo=${moss.toFixed(2)}*smoothstep(.50,.68,n2.b+n.a*.16)*smoothstep(.35,.8,vWN.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${mossC.map(v => v.toFixed(3)).join()})*(.65+.8*n.a),mo);
          gIce=0.; gTar=0.; gWet=0.; gHot=0.; ${ice ? 'for(int i=0;i<16;i++){ vec4 k=uIce[i]; if(k.z>0.){ float ty=floor(k.w*.5); float q=min((k.w-ty*2.)*1.01,1.)*smoothstep(k.z+(n2.b-.5)*2.2,k.z-.5+(n2.b-.5)*2.2,length(vWP.xz-k.xy)); if(ty<.5) gIce=max(gIce,q); else if(ty<1.5) gTar=max(gTar,q); else if(ty<2.5) gWet=max(gWet,q); else gHot=max(gHot,q); } }' : ''}
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.30,.46,.56)+vec3(.01,.05,.08),gWet*.9); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.035,.03),gHot*.9);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.015,.020)+.03*n.a,gTar*.95);
          float cr=smoothstep(.045,.0,abs(n2.r-.52)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.42,.80,.93),vec3(.95),cr*.8+n.a*.15),gIce*.92); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(mix(roughnessFactor,.06,gIce),.18,gTar),.04,gWet);')
      .replace('#include <emissivemap_fragment>', ice_ ? '#include <emissivemap_fragment>\n{ float e=texture(tNoise,vWP*.5+vec3(0.,time*.05,0.)).g; totalEmissiveRadiance+=vec3(3.4,.75,.10)*gHot*smoothstep(.42,.66,e)*(1.+.3*sin(time*5.+e*20.)); }' : '#include <emissivemap_fragment>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); float hx=dFdx(gH), hy=dFdy(gH); vec3 r1=cross(dy,normal), r2=cross(normal,dx); float det=dot(dx,r1);
          vec3 gr=sign(det)*(hx*r1+hy*r2); normal=normalize(abs(det)*normal-gr*${(bump * 0.12).toFixed(4)}*(1.-max(gIce*.8,gWet*.9))); }`);
  };
  return m;
}

// Triangles that sway in the wind. B: positions, C: colours.
let grassMat;
export function grassMesh(B, C) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const n = new Float32Array(B.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  if (!grassMat) { grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }); grassMat.onBeforeCompile = q => { q.uniforms.time = shared.time; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', 'vec3 transformed=position; if(gl_VertexID%3==2){ transformed.x+=sin(time*2.1+position.x*.7+position.z*.5)*.07; transformed.z+=cos(time*1.7+position.x*.4)*.05; }'); }; }
  const e = new THREE.Mesh(g, grassMat); e.receiveShadow = true; return e;
}

export class World {
  constructor(seed, phys, R, opt = {}) {
    const shape = roadShape(seed), r = this.r = shape.r; HALF = opt.half || 1.95; PAD_OFF = HALF + 2.2; this.maxPads = opt.pads || 8;
    this.b = biomeOf(opt.biome); this.group = new THREE.Group(); this.fxGroup = new THREE.Group();
    const pts = shape.pts;
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z], i) => new THREE.Vector3(x, 0.2 + 1.9 * (i / (pts.length - 1)) + Math.sin(i * 1.3) * 0.22, z)), false, 'centripetal');
    curve.arcLengthDivisions = 800;
    this.len = curve.getLength(); this.N = Math.round(this.len / 0.25); this.step = this.len / this.N;
    this.pos = []; this.tan = []; this.right = [];
    for (let i = 0; i <= this.N; i++) {
      const p = curve.getPointAt(i / this.N), t = curve.getTangentAt(i / this.N); t.y = 0; t.normalize();
      this.pos.push(p); this.tan.push(t); this.right.push(new THREE.Vector3(-t.z, 0, t.x));
    }
    this.#colliders(phys, R); this.#mats(); this.#road(); this.#pads(phys, R); this.#home(); this.#grass(); this.#backdrop();
  }
  // Point on the road at distance s, offset sideways.
  at(s, lat = 0) {
    const f = clamp(s / this.step, 0, this.N - 0.001), i = Math.floor(f), t = f - i, a = this.pos[i], b = this.pos[i + 1], rt = this.right[i], tn = this.tan[i];
    return { x: lerp(a.x, b.x, t) + rt.x * lat, y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) + rt.z * lat, t: tn, r: rt };
  }
  // Closest road position. With a hint only nearby samples are checked.
  near(x, z, hint = -1) {
    let best = 1e9, bi = 0;
    const scan = (a, b, st) => { for (let i = Math.max(0, a); i <= Math.min(this.N, b); i += st) { const p = this.pos[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; bi = i; } } };
    if (hint >= 0) { const c = Math.round(hint / this.step); scan(c - 8, c + 8, 1); }
    if (hint < 0 || best > 12) { best = 1e9; scan(0, this.N, 5); const c = bi; scan(c - 5, c + 5, 1); }
    const p = this.pos[bi], rt = this.right[bi], tn = this.tan[bi], dx = x - p.x, dz = z - p.z;
    return { s: bi * this.step + dx * tn.x + dz * tn.z, lat: dx * rt.x + dz * rt.z, y: p.y, d: Math.sqrt(best), i: bi };
  }
  #colliders(phys, R) {
    const st = 5;
    for (let i = 0; i < this.N; i += st) {
      const v = []; for (const k of [i, Math.min(i + st, this.N)]) { const p = this.pos[k], q = this.right[k]; for (const s of [-HALF, HALF]) for (const y of [0, -1]) v.push(p.x + q.x * s, p.y + y, p.z + q.z * s); }
      phys.createCollider(R.ColliderDesc.convexHull(new Float32Array(v)).setFriction(0.45).setRestitution(0));
    }
  }
  #mats() {
    const { stone = [1, 1, 1], rock = [1, 1, 1], moss: [mossC, k] = [[0.2, 0.31, 0.055], 0.62], turf } = this.b;
    this.stone = detail(new THREE.MeshStandardMaterial({ color: new THREE.Color(...stone), vertexColors: true, roughness: 0.86 }), { scale: 0.21, bump: 1, moss: k, mossC, ice: true });
    this.rock = detail(new THREE.MeshStandardMaterial({ color: new THREE.Color(...rock), vertexColors: true, roughness: 0.95 }), { scale: 0.13, bump: 2.4, amount: 0.8, moss: k * 0.8, mossC });
    this.turf = detail(new THREE.MeshStandardMaterial({ color: turf, roughness: 1 }), { scale: 0.18, bump: 1.4, amount: 0.7 });
    build.stone = this.boulderMat = build.stone || detail(new THREE.MeshStandardMaterial({ color: 0xa79c8c, roughness: 0.9 }), { scale: 0.2, bump: 2 });
  }
  #road() {
    const r = this.r, geos = [], M = new THREE.Matrix4(), c = new THREE.Color();
    const tint = (g, col) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
    for (let s = 0.4; s < this.len - 0.2; s += 0.92) {
      const cuts = [-HALF]; const n = r() < 0.45 ? 2 : 3; for (let i = 1; i < n; i++) cuts.push(-HALF + (i / n + (r() - 0.5) * 0.17) * HALF * 2); cuts.push(HALF);
      for (let i = 0; i < n; i++) {
        const w = cuts[i + 1] - cuts[i], lat = (cuts[i] + cuts[i + 1]) / 2, p = this.at(s, lat), g = bevel(w - 0.05, 0.42, 0.87, 0.07);
        M.makeRotationY(Math.atan2(p.t.x, p.t.z) + (r() - 0.5) * 0.035); M.setPosition(p.x, p.y - 0.225 + (r() - 0.5) * 0.045, p.z); g.applyMatrix4(M);
        const v = 0.86 + r() * 0.22; c.setRGB(0.88 * v, 0.72 * v, 0.52 * v); if (r() < 0.12) c.setRGB(0.80 * v, 0.54 * v, 0.38 * v); geos.push(tint(g, c));
      }
    }
    const road = new THREE.Mesh(mergeGeometries(geos), this.stone); road.castShadow = road.receiveShadow = true; this.group.add(road);
    // Rocky keel under the road.
    const V = [], I = [], C = [], A = 9; let row = 0;
    for (let i = 0; i <= this.N; i += 2) {
      const p = this.pos[i], q = this.right[i], s = i * this.step, end = Math.min(smooth(-0.5, 2, s), smooth(this.len + 0.5, this.len - 2, s));
      const deep = (1.5 + 1.3 * Math.sin(s * 0.31 + 1) ** 2 + 0.9 * Math.sin(s * 0.83) ** 2) * (0.3 + 0.7 * end);
      for (let k = 0; k <= A; k++) { const a = Math.PI * (k / A), n = 0.86 + 0.24 * Math.sin(s * 1.9 + k * 2.3) * Math.sin(k * 5.1 + s * 0.7), x = -Math.cos(a) * (HALF - 0.04) * (k === 0 || k === A ? 1 : n), y = -0.2 - Math.sin(a) ** 0.8 * deep * n; V.push(p.x + q.x * x, p.y + y, p.z + q.z * x); const d = 0.66 - 0.3 * Math.sin(a); C.push(d, d * 0.80, d * 0.66); }
      if (row) for (let k = 0; k < A; k++) { const b = row * (A + 1) + k, o = b - A - 1; I.push(o, o + 1, b, o + 1, b + 1, b); } row++;
    }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals();
    this.rock.side = THREE.DoubleSide; const keel = new THREE.Mesh(g, this.rock); keel.receiveShadow = keel.castShadow = true; this.group.add(keel);
  }
  // Turf disc with a ragged rock cone below.
  island(R, depth, seedN = 0) {
    const g = new THREE.Group(), n = 26, rows = 6, V = [], C = [], I = [], w = (a, k) => 1 + 0.09 * Math.sin(a * 3 + seedN) + 0.06 * Math.sin(a * 7 + seedN * 2 + k);
    for (let k = 0; k <= rows; k++) for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, t = k / rows, rr = R * w(a, k * 0.8) * (1 - t ** 1.5) * (1 - 0.12 * Math.sin(k * 2.1 + i * 1.7)) + 0.02; V.push(Math.cos(a) * rr, -0.1 - t * depth * (0.85 + 0.25 * Math.sin(a * 5 + seedN)), Math.sin(a) * rr); const d = 0.68 - t * 0.28; C.push(d, d * 0.78, d * 0.62); }
    for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    let geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I); geo = geo.toNonIndexed(); geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, this.rock), top = new THREE.CylinderGeometry(R, R * 0.97, 0.24, n, 1), p = top.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = Math.hypot(p.getX(i), p.getZ(i)) > 0.01 ? w(a, 0) * 1.03 : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    const turf = new THREE.Mesh(top, this.turf); turf.position.y = -0.12; for (const m of [rock, turf]) { m.castShadow = m.receiveShadow = true; g.add(m); }
    return g;
  }
  #pads(phys, R) {
    this.pads = []; const r = this.r; let side = r() < 0.5 ? 1 : -1; const every = this.maxPads < 5 ? 9 : this.maxPads < 8 ? 6 : 4.6;
    for (let s = 6; s < this.len - 5; s += 0.5) {
      const last = this.pads[this.pads.length - 1]; if (last && s - last.s < every) continue;
      for (const sd of [side, -side]) {
        const c = this.at(s), p = this.at(s, PAD_OFF * sd);
        if (this.near(p.x, p.z).d < PAD_OFF - 0.35 || this.pads.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 3.1)) continue;
        const g = this.island(PAD_R, 2.2 + r(), r() * 9); g.position.set(p.x, c.y + 0.02, p.z); this.group.add(g);
        const fwd = new THREE.Vector3(-p.r.x * sd, 0, -p.r.z * sd);
        // Slippery cone so gnomes slide off instead of standing on a pad.
        phys.createCollider(R.ColliderDesc.cone(0.55, PAD_R).setTranslation(p.x, c.y + 0.35, p.z).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Min));
        this.pads.push({ x: p.x, y: c.y, z: p.z, s, side: sd, fwd, road: c, yaw: Math.atan2(fwd.x, fwd.z), tower: null, i: this.pads.length });
        side = -sd; break;
      }
      if (this.pads.length >= this.maxPads) break;
    }
  }
  #home() {
    const e = this.at(this.len), s = this.at(0), h = this.island(4.6, 6, 2); h.position.set(e.x + e.t.x * 4.1, e.y - 0.05, e.z + e.t.z * 4.1);
    const c = cottage(); c.rotation.y = Math.atan2(-e.t.x, -e.t.z); c.position.set(e.t.x * 0.9, 0, e.t.z * 0.9); c.scale.setScalar(1.15); h.add(c); this.house = c;
    this.home = new THREE.Vector3(h.position.x, h.position.y, h.position.z);
    const P = new Props(this.r); for (let i = 0; i < 6; i++) { const a = Math.atan2(e.t.z, e.t.x) + (i - 2.5) * 0.62; P.add(this.b.props[i % this.b.props.length], Math.cos(a) * 3.5, 0, Math.sin(a) * 3.5); } h.add(...P.bake());
    const fence = mat(0xfff6e4, 0.7); for (let i = 0; i < 17; i++) { const a = Math.atan2(e.t.z, e.t.x) + 0.52 + (i / 16) * (TAU - 1.04) - Math.PI + 0.0, b = a + Math.PI; if (Math.abs(Math.sin((b - Math.atan2(-e.t.z, -e.t.x)) / 2)) < 0.28) continue; const q = mesh(bevel(0.13, 0.6, 0.08, 0.03), fence, Math.cos(b) * 4.25, 0.3, Math.sin(b) * 4.25); q.rotation.y = -b; h.add(q); }
    this.group.add(h);
    const b = this.island(3.5, 5, 5); b.position.set(s.x - s.t.x * 2.6, s.y - 0.06, s.z - s.t.z * 2.6); const w = burrow(this.b.id === 'meadow' ? undefined : new THREE.Color(this.b.turf).multiplyScalar(0.82).getHex()); w.rotation.y = Math.atan2(s.t.x, s.t.z); w.position.set(s.t.x * 1.3, 0, s.t.z * 1.3); b.add(w); this.group.add(b);
    this.chimney = new THREE.Vector3(0.75, 3.8, -0.45);
  }
  #grass() {
    const [g0, g1, gS, gL, gH] = this.b.grass, F = this.b.flowers, few = this.b.thin || 1, r = this.r, B = [], C = [], col = new THREE.Color(), blades = (x, y, z, h) => {
      const a = r() * TAU, w = 0.05 + r() * 0.03, l = (r() - 0.5) * 0.25, m = (r() - 0.5) * 0.25; h *= gH; col.setHSL(g0 + r() * g1, gS, gL + r() * 0.14);
      if (r() < 0.05) col.setHex(F[Math.floor(r() * F.length)]).multiplyScalar(0.85);
      B.push(x - Math.cos(a) * w, y, z - Math.sin(a) * w, x + Math.cos(a) * w, y, z + Math.sin(a) * w, x + l, y + h, z + m); C.push(col.r * 0.5, col.g * 0.5, col.b * 0.5, col.r * 0.5, col.g * 0.5, col.b * 0.5, col.r * 1.35, col.g * 1.35, col.b * 1.35);
    };
    const disc = (cx, cy, cz, R, n, hole) => { for (let i = 0; i < n * few; i++) { const a = r() * TAU, q = Math.sqrt(lerp(hole * hole, 1, r())) * R; blades(cx + Math.cos(a) * q, cy - 0.02, cz + Math.sin(a) * q, 0.14 + r() * 0.2); } };
    for (const p of this.pads) disc(p.x, p.y + 0.02, p.z, PAD_R * 0.98, 200, 0.55);
    disc(this.home.x, this.home.y, this.home.z, 4.5, 1700, 0.42);
    const s = this.at(0); disc(s.x - s.t.x * 2.6, s.y - 0.06, s.z - s.t.z * 2.6, 3.4, 600, 0.6);
    for (let i = 0; i < 1500 * few; i++) { const d = r() * this.len, k = Math.sin(d * 0.7) * Math.sin(d * 0.23 + 2); if (k < 0) continue; const p = this.at(d, (r() < 0.5 ? -1 : 1) * (HALF - 0.02 - r() * r() * 0.28)); blades(p.x, p.y - 0.06, p.z, 0.12 + r() * 0.16); }
    this.group.add(grassMesh(B, C));
  }
  #backdrop() {
    const r = this.r; this.floaters = [];
    for (const [x, y, z, s] of [[-31, -7, -22, 3.4], [30, -5, -25, 4.4], [-4, -9, -33, 5], [38, -9, 6, 3.4], [-37, -8, 9, 4], [14, -10, 27, 2.6], [-20, -10, 25, 2.8], [55, -4, -52, 7], [-52, -3, -56, 8], [4, -2, -80, 10]]) {
      const g = this.island(s, s * 1.7, r() * 9); g.position.set(x, y, z);
      const P = new Props(r); for (let i = 0; i < 3 + s * 0.8; i++) { const a = r() * TAU, d = Math.sqrt(r()) * s * 0.72; P.add(this.b.props[i % this.b.props.length], Math.cos(a) * d, 0, Math.sin(a) * d); } g.add(...P.bake(false));
      g.traverse(o => { o.castShadow = false; }); this.group.add(g); this.floaters.push({ g, y, p: r() * TAU });
    }
  }
  update(time) { for (const f of this.floaters) { f.g.position.y = f.y + Math.sin(time * 0.35 + f.p) * 0.45; f.g.rotation.y = Math.sin(time * 0.1 + f.p) * 0.12; } }
  dispose() { this.group.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); this.group.removeFromParent(); }
}
