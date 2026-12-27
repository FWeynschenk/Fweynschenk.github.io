// Procedural models. No image or mesh files are loaded.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { TAU, rand } from './util.js';

const cache = new Map();
export function mat(color, rough = 0.72, metal = 0, glow = 0) {
  const k = [color, rough, metal, glow].join();
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: glow ? color : 0, emissiveIntensity: glow }));
  return cache.get(k);
}
export function mesh(geo, m, x = 0, y = 0, z = 0, o = {}) {
  const e = new THREE.Mesh(geo, typeof m === 'number' ? mat(m) : m);
  e.position.set(x, y, z); e.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
  if (o.s) Array.isArray(o.s) ? e.scale.set(...o.s) : e.scale.setScalar(o.s);
  e.castShadow = e.receiveShadow = true;
  return e;
}
export const group = (...c) => { const g = new THREE.Group(); g.add(...c); return g; };
export const cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
export const ball = (r, n = 20) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7));

// Box with one ring of bevel; good highlights for few triangles.
export function bevel(w, h, d, b = 0.06) {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2];
  const v = [0, 0, 0], c = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    let l = 0;
    for (let k = 0; k < 3; k++) { const t = p.getComponent(i, k), s = Math.sign(t); c[k] = s * (half[k] - b); v[k] = Math.abs(t) > 0.4 ? s : 0; l += v[k] * v[k]; }
    l = Math.sqrt(l) || 1;
    for (let k = 0; k < 3; k++) { p.setComponent(i, k, c[k] + (v[k] / l) * b); n.setComponent(i, k, v[k] / l); }
  }
  return g;
}

/* ---------- Gnomes: one merged geometry, animated in the vertex shader ---------- */
const PART = { body: 0, footL: 1, footR: 2, armL: 3, armR: 4, hat: 5, barrel: 6, crown: 7, shield: 8, horn: 9, helmet: 10, spikes: 11, pack: 12, flame: 13, dome: 14, shards: 15, drill: 16, hammer: 17, pogo: 18, broom: 19, staff: 20, rope: 21 };
function gnomeGeometry() {
  const parts = [];
  const add = (geo, color, part, tint, m = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...m), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    const n = g.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3), inf = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); inf.set([part, tint], i * 2); }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', g.attributes.position); out.setAttribute('normal', g.attributes.normal);
    out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('aInfo', new THREE.BufferAttribute(inf, 2));
    parts.push(out);
  };
  const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 14);
  const sp = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b);
  add(sp(0.17), 0x4a2a18, PART.footL, 0, [-0.16, -0.45, 0.05], [0.95, 0.62, 1.35]);
  add(sp(0.17), 0x4a2a18, PART.footR, 0, [0.16, -0.45, 0.05], [0.95, 0.62, 1.35]);
  add(lathe([[0, -0.4], [0.3, -0.38], [0.36, -0.28], [0.35, -0.1], [0.29, 0.08], [0.2, 0.18], [0, 0.2]]), 0xffffff, PART.body, 2);
  add(cyl(0.352, 0.365, 0.085, 14), 0x3a2116, PART.body, 0, [0, -0.17, 0]);
  add(new THREE.BoxGeometry(0.13, 0.11, 0.05), 0xffcf4a, PART.body, 0, [0, -0.17, 0.355]);
  add(sp(0.225, 12, 9), 0xf2b48c, PART.body, 0, [0, 0.26, 0.02]);
  add(sp(0.085), 0xf0846a, PART.body, 0, [0, 0.245, 0.27]);
  add(sp(0.1), 0xf6a088, PART.body, 0, [-0.13, 0.22, 0.17], [1, 0.75, 0.6]);
  add(sp(0.1), 0xf6a088, PART.body, 0, [0.13, 0.22, 0.17], [1, 0.75, 0.6]);
  add(sp(0.038, 8, 6), 0x140c0a, PART.body, 0, [-0.088, 0.315, 0.222]);
  add(sp(0.038, 8, 6), 0x140c0a, PART.body, 0, [0.088, 0.315, 0.222]);
  // Beard: three overlapping tufts, moustache on top.
  add(sp(0.21, 12, 9), 0xfdf6ea, PART.body, 0, [0, 0.03, 0.17], [1, 1.25, 0.62]);
  add(sp(0.13), 0xfdf6ea, PART.body, 0, [0, -0.17, 0.27], [0.95, 1.3, 0.6], [0.2, 0, 0]);
  add(sp(0.09), 0xffffff, PART.body, 0, [-0.085, 0.175, 0.255], [1.35, 0.6, 0.6], [0, 0, 0.35]);
  add(sp(0.09), 0xffffff, PART.body, 0, [0.085, 0.175, 0.255], [1.35, 0.6, 0.6], [0, 0, -0.35]);
  add(lathe([[0.0, 0.36], [0.31, 0.36], [0.325, 0.4], [0.3, 0.44], [0.255, 0.56], [0.2, 0.7], [0.145, 0.85], [0.085, 1.0], [0.03, 1.11], [0, 1.13]]), 0xffffff, PART.hat, 1);
  add(new THREE.TorusGeometry(0.3, 0.05, 7, 16), 0xffffff, PART.hat, 1, [0, 0.4, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  for (const [s, p] of [[-1, PART.armL], [1, PART.armR]]) {
    add(new THREE.CapsuleGeometry(0.085, 0.2, 3, 8), 0xffffff, p, 2, [s * 0.36, -0.06, 0.02], [1, 1, 1], [0, 0, s * 0.32]);
    add(sp(0.095), 0xf2b48c, p, 0, [s * 0.42, -0.24, 0.03]);
  }
  add(lathe([[0, -0.3], [0.2, -0.3], [0.25, -0.12], [0.265, 0], [0.25, 0.12], [0.2, 0.3], [0, 0.3]]), 0x9a3324, PART.barrel, 0, [0, -0.02, -0.52]);
  for (const y of [-0.2, 0.2]) add(cyl(0.25, 0.25, 0.05, 14), 0x2a2a2e, PART.barrel, 0, [0, y - 0.02, -0.52]);
  add(cyl(0.02, 0.02, 0.2, 5), 0xffe9a0, PART.barrel, 0, [0, 0.36, -0.52], [1, 1, 1], [0.3, 0, 0.2]);
  add(cyl(0.36, 0.33, 0.13, 16), 0xffc93a, PART.crown, 0, [0, 0.45, 0]);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; add(new THREE.ConeGeometry(0.075, 0.2, 5), 0xffc93a, PART.crown, 0, [Math.cos(a) * 0.33, 0.58, Math.sin(a) * 0.33]); add(sp(0.035, 6, 5), 0xd8262c, PART.crown, 0, [Math.cos(a) * 0.33, 0.69, Math.sin(a) * 0.33]); }
  // Round shield held in front, piper's horn, iron helmet, spiked boots, saboteur's pack.
  add(cyl(0.36, 0.36, 0.07, 20), 0x2f6fb0, PART.shield, 0, [0, -0.06, 0.52], [1, 1, 1], [Math.PI / 2, 0, 0]); add(new THREE.TorusGeometry(0.36, 0.045, 7, 22), 0xe8eef2, PART.shield, 0, [0, -0.06, 0.54]); add(sp(0.1), 0xe8eef2, PART.shield, 0, [0, -0.06, 0.57], [1, 1, 0.6]);
  add(cyl(0.05, 0.05, 0.4, 8), 0xf0c040, PART.horn, 0, [0.12, 0.12, 0.45], [1, 1, 1], [1.35, 0, -0.3]); add(cyl(0.2, 0.05, 0.24, 14), 0xf0c040, PART.horn, 0, [0.21, 0.17, 0.72], [1, 1, 1], [1.35, 0, -0.3]);
  add(cyl(0.33, 0.34, 0.42, 16), 0x9aa7b0, PART.helmet, 0, [0, 0.42, 0]); add(new THREE.SphereGeometry(0.33, 16, 8, 0, TAU, 0, Math.PI / 2), 0x9aa7b0, PART.helmet, 0, [0, 0.63, 0], [1, 0.7, 1]); add(new THREE.BoxGeometry(0.46, 0.07, 0.1), 0x15191c, PART.helmet, 0, [0, 0.4, 0.3]); add(cyl(0.38, 0.38, 0.3, 14), 0x8a969e, PART.helmet, 0, [0, -0.04, 0]);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.045, 0.16, 6), 0xdfe6ea, PART.spikes, 0, [s * 0.16 + (i % 2 - 0.5) * 0.17, -0.45, 0.05 + (i < 2 ? 0.2 : -0.12)], [1, 1, 1], [i < 2 ? 1.2 : -1.2, 0, 0]); add(cyl(0.3, 0.33, 0.1, 14), 0xdfe6ea, PART.spikes, 0, [0, -0.36, 0]);
  add(new THREE.BoxGeometry(0.42, 0.46, 0.24), 0x5f6f3a, PART.pack, 0, [0, -0.02, -0.42]); add(cyl(0.045, 0.045, 0.75, 8), 0xb8c2c8, PART.pack, 0, [0.2, 0.16, -0.5], [1, 1, 1], [0, 0, 0.45]); add(new THREE.TorusGeometry(0.11, 0.045, 6, 12, 4.4), 0xb8c2c8, PART.pack, 0, [0.02, 0.55, -0.5]);
  // Flames, diving bell, ice shell, drill, hammer, pogo stick, broom, staff, rope belt.
  const wood = 0x9a6a3a, steel = 0xb8c2c8;
  for (const [x, y, z, h, c] of [[0, 0.95, 0, 0.62, 0xff7a1a], [0.2, 0.72, 0.1, 0.42, 0xffb02a], [-0.2, 0.74, -0.08, 0.46, 0xff9a22], [0.3, 0.12, -0.1, 0.34, 0xff7a1a], [-0.31, 0.1, 0.02, 0.36, 0xffb02a], [0.02, 0.1, -0.36, 0.44, 0xff8a1e], [0, 1.02, 0.02, 0.34, 0xffe27a]]) { add(new THREE.ConeGeometry(h * 0.34, h, 8), c, PART.flame, 3, [x, y + h * 0.3, z]); add(sp(h * 0.34, 8, 6), c, PART.flame, 3, [x, y - h * 0.18, z]); }
  add(new THREE.TorusGeometry(0.33, 0.06, 8, 20), 0xd9a441, PART.dome, 0, [0, 0.1, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); add(new THREE.TorusGeometry(0.38, 0.045, 7, 22), 0xd9a441, PART.dome, 0, [0, 0.42, 0.03], [1, 1.05, 1]); add(new THREE.SphereGeometry(0.43, 18, 10, 0, TAU, 0, 1.25), 0xd9a441, PART.dome, 0, [0, 0.4, -0.05], [1, 1, 1], [-1.1, 0, 0]); add(new THREE.TorusGeometry(0.17, 0.035, 6, 16), 0xe8eef2, PART.dome, 0, [0, 0.32, 0.36]); add(cyl(0.12, 0.12, 0.5, 10), 0xe0483f, PART.dome, 0, [0.14, -0.02, -0.42]); add(cyl(0.12, 0.12, 0.5, 10), 0xe0483f, PART.dome, 0, [-0.14, -0.02, -0.42]);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, y = -0.3 + (i % 5) * 0.17; add(new THREE.OctahedronGeometry(0.2 + (i % 3) * 0.04), [0xa9ecfa, 0xd6f7ff, 0x86d6ee][i % 3], PART.shards, 0, [Math.cos(a) * 0.35, y, Math.sin(a) * 0.35], [0.7, 1.7, 0.7], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6]); }
  add(new THREE.ConeGeometry(0.21, 0.62, 12), steel, PART.drill, 0, [0, -0.02, 0.86], [1, 1, 1], [Math.PI / 2, 0, 0]); add(cyl(0.2, 0.2, 0.22, 12), 0xe0a63a, PART.drill, 0, [0, -0.02, 0.45], [1, 1, 1], [Math.PI / 2, 0, 0]); for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.17 - i * 0.05, 0.025, 5, 14), 0x5f6b72, PART.drill, 0, [0, -0.02, 0.66 + i * 0.16]); add(cyl(0.07, 0.09, 0.12, 10), 0xfff2b0, PART.drill, 0, [0, 0.62, 0.3], [1, 1, 1], [Math.PI / 2, 0, 0]);
  add(cyl(0.035, 0.035, 0.9, 8), wood, PART.hammer, 0, [0.42, 0.18, 0.2], [1, 1, 1], [0.35, 0, -0.2]); add(new THREE.BoxGeometry(0.24, 0.22, 0.44), 0x59646b, PART.hammer, 0, [0.51, 0.62, 0.36], [1, 1, 1], [0.35, 0, -0.2]); add(new THREE.BoxGeometry(0.44, 0.44, 0.04), 0x6b4a2a, PART.hammer, 0, [0, -0.2, 0.36], [1, 1, 1], [-0.12, 0, 0]);
  add(cyl(0.035, 0.035, 0.95, 8), steel, PART.pogo, 0, [0, -0.35, 0.22]); add(cyl(0.03, 0.03, 0.5, 8), 0xe02b30, PART.pogo, 0, [0, 0.1, 0.42], [1, 1, 1], [0, 0, Math.PI / 2]); for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(0.085, 0.02, 5, 12), 0x39424a, PART.pogo, 0, [0, -0.86 + i * 0.07, 0.22], [1, 1, 1], [Math.PI / 2, 0, 0]); add(new THREE.BoxGeometry(0.62, 0.05, 0.16), 0xe02b30, PART.pogo, 0, [0, -0.55, 0.12]);
  add(cyl(0.03, 0.03, 1.15, 8), wood, PART.broom, 0, [0.4, 0.1, 0.28], [1, 1, 1], [0.5, 0, -0.1]); add(cyl(0.08, 0.2, 0.34, 10), 0xe8c25a, PART.broom, 0, [0.35, -0.47, -0.04], [1.2, 1, 0.7], [0.5, 0, -0.1]); add(cyl(0.09, 0.09, 0.06, 10), 0xd8232a, PART.broom, 0, [0.36, -0.3, 0.06], [1.2, 1, 0.7], [0.5, 0, -0.1]);
  add(cyl(0.032, 0.04, 1.35, 8), 0x6b3f22, PART.staff, 0, [-0.46, 0.16, 0.16]); add(sp(0.13, 12, 9), 0xc79bff, PART.staff, 3, [-0.46, 0.94, 0.16]); for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry(0.035, 0.22, 5), 0x6b3f22, PART.staff, 0, [-0.46 + Math.cos(i * 2.09) * 0.11, 0.86, 0.16 + Math.sin(i * 2.09) * 0.11], [1, 1, 1], [Math.sin(i * 2.09) * 0.4, 0, -Math.cos(i * 2.09) * 0.4]);
  for (const y of [-0.05, 0.02]) add(new THREE.TorusGeometry(0.33, 0.04, 6, 18), 0xe2c48e, PART.rope, 0, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); add(sp(0.08), 0xe2c48e, PART.rope, 0, [0, 0, 0.35]);
  return mergeGeometries(parts);
}
const GNOME_HEAD = /* glsl */`
attribute vec2 aInfo; attribute vec4 iA, iB; attribute vec3 iHat, iCoat; varying float vFlash, vGlow, vGhost; varying vec3 vTint;
uniform float time;
mat3 rx(float a){ float s=sin(a),c=cos(a); return mat3(1.,0.,0.,0.,c,s,0.,-s,c); }
mat3 rz(float a){ float s=sin(a),c=cos(a); return mat3(c,s,0.,-s,c,0.,0.,0.,1.); }
void gnome(inout vec3 p, inout vec3 n){
  float w=sin(iA.x), f=iA.y; int k=int(aInfo.x+.5);
  if(k==1||k==2){ float s=k==1?1.:-1.; mat3 m=rx(s*w*.75*(1.-f)+f*sin(time*23.+iA.x+s*2.)*.8); vec3 o=vec3(0.,-.18,0.); p=m*(p-o)+o; p.y+=max(0.,s*cos(iA.x))*.09*(1.-f); n=m*n; }
  if(k==3||k==4){ float s=k==3?-1.:1.; vec3 o=vec3(s*.3,.06,0.); mat3 m=rz(s*f*(2.3+.5*sin(time*27.+iA.x*3.+s)))*rx(s*w*.7*(1.-f)); p=m*(p-o)+o; n=m*n; }
  if(k==5||k==7){ float h=max(p.y-.42,0.); p.xz+=iB.xy*h*h*1.9; p.y-=dot(iB.xy,iB.xy)*h*h*.8; }
  if(k>5&&mod(floor(iB.z/exp2(float(k-6))+.01),2.)<.5) p=vec3(0.);
  if(k==13) p.xz*=1.+.16*sin(time*19.+p.y*9.+iA.x);
  if(k==16) { float s=sin(time*22.),c=cos(time*22.); if(p.z>.5) p.xy=mat2(c,s,-s,c)*(p.xy+vec2(0.,.02))-vec2(0.,.02); }
  if(k==5&&iA.w>.5) p=vec3(p.x*.7,.38+(p.y-.38)*.16,p.z*.7);
  float sq=iA.z; p.y=(p.y+.54)*(1.-sq)-.54; p.xz*=1.+sq*.55;
}`;
function injectGnome(m, color) {
  m.onBeforeCompile = s => {
    s.uniforms.time = GTIME;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GNOME_HEAD);
    if (color) {
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(normal); vec3 gp=position; gnome(gp,objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed=gp; vFlash=iB.w; vTint=aInfo.y>2.5?vec3(1.):aInfo.y>1.5?iCoat:aInfo.y>.5?iHat:vec3(1.); vGlow=aInfo.y>2.5?1.:0.; vGhost=mod(floor(iB.z/65536.+.0001),2.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFlash, vGlow, vGhost; varying vec3 vTint;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vTint; if(vGhost>.5){ if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>.62) discard; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.74,1.),.55); }')
        .replace('#include <emissivemap_fragment>', `float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
          totalEmissiveRadiance+=diffuseColor.rgb*rim*vec3(1.,.8,.6)*.75+vFlash*vec3(1.,.85,.6)*1.4+vGlow*diffuseColor.rgb*2.6+vGhost*vec3(.16,.26,.5)*(.6+rim*2.);`);
    } else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; vec3 gn=vec3(0.,1.,0.); gnome(transformed,gn);');
  };
  return m;
}
const GTIME = { value: 0 };
export const gnomeTime = GTIME;
export const MAXG = 260;
export function gnomeMesh(n = MAXG) {
  const geo = gnomeGeometry();
  const at = (name, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const a = { iA: at('iA', 4), iB: at('iB', 4), iHat: at('iHat', 3), iCoat: at('iCoat', 3) };
  const m = new THREE.InstancedMesh(geo, injectGnome(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 }), true), n);
  m.customDepthMaterial = injectGnome(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
  m.at = a; return m;
}
export const hatGeometry = () => new THREE.LatheGeometry([[0.02, 0], [0.31, 0], [0.325, 0.04], [0.3, 0.08], [0.255, 0.2], [0.2, 0.34], [0.145, 0.49], [0.085, 0.64], [0, 0.77]].map(p => new THREE.Vector2(...p)), 12);

/* ---------- Towers: local +z points at the road ---------- */
const WOOD = 0xb0713c, WOOD2 = 0x7d4a26, IRON = 0x39424a, RED = 0xd22b2f, CREAM = 0xf7ead0, BRASS = 0xe0a63a, TEAL = 0x1c7f86, GOLD = 0xffd04a;
const iron = mat(IRON, 0.42, 0.75), brass = mat(BRASS, 0.3, 0.9);
function legs(h, r = 0.55) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const a = TAU / 8 + (i * TAU) / 4; g.add(mesh(cyl(0.07, 0.09, h * 1.05, 8), WOOD2, Math.cos(a) * r * 0.8, h / 2, Math.sin(a) * r * 0.8, { rx: -Math.sin(a) * 0.2, rz: Math.cos(a) * 0.2 })); }
  return g;
}
export const build = {
  fan() {
    const g = legs(0.9), head = new THREE.Group(); head.position.y = 1.55;
    head.add(mesh(new THREE.TorusGeometry(0.82, 0.13, 12, 32), RED), mesh(cyl(0.82, 0.62, 0.4, 28), mat(CREAM), 0, 0, -0.24, { rx: Math.PI / 2 }));
    const sp = new THREE.Group();
    for (let i = 0; i < 5; i++) { const b = mesh(bevel(0.3, 0.66, 0.05, 0.02), mat(CREAM, 0.5), 0, 0.4, 0, { ry: 0.6 }); const h = group(b); h.rotation.z = (i / 5) * TAU; sp.add(h); }
    sp.add(mesh(ball(0.17), brass, 0, 0, 0.05)); sp.position.z = 0.1; head.add(sp);
    for (let i = 0; i < 3; i++) head.add(mesh(new THREE.TorusGeometry(0.24 + i * 0.22, 0.015, 5, 28), iron, 0, 0, 0.2));
    g.add(head); return { group: g, spin: sp };
  },
  glove() {
    const g = group(mesh(bevel(1.25, 1.0, 1.2, 0.1), WOOD, 0, 0.62, -0.1), mesh(bevel(1.36, 0.14, 1.32, 0.05), iron, 0, 0.2, -0.1), mesh(bevel(1.36, 0.14, 1.32, 0.05), iron, 0, 1.06, -0.1), mesh(cyl(0.4, 0.4, 0.12, 24), iron, 0, 0.62, 0.5, { rx: Math.PI / 2 }));
    const coil = []; for (let i = 0; i <= 90; i++) { const a = (i / 90) * TAU * 6; coil.push(new THREE.Vector3(Math.cos(a) * 0.17, Math.sin(a) * 0.17, i / 90)); }
    const spring = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 110, 0.035, 5), iron, 0, 0.62, 0.5); spring.scale.z = 0.12;
    const r = mat(0xe02b30, 0.34), hand = group(mesh(ball(0.46, 24), r, 0, 0, 0.32, { s: [1.02, 0.92, 1.05] }), mesh(ball(0.3), r, 0, 0.1, 0.05, { s: [1.1, 0.9, 1] }), mesh(new THREE.CapsuleGeometry(0.15, 0.24, 4, 12), r, -0.4, 0.12, 0.2, { rx: 1.35, ry: 0.25 }), mesh(cyl(0.27, 0.3, 0.26, 20), mat(CREAM), 0, 0, -0.14, { rx: Math.PI / 2 }));
    hand.position.set(0, 0.62, 0.72); g.add(spring, hand);
    return { group: g, spring, hand };
  },
  wrecker(L = 6, H = 7, reach = 4.1) {
    const g = group(mesh(bevel(1.3, 0.5, 1.3, 0.08), iron, 0, 0.25, -0.3));
    for (const x of [-0.32, 0.32]) g.add(mesh(bevel(0.15, H, 0.15, 0.03), RED, x, H / 2, -0.5));
    for (let i = 0; i < 9; i++) g.add(mesh(bevel(0.07, 0.95, 0.07, 0.02), RED, 0, 0.7 + i * (H - 1) / 8.6, -0.5, { rz: i % 2 ? 0.8 : -0.8 }));
    const bl = reach + 1.1; g.add(mesh(bevel(0.5, 0.2, bl, 0.05), RED, 0, H, bl / 2 - 0.9), mesh(bevel(0.8, 0.6, 0.6, 0.08), iron, 0, H, -1.2), mesh(cyl(0.2, 0.2, 0.6, 16), brass, 0, H, reach, { rz: Math.PI / 2 }));
    const arm = new THREE.Group(); arm.position.set(0, H, reach);
    arm.add(mesh(cyl(0.05, 0.05, L, 8), iron, 0, -L / 2, 0));
    const b = mesh(ball(0.88, 28), mat(0x2b3137, 0.32, 0.85), 0, -L, 0); arm.add(b, mesh(cyl(0.18, 0.3, 0.3, 14), iron, 0, -L + 0.92, 0));
    g.add(arm); return { group: g, arm, ball: b };
  },
  cannon() {
    const base = group(mesh(cyl(0.75, 0.9, 0.5, 24), 0x8f8a80, 0, 0.25, 0)), t = new THREE.Group(); t.position.y = 0.95;
    t.add(mesh(bevel(0.16, 0.7, 1.0, 0.05), WOOD, -0.42, -0.12, 0), mesh(bevel(0.16, 0.7, 1.0, 0.05), WOOD, 0.42, -0.12, 0));
    for (const x of [-0.56, 0.56]) t.add(mesh(cyl(0.36, 0.36, 0.1, 18), WOOD2, x, -0.22, -0.05, { rz: Math.PI / 2 }));
    const gun = new THREE.Group(), br = mat(0x2f363c, 0.3, 0.9);
    gun.add(mesh(cyl(0.27, 0.37, 1.5, 24), br, 0, 0, 0.42, { rx: Math.PI / 2 }), mesh(ball(0.37), br, 0, 0, -0.33), mesh(new THREE.TorusGeometry(0.28, 0.07, 10, 24), brass, 0, 0, 1.15), mesh(new THREE.TorusGeometry(0.35, 0.05, 10, 24), brass, 0, 0, 0.1), mesh(cyl(0.2, 0.2, 0.05, 18), mat(0x080808, 1), 0, 0, 1.17, { rx: Math.PI / 2 }));
    gun.position.y = 0.18; t.add(gun); base.add(t); return { group: base, turret: t, gun };
  },
  magnet() {
    const g = legs(0.8, 0.5), head = new THREE.Group(); head.position.y = 1.35; const r = mat(0xd22b2f, 0.35, 0.1), s = mat(0xdde3e6, 0.25, 0.9);
    head.add(mesh(new THREE.TorusGeometry(0.55, 0.22, 14, 30, Math.PI), r, 0, 0, -0.1, { rx: -Math.PI / 2 }));
    for (const x of [-0.55, 0.55]) head.add(mesh(cyl(0.22, 0.22, 0.45, 20), r, x, 0, 0.12, { rx: Math.PI / 2 }), mesh(cyl(0.225, 0.225, 0.28, 20), s, x, 0, 0.48, { rx: Math.PI / 2 }));
    g.add(head, mesh(cyl(0.35, 0.45, 0.4, 18), brass, 0, 0.85, 0)); return { group: g, head };
  },
  spinner(len = 6.2) {
    const g = group(mesh(cyl(0.6, 0.85, 0.5, 24), TEAL, 0, 0.25, 0), mesh(cyl(0.22, 0.3, 0.9, 16), iron, 0, 0.7, 0)), arm = new THREE.Group(); arm.position.y = 0.95;
    const a = 0xd22b2f, n = 6; for (let i = 0; i < n; i++) arm.add(mesh(cyl(0.24, 0.24, len / n, 16), i % 2 ? CREAM : a, 0, 0, (i + 0.5) * len / n, { rx: Math.PI / 2 }));
    arm.add(mesh(ball(0.27), a, 0, 0, len), mesh(ball(0.36), brass)); g.add(arm); return { group: g, arm };
  },
  frost() {
    const ice = new THREE.MeshStandardMaterial({ color: 0x9fe4f5, roughness: 0.08, emissive: 0x2aa7c8, emissiveIntensity: 0.35 }), g = group(mesh(cyl(0.8, 0.95, 0.35, 8), 0x6f7d86, 0, 0.17, 0)), c = new THREE.Group();
    c.add(mesh(new THREE.OctahedronGeometry(0.5), ice, 0, 1.25, 0, { s: [0.8, 2, 0.8] }));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.add(mesh(new THREE.OctahedronGeometry(0.26), ice, Math.cos(a) * 0.5, 0.55 + (i % 2) * 0.12, Math.sin(a) * 0.5, { s: [0.7, 1.9, 0.7], rz: -Math.cos(a) * 0.45, rx: Math.sin(a) * 0.45 })); }
    g.add(c); return { group: g, crystal: c };
  },
  pump() {
    const g = group(mesh(cyl(0.7, 0.8, 1.0, 20), mat(0x2a2a2e, 0.35, 0.5), 0, 0.5, 0), mesh(cyl(0.74, 0.74, 0.1, 20), mat(BRASS, 0.3, 0.9), 0, 0.85, 0), mesh(cyl(0.12, 0.12, 1.0, 12), iron, 0, 1.1, 0.35, { rx: 1.2 }), mesh(cyl(0.2, 0.14, 0.25, 14), brass, 0, 1.27, 0.85, { rx: 1.2 })), h = new THREE.Group(); h.position.y = 1.15; h.add(mesh(bevel(0.12, 0.12, 1.3, 0.03), RED, 0, 0.2, -0.3)); g.add(h); return { group: g, handle: h };
  },
  sign() {
    const g = group(mesh(cyl(0.08, 0.1, 2.2, 8), WOOD2, 0, 1.1, 0)); for (const [y, r, c] of [[1.9, 0.25, RED], [1.45, -0.4, TEAL], [1.0, 0.1, 0xe0a63a]]) { const s = group(mesh(bevel(1.1, 0.32, 0.1, 0.04), c, 0.15, 0, 0.08), mesh(new THREE.ConeGeometry(0.22, 0.26, 4), c, 0.8, 0, 0.08, { rz: -Math.PI / 2 })); s.position.y = y; s.rotation.y = r; g.add(s); } return { group: g };
  },
  wheel() {
    const g = group(mesh(cyl(0.42, 0.72, 1.7, 10), mat(CREAM), 0, 0.85, 0), mesh(new THREE.ConeGeometry(0.55, 0.55, 10), RED, 0, 1.95, 0)), sp = new THREE.Group(); sp.position.set(0, 1.6, 0.62); for (let i = 0; i < 4; i++) { const b = group(mesh(bevel(0.08, 1.25, 0.05, 0.02), WOOD2, 0, 0.62, 0), mesh(bevel(0.34, 0.9, 0.03, 0.01), CREAM, 0.17, 0.75, 0)); b.rotation.z = i * Math.PI / 2; sp.add(b); } sp.add(mesh(ball(0.12), brass)); g.add(sp); return { group: g, spin: sp };
  },
  hose() {
    const g = group(mesh(cyl(0.75, 0.85, 0.35, 22), 0x8f8a80, 0, 0.17, 0), mesh(cyl(0.34, 0.4, 0.95, 20), RED, 0, 0.7, -0.1), mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, TAU, 0, Math.PI / 2), RED, 0, 1.17, -0.1), mesh(cyl(0.1, 0.1, 0.14, 6), brass, 0, 1.58, -0.1)), head = new THREE.Group(); head.position.set(0, 1.0, 0.1);
    for (const s of [-1, 1]) g.add(mesh(cyl(0.16, 0.16, 0.2, 14), brass, s * 0.4, 0.8, -0.1, { rz: Math.PI / 2 }), mesh(cyl(0.1, 0.1, 0.1, 6), brass, s * 0.54, 0.8, -0.1, { rz: Math.PI / 2 }));
    head.add(mesh(cyl(0.17, 0.2, 0.5, 18), mat(0x1c7f86, 0.4), 0, 0.2, 0.25, { rx: Math.PI / 2 }), mesh(cyl(0.1, 0.17, 0.55, 18), brass, 0, 0.2, 0.72, { rx: Math.PI / 2 }), mesh(new THREE.TorusGeometry(0.12, 0.04, 8, 18), iron, 0, 0.2, 0.98), mesh(new THREE.TorusGeometry(0.42, 0.075, 8, 26), 0xe6d2a4, 0, -0.42, -0.62, { rx: 0.2 }), mesh(new THREE.TorusGeometry(0.28, 0.075, 8, 24), 0xe6d2a4, 0, -0.42, -0.62, { rx: 0.2 }));
    g.add(head); return { group: g, head };
  },
  torch() {
    const g = legs(0.75, 0.6), head = new THREE.Group(); head.position.set(0, 1.0, 0); const cu = mat(0xc8703a, 0.3, 0.85);
    head.add(mesh(cyl(0.36, 0.36, 0.95, 22), cu, -0.3, 0.12, -0.35, { rx: Math.PI / 2 }), mesh(cyl(0.36, 0.36, 0.95, 22), RED, 0.3, 0.12, -0.35, { rx: Math.PI / 2 }), mesh(ball(0.355), cu, -0.3, 0.12, 0.12), mesh(ball(0.355), RED, 0.3, 0.12, 0.12), mesh(cyl(0.13, 0.13, 1.0, 16), iron, 0, 0.22, 0.55, { rx: Math.PI / 2 }), mesh(cyl(0.26, 0.13, 0.34, 18), iron, 0, 0.22, 1.12, { rx: Math.PI / 2 }), mesh(ball(0.13), mat(0xff9a3a, 1, 0, 5), 0, 0.22, 1.24));
    for (const z of [-0.6, -0.1]) head.add(mesh(bevel(1.3, 0.09, 0.12, 0.03), brass, 0, 0.42, z)); g.add(head); return { group: g, head };
  },
  hammer() {
    const g = group(mesh(bevel(1.5, 0.4, 1.4, 0.08), 0x8f8a80, 0, 0.2, 0), mesh(bevel(0.2, 1.0, 0.7, 0.05), WOOD2, -0.5, 0.7, 0), mesh(bevel(0.2, 1.0, 0.7, 0.05), WOOD2, 0.5, 0.7, 0), mesh(cyl(0.13, 0.13, 1.4, 14), brass, 0, 0.75, 0, { rz: Math.PI / 2 })), arm = new THREE.Group(); arm.position.y = 0.75;
    arm.add(mesh(bevel(0.26, 3.7, 0.26, 0.05), WOOD, 0, 1.75, 0), mesh(bevel(0.36, 0.14, 0.36, 0.03), iron, 0, 1.2, 0), mesh(cyl(0.68, 0.68, 1.55, 24), WOOD, 0, 3.95, 0.05, { rx: Math.PI / 2 })); for (const z of [-0.62, 0.72]) arm.add(mesh(cyl(0.72, 0.72, 0.18, 24), iron, 0, 3.95, z, { rx: Math.PI / 2 })); arm.add(mesh(cyl(0.5, 0.5, 0.06, 24), RED, 0, 3.95, 0.83, { rx: Math.PI / 2 }));
    arm.rotation.x = 0; g.add(arm); return { group: g, arm };
  },
  hive() {
    const g = group(mesh(cyl(0.1, 0.13, 0.9, 8), WOOD2, 0, 0.45, 0), mesh(bevel(1.15, 0.12, 1.15, 0.04), WOOD, 0, 0.92, 0)), s = mat(0xe8b23c, 0.85); for (let i = 0; i < 6; i++) g.add(mesh(new THREE.TorusGeometry([0.42, 0.5, 0.5, 0.42, 0.3, 0.14][i], 0.15, 10, 26), s, 0, 1.1 + i * 0.2, 0, { rx: Math.PI / 2 })); g.add(mesh(cyl(0.44, 0.48, 0.9, 20), s, 0, 1.5, 0), mesh(cyl(0.15, 0.15, 0.12, 16), mat(0x1a1008, 1), 0, 1.3, 0.62, { rx: Math.PI / 2 }));
    for (const [x, y, z] of [[0.7, 1.9, 0.4], [-0.6, 2.2, 0.3], [0.35, 1.0, 0.85], [-0.75, 1.35, 0.5]]) g.add(mesh(ball(0.1, 10), mat(0xffd21f, 0.5), x, y, z, { s: [1, 0.8, 1.35] }), mesh(ball(0.102, 10), mat(0x1a1410, 0.6), x, y, z, { s: [1.02, 0.82, 0.4] }), mesh(ball(0.09, 8), mat(0xffffff, 0.3), x, y + 0.1, z, { s: [1.6, 0.2, 0.7] }));
    return { group: g };
  },
  tesla() {
    const g = group(mesh(cyl(0.72, 0.9, 0.4, 8), 0x5f6b72, 0, 0.2, 0), mesh(cyl(0.2, 0.26, 1.7, 16), 0x2c3339, 0, 1.2, 0)), cu = mat(0xc8703a, 0.3, 0.85), top = new THREE.Group(); for (let i = 0; i < 9; i++) g.add(mesh(new THREE.TorusGeometry(0.31 - i * 0.008, 0.06, 8, 22), cu, 0, 0.55 + i * 0.16, 0, { rx: Math.PI / 2 }));
    top.position.y = 2.35; top.add(mesh(new THREE.TorusGeometry(0.55, 0.19, 14, 34), mat(0xdde3e6, 0.22, 0.95), 0, 0, 0, { rx: Math.PI / 2 }), mesh(ball(0.27), mat(0x8fd0ff, 0.4, 0, 2.6), 0, 0.12, 0)); for (let i = 0; i < 4; i++) top.add(mesh(cyl(0.05, 0.05, 0.5, 8), iron, Math.cos(i * 1.571) * 0.28, 0, Math.sin(i * 1.571) * 0.28, { rz: Math.PI / 2, ry: -i * 1.571 })); g.add(top); return { group: g, top };
  },
  harpoon() {
    const g = group(mesh(cyl(0.62, 0.85, 0.55, 20), WOOD2, 0, 0.27, 0), mesh(cyl(0.2, 0.26, 0.6, 14), iron, 0, 0.75, 0)), t = new THREE.Group(), spear = new THREE.Group(); t.position.y = 1.25;
    t.add(mesh(bevel(0.32, 0.26, 1.7, 0.06), WOOD, 0, 0, 0), mesh(cyl(0.3, 0.3, 0.42, 18), 0xe6d2a4, 0, -0.05, -0.62, { rz: Math.PI / 2 })); for (const s of [-1, 1]) t.add(mesh(cyl(0.05, 0.09, 1.1, 8), RED, s * 0.5, 0.04, 0.5, { rz: s * 1.15, rx: 0.35 }), mesh(cyl(0.36, 0.36, 0.06, 18), iron, s * 0.24, -0.05, -0.62, { rz: Math.PI / 2 }));
    spear.add(mesh(cyl(0.05, 0.05, 1.7, 8), iron, 0, 0.2, 0.55, { rx: Math.PI / 2 }), mesh(new THREE.ConeGeometry(0.15, 0.42, 4), mat(0xdde3e6, 0.25, 0.9), 0, 0.2, 1.58, { rx: Math.PI / 2 })); t.add(spear); g.add(t); return { group: g, turret: t, spear };
  },
  catapult() {
    const g = new THREE.Group(), arm = new THREE.Group(); for (const s of [-1, 1]) { g.add(mesh(bevel(0.18, 0.24, 2.0, 0.05), WOOD, s * 0.55, 0.45, 0), mesh(bevel(0.16, 1.2, 0.18, 0.04), WOOD2, s * 0.55, 0.95, 0.15, { rx: -0.25 }), mesh(bevel(0.16, 1.1, 0.16, 0.04), WOOD2, s * 0.55, 0.9, -0.35, { rx: 0.6 })); for (const z of [-0.7, 0.7]) g.add(mesh(cyl(0.33, 0.33, 0.14, 20), iron, s * 0.74, 0.33, z, { rz: Math.PI / 2 }), mesh(cyl(0.1, 0.1, 0.18, 12), brass, s * 0.76, 0.33, z, { rz: Math.PI / 2 })); }
    g.add(mesh(cyl(0.12, 0.12, 1.3, 14), brass, 0, 1.2, 0, { rz: Math.PI / 2 }), mesh(cyl(0.16, 0.16, 1.2, 12), 0xe6d2a4, 0, 0.55, 0.1, { rz: Math.PI / 2 })); arm.position.y = 1.2; arm.add(mesh(bevel(0.2, 1.9, 0.18, 0.04), WOOD, 0, 0.65, 0), mesh(cyl(0.42, 0.24, 0.24, 18), RED, 0, 1.62, 0.12, { rx: Math.PI / 2 }), mesh(ball(0.3), mat(0x20242a, 0.28, 0.5), 0, 1.62, 0.26)); arm.rotation.x = -0.9; g.add(arm); return { group: g, arm };
  },
  metro() {
    const body = mesh(cyl(0.32, 0.98, 2.1, 4), WOOD, 0, 1.2, 0, { ry: Math.PI / 4 }), g = group(mesh(bevel(1.6, 0.2, 1.6, 0.06), WOOD2, 0, 0.12, 0), body, mesh(bevel(0.62, 1.4, 0.05, 0.02), CREAM, 0, 1.1, 0.53, { rx: -0.215 }), mesh(ball(0.14), brass, 0, 2.34, 0)), arm = new THREE.Group(); arm.position.set(0, 0.5, 0.78);
    arm.add(mesh(cyl(0.035, 0.035, 1.9, 8), iron, 0, 0.95, 0), mesh(bevel(0.34, 0.26, 0.14, 0.04), RED, 0, 1.4, 0)); g.add(arm); return { group: g, arm };
  },
  /* ---------- Traps ---------- */
  puddle() { const w = mat(0x4fb4d8, 0.05, 0.1), g = group(mesh(cyl(1.5, 1.55, 0.1, 30), w), mesh(cyl(0.7, 0.72, 0.12, 24), w, 1.2, 0, 0.6)); for (const [x, y, z, r] of [[0.1, 0.75, 0, 0.26], [-0.5, 0.45, 0.3, 0.17], [0.55, 0.42, -0.2, 0.15]]) g.add(mesh(ball(r), w, x, y, z), mesh(new THREE.ConeGeometry(r * 0.86, r * 1.7, 16), w, x, y + r * 1.15, z)); return { group: g }; },
  coals() { const g = new THREE.Group(); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.28 * Math.sqrt(i); g.add(mesh(new THREE.IcosahedronGeometry(0.24 + (i % 3) * 0.05, 0), i % 3 ? mat(0x241a18, 1) : mat(0xff5a1a, 1, 0, 2.4), Math.cos(a) * r, 0.1 + (i % 4) * 0.03, Math.sin(a) * r, { ry: i })); } for (let i = 0; i < 5; i++) g.add(mesh(new THREE.ConeGeometry(0.18, 0.7, 10), mat(0xff8a2a, 1, 0, 2.5), Math.cos(i * 1.9) * 0.7, 0.5, Math.sin(i * 1.9) * 0.7)); return { group: g }; },
  bumper() { const g = group(mesh(cyl(0.85, 0.95, 0.24, 30), iron, 0, 0.12, 0)), top = new THREE.Group(); top.add(mesh(cyl(0.62, 0.62, 0.7, 28), CREAM, 0, 0.55, 0), mesh(new THREE.TorusGeometry(0.66, 0.16, 12, 34), mat(RED, 0.35), 0, 0.62, 0, { rx: Math.PI / 2 }), mesh(cyl(0.72, 0.62, 0.18, 30), mat(0x1c7f86, 0.4), 0, 0.98, 0), mesh(new THREE.SphereGeometry(0.5, 24, 10, 0, TAU, 0, Math.PI / 2), mat(GOLD, 0.4, 0, 0.6), 0, 1.05, 0, { s: [1, 0.45, 1] })); g.add(top); return { group: g, top }; },
  geyser() { const g = new THREE.Group(), m = mat(0x8d8378, 0.95), w = mat(0x8fd8ee, 0.1, 0, 0.25); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.add(mesh(new THREE.IcosahedronGeometry(0.42 + (i % 3) * 0.08, 0), m, Math.cos(a) * 1.0, 0.08, Math.sin(a) * 1.0, { ry: i * 2, s: [1, 0.7, 1] })); } g.add(mesh(cyl(0.85, 0.85, 0.1, 26), w, 0, 0.08, 0)); return { group: g }; },
  /* ---------- Card art only ---------- */
  splash() { const m = mat(0x3f9fe0, 0.15); return { group: group(mesh(ball(0.8, 28), m, 0, 0, 0, { s: [1, 1.12, 1] }), mesh(new THREE.ConeGeometry(0.42, 0.5, 20), m, 0, 0.98, 0, { rx: Math.PI }), mesh(cyl(0.12, 0.2, 0.2, 12), m, 0, 1.12, 0), mesh(new THREE.TorusGeometry(0.13, 0.05, 8, 16), RED, 0, 1.06, 0, { rx: Math.PI / 2 }), mesh(ball(0.16), mat(0xffffff, 0.2, 0, 0.6), -0.36, 0.42, 0.6, { s: [1, 1.5, 0.5], rz: -0.5 })) }; },
  flame() { const a = mat(0xff5a1a, 1, 0, 1.6), b = mat(0xffb02a, 1, 0, 2.2), c = mat(0xfff0b0, 1, 0, 2.4), f = (m, r, y, z, h) => [mesh(ball(r), m, 0, y, z), mesh(new THREE.ConeGeometry(r * 0.96, h, 20), m, 0, y + h * 0.52, z)]; const g = group(...f(a, 0.85, 0, 0, 2.1), ...f(b, 0.56, -0.1, 0.5, 1.4), ...f(c, 0.3, -0.18, 0.95, 0.8)); g.add(mesh(new THREE.ConeGeometry(0.4, 1.1, 14), a, 0.62, 0.55, -0.1, { rz: -0.35 }), mesh(new THREE.ConeGeometry(0.4, 1.0, 14), a, -0.64, 0.45, -0.1, { rz: 0.4 })); return { group: g }; },
  anvil() { const m = mat(0x454f57, 0.38, 0.8); return { group: group(mesh(bevel(1.5, 0.3, 1.0, 0.06), m, 0, 0.15, 0), mesh(bevel(0.7, 0.55, 0.6, 0.08), m, 0, 0.5, 0), mesh(bevel(1.7, 0.5, 0.85, 0.08), m, 0.05, 0.98, 0), mesh(new THREE.ConeGeometry(0.36, 0.95, 18), m, -1.2, 1.02, 0, { rz: Math.PI / 2, s: [1, 1, 1] }), mesh(bevel(0.3, 0.2, 0.3, 0.04), brass, 0.72, 1.28, 0)) }; },
  lightning() { const s = new THREE.Shape([[0.25, 1.5], [-0.75, -0.15], [-0.08, -0.15], [-0.4, -1.5], [0.8, 0.35], [0.12, 0.35], [0.7, 1.5]].map(q => new THREE.Vector2(...q))), w = mat(0xe9eef4, 0.8), g = group(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false }), mat(0xffd84a, 0.6, 0, 1.6), 0, -0.3, 0)); for (const [x, y, r] of [[-0.8, 1.15, 0.5], [0, 1.4, 0.62], [0.85, 1.2, 0.5], [0.35, 1.05, 0.45], [-0.35, 1.0, 0.45]]) g.add(mesh(ball(r), w, x, y, -0.25)); return { group: g }; },
  flood() { const m = mat(0x2f9fcf, 0.12), f = mat(0xf4fbff, 0.6), g = new THREE.Group(); for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.32, h = 1.0 + 0.25 * Math.sin(i * 1.3); g.add(mesh(new THREE.TorusGeometry(0.62 * h, 0.3, 12, 22, 3.7), m, x, 0.2, 0, { ry: Math.PI / 2, rz: 0 }), mesh(ball(0.2 + (i % 3) * 0.05), f, x, 0.62 * h + 0.42, 0.18 + (i % 2) * 0.15), mesh(ball(0.17), f, x, 0.35 * h + 0.3, 0.72)); } g.add(mesh(bevel(3.0, 0.6, 1.5, 0.15), m, 0, -0.55, 0)); return { group: g }; },
  meteor() { const r = build.boulder(1.05).group, g = group(mesh(new THREE.IcosahedronGeometry(1.0, 1), mat(0x4a2c22, 1))), a = mat(0xff6a1a, 1, 0, 2.2), b = mat(0xffc04a, 1, 0, 2.6); for (let i = 0; i < 9; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.26, 0), a, Math.sin(i * 2.4) * 0.84, Math.cos(i * 1.7) * 0.8, Math.sin(i * 1.1 + 1) * 0.84)); g.add(mesh(new THREE.ConeGeometry(0.95, 2.6, 18), a, 0.75, 1.55, -0.3, { rz: -0.45 }), mesh(new THREE.ConeGeometry(0.55, 1.8, 16), b, 0.55, 1.2, 0.35, { rz: -0.45 })); r.clear(); return { group: g }; },
  crank() { const g = group(mesh(cyl(0.62, 0.62, 0.5, 28), brass, 0, 0, 0, { rx: Math.PI / 2 }), mesh(cyl(0.3, 0.3, 0.6, 20), iron, 0, 0, 0, { rx: Math.PI / 2 }), mesh(bevel(0.26, 1.5, 0.16, 0.05), iron, 0.42, 0.5, 0.36, { rz: -0.75 }), mesh(cyl(0.13, 0.13, 0.75, 16), RED, 0.95, 1.0, 0.72, { rx: Math.PI / 2 })); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.add(mesh(bevel(0.24, 0.24, 0.46, 0.04), brass, Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0, { rz: a })); } return { group: g }; },
  prism() { const g = group(mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.7, 3), new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.05, metalness: 0.1, emissive: 0x4a8fb0, emissiveIntensity: 0.3 }), 0, 0, 0, { rx: Math.PI / 2 }), mesh(bevel(1.4, 0.1, 0.1, 0.03), mat(0xffffff, 1, 0, 1.6), -1.15, 0.05, 0, { rz: 0.25 })); [0xff5a4a, 0xffb02a, 0xffe85a, 0x6fd06a, 0x4fb0ff, 0x9a6aff].forEach((c, i) => g.add(mesh(bevel(1.5, 0.11, 0.1, 0.03), mat(c, 1, 0, 0.9), 1.15, 0.22 - i * 0.12, 0, { rz: 0.05 - i * 0.11 }))); return { group: g }; },
  banana() { const y = mat(0xffd21f, 0.5), g = new THREE.Group(); for (let i = 0; i < 4; i++) { const q = group(mesh(new THREE.CapsuleGeometry(0.13, 0.5, 4, 8), y, 0, 0.12, 0.36, { rx: 1.75, s: [1.3, 1, 0.5] })); q.rotation.y = i * Math.PI / 2 + 0.4; g.add(q); } g.add(mesh(cyl(0.07, 0.15, 0.4, 8), y, 0, 0.32, 0), mesh(cyl(0.07, 0.07, 0.08, 8), 0x5a3a18, 0, 0.54, 0)); return { group: g }; },
  mine() { const g = group(mesh(cyl(0.62, 0.75, 0.24, 24), mat(0x39424a, 0.4, 0.6), 0, 0.12, 0), mesh(cyl(0.3, 0.3, 0.14, 18), mat(0xe02b30, 0.4, 0, 0.7), 0, 0.29, 0)); for (let i = 0; i < 6; i++) g.add(mesh(ball(0.07, 8), brass, Math.cos(i * 1.047) * 0.5, 0.25, Math.sin(i * 1.047) * 0.5)); return { group: g }; },
  tar() { return { group: group(mesh(cyl(1.5, 1.55, 0.14, 26), mat(0x0c0b0e, 0.12, 0.2)), mesh(ball(0.32), mat(0x0c0b0e, 0.12, 0.2), 0.4, 0.05, 0.3, { s: [1, 0.7, 1] }), mesh(ball(0.2), mat(0x0c0b0e, 0.12, 0.2), -0.6, 0.08, -0.1), mesh(ball(0.14), mat(0x0c0b0e, 0.12, 0.2), 0, 0.08, 0.8)) }; },
  wall(w = 3.7) { const g = new THREE.Group(), n = 5; for (let i = 0; i < n; i++) g.add(mesh(bevel(w / n - 0.06, 1.5 + (i % 2) * 0.16, 0.2, 0.05), i % 2 ? WOOD : WOOD2, (i + 0.5) * w / n - w / 2, 0.76, 0)); for (const y of [0.45, 1.15]) g.add(mesh(bevel(w, 0.18, 0.16, 0.04), WOOD, 0, y, 0.17)); g.add(mesh(bevel(w * 0.6, 0.18, 0.14, 0.04), RED, 0, 0.8, 0.25, { rz: 0.3 })); return { group: g }; },
  door() { const g = group(mesh(bevel(1.75, 0.08, 1.75, 0.03), mat(0x060508, 1), 0, 0.02, 0)); for (const [x, z, a, b] of [[0, 0.92, 1.95, 0.14], [0, -0.92, 1.95, 0.14], [0.92, 0, 0.14, 1.95], [-0.92, 0, 0.14, 1.95]]) g.add(mesh(bevel(a, 0.14, b, 0.04), WOOD, x, 0.05, z)); const l = mesh(bevel(1.65, 0.09, 1.65, 0.03), WOOD2, 0, 0.75, -1.05, { rx: 1.25 }); g.add(l, mesh(ball(0.09), brass, 0, 1.3, -0.95)); return { group: g }; },
  poke() { const h = build.hand().group; const g = group(h); h.children.forEach((c, i) => { if (i > 0 && i < 5 && i !== 2) { c.scale.y = 0.45; c.position.y = 0.9; } }); return { group: g }; },
  cracker() { const g = new THREE.Group(); for (let i = 0; i < 3; i++) g.add(mesh(cyl(0.2, 0.2, 1.1, 14), RED, (i - 1) * 0.42, 0, i === 1 ? 0.12 : 0), mesh(cyl(0.21, 0.21, 0.16, 14), brass, (i - 1) * 0.42, 0.4, i === 1 ? 0.12 : 0), mesh(cyl(0.025, 0.025, 0.4, 6), CREAM, (i - 1) * 0.42, 0.72, i === 1 ? 0.12 : 0, { rz: 0.3 }), mesh(ball(0.07), mat(0xffb347, 1, 0, 5), (i - 1) * 0.42 - 0.06, 0.92, i === 1 ? 0.12 : 0)); g.rotation.z = -0.15; return { group: group(g) }; },
  gust() { const g = new THREE.Group(), m = mat(0xf2f7f7, 0.5); for (const [y, l] of [[0.6, 1.6], [0, 2.1], [-0.55, 1.4]]) g.add(mesh(new THREE.CapsuleGeometry(0.09, l, 4, 10), m, -0.2, y, 0, { rz: Math.PI / 2 }), mesh(new THREE.TorusGeometry(0.3, 0.09, 8, 24, 4.4), m, l / 2 - 0.2, y + 0.3, 0, { rz: -Math.PI / 2 })); return { group: g }; },
  dizzy() { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const h = group(mesh(new THREE.ConeGeometry(0.3, 0.95, 4), mat([0xffd04a, 0x1c7f86, 0xfff6e4][i % 3], 0.5), 0.12, 0.55, 0, { rz: -0.35, s: [1, 1, 0.35] })); h.rotation.z = i * Math.PI / 3; g.add(h); } g.add(mesh(ball(0.16), brass, 0, 0, 0.12), mesh(cyl(0.05, 0.05, 1.7, 8), WOOD2, 0, -0.95, -0.12)); return { group: g }; },
  feather() { const g = new THREE.Group(); g.add(mesh(new THREE.CapsuleGeometry(0.42, 1.2, 6, 18), 0xfdf6ea, 0, 0.3, 0, { s: [1, 1, 0.16] }), mesh(cyl(0.03, 0.05, 2.5, 8), 0xe0a63a, 0, -0.15, 0.04)); g.rotation.z = -0.6; return { group: group(g) }; },
  match() { const g = group(mesh(bevel(0.18, 1.9, 0.18, 0.04), 0xe6c48f, 0, -0.3, 0), mesh(ball(0.2), RED, 0, 0.72, 0, { s: [1, 1.3, 1] }), mesh(new THREE.ConeGeometry(0.34, 0.95, 14), mat(0xff8a2a, 1, 0, 2.5), 0, 1.25, -0.05), mesh(ball(0.33), mat(0xff8a2a, 1, 0, 2.5), 0, 0.88, -0.05)); g.rotation.z = -0.35; return { group: group(g) }; },
  blizzard() { const m = new THREE.MeshStandardMaterial({ color: 0xdff7ff, roughness: 0.15, emissive: 0x2aa7c8, emissiveIntensity: 0.25 }), g = new THREE.Group(); for (let i = 0; i < 6; i++) { const a = group(mesh(bevel(0.15, 1.15, 0.15, 0.04), m, 0, 0.58, 0), mesh(bevel(0.11, 0.45, 0.11, 0.03), m, 0.15, 0.75, 0, { rz: -0.8 }), mesh(bevel(0.11, 0.45, 0.11, 0.03), m, -0.15, 0.75, 0, { rz: 0.8 })); a.rotation.z = i * Math.PI / 3; g.add(a); } return { group: g }; },
  plan() { const p = mat(0x2f6fb0, 0.8), w = mat(0xffffff, 0.8, 0, 0.3), g = group(mesh(bevel(2, 1.4, 0.05, 0.02), p), mesh(cyl(0.14, 0.14, 1.45, 16), p, 1.02, 0, 0.08), mesh(cyl(0.14, 0.14, 1.45, 16), p, -1.02, 0, 0.08), mesh(bevel(1.1, 0.05, 0.02, 0.005), w, 0, 0.35, 0.05), mesh(bevel(0.05, 0.7, 0.02, 0.005), w, -0.5, 0, 0.05), mesh(bevel(1.1, 0.05, 0.02, 0.005), w, 0, -0.35, 0.05), mesh(new THREE.TorusGeometry(0.25, 0.025, 6, 24), w, 0.2, 0, 0.05)); return { group: g }; },
  swap() { const g = new THREE.Group(), m = [mat(0xffd04a, 0.5), mat(0xfff6e4, 0.5)]; for (const s of [0, 1]) { const h = group(mesh(new THREE.TorusGeometry(0.85, 0.13, 10, 30, 2.5), m[s]), mesh(new THREE.ConeGeometry(0.32, 0.5, 14), m[s], Math.cos(2.55) * 0.85, Math.sin(2.55) * 0.85, 0, { rz: 2.55 })); h.rotation.z = s * Math.PI; g.add(h); } return { group: g }; },
  over() { const g = group(mesh(cyl(0.95, 0.95, 0.25, 36), RED, 0, 0, 0, { rx: Math.PI / 2 }), mesh(cyl(0.8, 0.8, 0.04, 36), CREAM, 0, 0, 0.13, { rx: Math.PI / 2 }), mesh(bevel(0.08, 0.6, 0.04, 0.01), 0x1d2a30, 0, 0.26, 0.18), mesh(bevel(0.08, 0.45, 0.04, 0.01), 0x1d2a30, 0.17, -0.08, 0.18, { rz: -2 })); for (const s of [-1, 1]) g.add(mesh(ball(0.3), brass, s * 0.62, 0.9, 0, { s: [1, 0.75, 0.8], rz: -s * 0.6 }), mesh(cyl(0.06, 0.06, 0.4, 8), iron, s * 0.6, -0.95, 0, { rz: s * 0.5 })); return { group: g }; },
  drums() { const g = group(mesh(cyl(0.95, 0.85, 0.95, 28), RED), mesh(cyl(0.98, 0.98, 0.1, 28), brass, 0, 0.45, 0), mesh(cyl(0.88, 0.88, 0.1, 28), brass, 0, -0.45, 0), mesh(cyl(0.9, 0.9, 0.04, 28), CREAM, 0, 0.51, 0)); for (const s of [-1, 1]) g.add(mesh(cyl(0.05, 0.05, 1.3, 8), WOOD, s * 0.42, 0.95, 0.2, { rz: s * 0.9 }), mesh(ball(0.12), CREAM, s * -0.08, 0.6, 0.2)); return { group: g }; },
  permit() { const g = group(mesh(bevel(1.3, 1.75, 0.06, 0.02), CREAM)); for (let i = 0; i < 4; i++) g.add(mesh(bevel(0.9 - (i === 3 ? 0.4 : 0), 0.07, 0.02, 0.005), 0x5b6b70, i === 3 ? -0.2 : 0, 0.55 - i * 0.24, 0.05)); g.add(mesh(cyl(0.3, 0.3, 0.08, 20), RED, 0.3, -0.5, 0.07, { rx: Math.PI / 2 }), mesh(cyl(0.2, 0.2, 0.1, 20), mat(0x9d1a1e), 0.3, -0.5, 0.08, { rx: Math.PI / 2 })); return { group: g }; },
  twice() { const a = build.hand().group, b = build.hand().group; a.position.set(-0.5, 0.2, -0.5); b.position.set(0.7, -0.1, 0.4); return { group: group(a, b) }; },
  tools() { const g = group(mesh(bevel(2, 0.8, 0.95, 0.08), RED, 0, 0, 0), mesh(bevel(2.06, 0.12, 1.0, 0.04), iron, 0, 0.4, 0), mesh(new THREE.TorusGeometry(0.4, 0.07, 8, 20, Math.PI), iron, 0, 0.45, 0), mesh(bevel(0.3, 0.22, 0.06, 0.02), brass, 0, 0.28, 0.5), mesh(cyl(0.07, 0.07, 1.3, 8), WOOD, -0.55, 0.75, -0.1, { rz: 0.4 }), mesh(bevel(0.6, 0.24, 0.24, 0.05), iron, -0.8, 1.32, -0.1, { rz: 0.4 })); return { group: g }; },
  rust() { const m = mat(0x8a4a22, 1), g = group(mesh(cyl(0.7, 0.7, 0.3, 6), m, 0, 0, 0, { rx: 1.1 }), mesh(cyl(0.34, 0.34, 0.34, 18), mat(0x2a1a10, 1), 0, 0, 0, { rx: 1.1 }), mesh(cyl(0.2, 0.2, 1.4, 10), m, 0.9, -0.3, -0.3, { rz: 0.9 })); return { group: g }; },
  /* ---------- Spells ---------- */
  boulder(r = 1.25) {
    const geo = new THREE.IcosahedronGeometry(r, 3), p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(); v.multiplyScalar(1 + 0.07 * Math.sin(n.x * 7 + 1) * Math.sin(n.y * 6 + 2) * Math.sin(n.z * 8) + 0.03 * Math.sin(n.x * 19) * Math.sin(n.z * 17 + n.y * 13)); p.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals(); return { group: group(mesh(geo, build.stone || mat(0x9b9184, 0.95))) };
  },
  bomb() {
    return { group: group(mesh(ball(0.6, 26), mat(0x20242a, 0.28, 0.5)), mesh(cyl(0.18, 0.2, 0.2, 16), iron, 0, 0.62, 0), mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.7, 0], [0.06, 0.9, 0], [0.24, 1.0, 0]].map(q => new THREE.Vector3(...q))), 10, 0.035, 6), CREAM), mesh(ball(0.09), mat(0xffb347, 1, 0, 6), 0.25, 1.01, 0)) };
  },
  duck(r = 1.8) {
    const y = mat(0xffc814, 0.28), o = mat(0xf26a1b, 0.35), k = mat(0x111111, 0.15), g = new THREE.Group(), q = r / 1.8;
    g.add(mesh(ball(1.45, 32), y, 0, -0.35, -0.1, { s: [1, 0.82, 1.2] }), mesh(ball(0.92, 28), y, 0, 0.98, 0.62), mesh(new THREE.ConeGeometry(0.6, 1.1, 18), y, 0, 0.1, -1.72, { rx: -0.85 }), mesh(ball(0.42), o, 0, 0.84, 1.5, { s: [1.15, 0.42, 0.95] }), mesh(ball(0.36), o, 0, 0.7, 1.42, { s: [1, 0.35, 0.8] }));
    for (const s of [-1, 1]) g.add(mesh(ball(0.75), y, s * 1.28, -0.2, -0.3, { s: [0.32, 0.62, 1.15], rz: s * 0.2 }), mesh(ball(0.14), k, s * 0.42, 1.2, 1.36), mesh(ball(0.045), mat(0xffffff, 0.2, 0, 1), s * 0.4 + 0.03, 1.26, 1.48));
    g.scale.setScalar(q); return { group: group(g) };
  },
  domino(i = 0) {
    const g = group(mesh(bevel(1.7, 2.7, 0.42, 0.09), mat(0xfffaf0, 0.3))), n = [1 + (i * 5) % 6, 1 + (i * 3 + 2) % 6];
    g.add(mesh(bevel(1.4, 0.06, 0.45, 0.02), mat(0x1d2a30, 0.5)));
    const P = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]] };
    n.forEach((k, h) => P[k].forEach(([x, y]) => g.add(mesh(cyl(0.14, 0.14, 0.45, 14), mat(0x1d2a30, 0.5), x * 0.45, (h ? -0.68 : 0.68) + y * 0.4, 0, { rx: Math.PI / 2 }))));
    return { group: g };
  },
  spring() {
    const g = group(mesh(cyl(1.15, 1.25, 0.16, 32), iron, 0, 0.08, 0)), top = new THREE.Group();
    top.add(mesh(cyl(1.05, 1.05, 0.08, 32), mat(0x1c7f86, 0.4), 0, 0.42, 0), mesh(new THREE.TorusGeometry(1.08, 0.1, 10, 36), RED, 0, 0.42, 0, { rx: Math.PI / 2 }), mesh(cyl(0.42, 0.42, 0.1, 28), CREAM, 0, 0.42, 0));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.add(mesh(cyl(0.04, 0.04, 0.34, 6), brass, Math.cos(a) * 0.95, 0.27, Math.sin(a) * 0.95)); }
    g.add(top); return { group: g, top };
  },
  hand() {
    const m = new THREE.MeshStandardMaterial({ color: 0xffe9cf, roughness: 0.55, emissive: 0xffb070, emissiveIntensity: 0.12 }), g = new THREE.Group(), cuff = mat(RED, 0.6);
    g.add(mesh(bevel(1.9, 1.75, 0.6, 0.27), m, 0, 0, 0));
    for (let i = 0; i < 4; i++) { const h = [0.95, 1.2, 1.15, 0.85][i]; g.add(mesh(new THREE.CapsuleGeometry(0.235, h, 6, 14), m, -0.72 + i * 0.48, 0.95 + h * 0.4, 0, { rz: (1.5 - i) * 0.07 })); }
    g.add(mesh(new THREE.CapsuleGeometry(0.26, 0.75, 6, 14), m, 1.2, 0.05, 0.05, { rz: -0.85 }), mesh(cyl(0.72, 0.85, 0.75, 24), cuff, 0, -1.15, 0), mesh(new THREE.TorusGeometry(0.74, 0.14, 10, 28), mat(CREAM), 0, -0.82, 0, { rx: Math.PI / 2 }));
    return { group: g };
  },
  balloon() { return { group: group(mesh(ball(0.55, 24), mat(0xf0567a, 0.22), 0, 0, 0, { s: [1, 1.15, 1] }), mesh(new THREE.ConeGeometry(0.1, 0.14, 8), mat(0xf0567a, 0.3), 0, -0.68, 0)) }; },
  ice() { const m = new THREE.MeshStandardMaterial({ color: 0xa9ecfa, roughness: 0.05, emissive: 0x2aa7c8, emissiveIntensity: 0.25 }), g = group(mesh(cyl(1.5, 1.35, 0.25, 9), m)); for (let i = 0; i < 5; i++) { const a = i * 1.3; g.add(mesh(new THREE.OctahedronGeometry(0.3), m, Math.cos(a), 0.4, Math.sin(a), { s: [0.7, 2, 0.7], rz: -Math.cos(a) * 0.4 })); } return { group: g }; },
  tilt() { const g = group(mesh(bevel(3.2, 0.4, 1.7, 0.1), 0xcbb594), mesh(new THREE.ConeGeometry(0.34, 0.95, 16), 0xd8232a, -0.8, 0.66, 0.2, { rz: 0.35 }), mesh(new THREE.ConeGeometry(0.34, 0.95, 16), 0xf4b400, 0.35, 0.64, -0.3, { rz: 0.5 }), mesh(new THREE.ConeGeometry(0.34, 0.95, 16), 0xd8232a, 1.25, 0.55, 0.3, { rz: 0.9 })); g.rotation.z = -0.5; return { group: group(g) }; },
  twister() { const g = new THREE.Group(); for (let i = 0; i < 7; i++) g.add(mesh(new THREE.TorusGeometry(0.22 + i * 0.17, 0.13 + i * 0.012, 10, 32), 0xf0e2cc, Math.sin(i * 1.1) * 0.16, i * 0.36, Math.cos(i) * 0.1, { rx: Math.PI / 2 + Math.sin(i) * 0.12 })); return { group: g }; },
  hole() { const g = group(mesh(ball(0.85, 32), new THREE.MeshBasicMaterial({ color: 0x050308 })), mesh(new THREE.TorusGeometry(1.25, 0.1, 10, 60), mat(0xff9a4a, 1, 0, 3), 0, 0, 0, { rx: 1.25 }), mesh(new THREE.TorusGeometry(1.6, 0.05, 8, 60), mat(0xffcf8a, 1, 0, 2), 0, 0, 0, { rx: 1.25 })); return { group: g }; },
  battery() { return { group: group(mesh(cyl(0.6, 0.6, 1.5, 28), mat(0x1c7f86, 0.35, 0.3)), mesh(cyl(0.61, 0.61, 0.35, 28), brass, 0, 0.6, 0), mesh(cyl(0.22, 0.22, 0.2, 18), iron, 0, 0.86, 0), mesh(new THREE.ExtrudeGeometry(new THREE.Shape([[0.1, 0.45], [-0.28, -0.05], [-0.03, -0.05], [-0.1, -0.45], [0.28, 0.08], [0.03, 0.08]].map(q => new THREE.Vector2(...q))), { depth: 0.12, bevelEnabled: false }), mat(0xffe27a, 0.5, 0, 1.2), 0, -0.1, 0.55)) }; },
  moon() { const geo = new THREE.IcosahedronGeometry(1.2, 5), p = geo.attributes.position, v = new THREE.Vector3(), cr = Array.from({ length: 16 }, (_, i) => [new THREE.Vector3(Math.sin(i * 2.1) , Math.cos(i * 1.7), Math.sin(i * 3.3 + 1)).normalize(), 0.2 + (i % 4) * 0.09]); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1.2; for (const [c, s] of cr) { const d = v.distanceTo(c) / s; if (d < 1.25) r += d < 1 ? -0.06 * (1 - d * d) : 0.02 * (1.25 - d) * 4; } p.setXYZ(i, v.x * r, v.y * r, v.z * r); } geo.computeVertexNormals(); return { group: group(mesh(geo, mat(0xe9e4d4, 0.95))) }; },
};

/* ---------- Scenery ---------- */
export function tree(h = 2.4, tone = 0) {
  const g = group(mesh(cyl(0.1, 0.17, h * 0.5, 8), 0x6e4526, 0, h * 0.25, 0)), c = [0x5f9b3c, 0x7bb044, 0x4c8a48][tone % 3];
  for (let i = 0; i < 3; i++) { const e = mesh(new THREE.IcosahedronGeometry(0.62 - i * 0.12, 2), mat(c, 0.9), rand(-0.16, 0.16), h * 0.55 + i * 0.44, rand(-0.16, 0.16)); e.rotation.y = rand(TAU); g.add(e); }
  return g;
}
export function cottage() {
  const wall = mat(0xfaf0dc, 0.9), roof = mat(0xc8342c, 0.75), beam = mat(0x6b3f22, 0.85), glow = mat(0xffc766, 0.6, 0, 2.2), g = new THREE.Group();
  g.add(mesh(bevel(2.6, 1.7, 2.2, 0.08), wall, 0, 0.85, 0));
  for (const x of [-1.27, 1.27]) for (const z of [-1.07, 1.07]) g.add(mesh(bevel(0.17, 1.75, 0.17, 0.03), beam, x, 0.87, z));
  const sh = new THREE.Shape([[-1.32, 0], [1.32, 0], [0, 1.55]].map(p => new THREE.Vector2(...p)));
  g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 2.16, bevelEnabled: false }), wall, 0, 1.68, -1.08));
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.add(mesh(bevel(0.44, 0.13, 2.75, 0.04), roof, s * (0.17 + i * 0.27), 3.24 - i * 0.315, 0, { rz: -s * 0.8 }));
  g.add(mesh(bevel(0.42, 1.1, 0.42, 0.05), 0x9b5a45, 0.75, 3.1, -0.45), mesh(bevel(0.54, 0.14, 0.54, 0.04), 0x7a4334, 0.75, 3.65, -0.45));
  g.add(mesh(cyl(0.42, 0.42, 0.12, 24), 0x2b7d74, 0, 0.85, 1.12, { rx: Math.PI / 2 }), mesh(bevel(0.84, 0.86, 0.12, 0.03), 0x2b7d74, 0, 0.43, 1.12), mesh(ball(0.05), brass, 0.26, 0.6, 1.2));
  for (const [x, y, z, ry] of [[-0.86, 1.0, 1.12, 0], [0.86, 1.0, 1.12, 0], [0, 2.3, 1.1, 0], [1.31, 1, 0.2, Math.PI / 2], [-1.31, 1, 0.2, Math.PI / 2]]) { const w = group(mesh(bevel(0.5, 0.5, 0.06, 0.02), glow), mesh(bevel(0.06, 0.5, 0.1, 0.01), beam), mesh(bevel(0.5, 0.06, 0.1, 0.01), beam)); w.position.set(x, y, z); w.rotation.y = ry; g.add(w); }
  return g;
}
export function burrow(color = 0x6f9f3e) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(2.3, 28, 14, 0, TAU, 0, Math.PI / 2), mat(color, 0.95), 0, -0.1, -1.5, { s: [1.05, 1.15, 1] }));
  g.add(mesh(new THREE.TorusGeometry(1.32, 0.24, 10, 28), 0x7d4a26, 0, 0.95, 0.42), mesh(cyl(1.3, 1.3, 0.2, 28), mat(0x0a0706, 1), 0, 0.95, 0.38, { rx: Math.PI / 2 }));
  const door = mesh(cyl(1.18, 1.18, 0.16, 28), 0xc8342c, 1.95, 0.98, 0.98, { rx: Math.PI / 2, rz: -1.05 }); g.add(door);
  for (const [x, z, s] of [[-1.9, 0.5, 1], [-2.35, -0.3, 0.65], [2.5, -0.6, 0.8]]) g.add(mesh(cyl(0.13 * s, 0.18 * s, 0.8 * s, 12), CREAM, x, 0.4 * s, z), mesh(new THREE.SphereGeometry(0.5 * s, 18, 9, 0, TAU, 0, Math.PI / 2), 0xd8262c, x, 0.72 * s, z), ...[0, 1, 2, 3].map(i => mesh(ball(0.07 * s, 8), 0xffffff, x + Math.cos(i * 1.7) * 0.3 * s, 0.72 * s + 0.38 * s, z + Math.sin(i * 1.7) * 0.3 * s)));
  return g;
}
