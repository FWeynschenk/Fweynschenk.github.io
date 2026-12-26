// Draws every soldier and horse: instanced kit parts, skinned on the GPU from a bone texture, four levels of detail.
import * as THREE from 'three'
import { NB, ROW } from './pose.js'
import { CLOUD, shared } from './shade.js'
export async function loadImage(u) { const b = await (await fetch(u)).blob(); return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) }
/** Geometry and motion are gzipped binaries carried as base64 in a JSON file. */
export async function gunzip(u) { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); const t = atob((await r.json()).gz), b = new Uint8Array(t.length); for (let i = 0; i < b.length; i++) b[i] = t.charCodeAt(i); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() }
/** Combine colour and mask images into RGBA layers of a texture array. */
export function textureArray(n, size, aniso, srgb) { const t = new THREE.DataArrayTexture(new Uint8Array(size * size * 4 * n), size, size, n); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; return t }
let cv, cx
export function pixels(img, size) { cv ||= document.createElement('canvas'); if (cv.width !== size) { cv.width = cv.height = size; cx = cv.getContext('2d', { willReadFrequently: true }) } cx.globalCompositeOperation = 'copy'; cx.drawImage(img, 0, 0, size, size); return cx.getImageData(0, 0, size, size).data }
const VDEF = `attribute vec4 aB, aW, iPos, iA; attribute vec3 iT; uniform highp sampler2D uBones; varying vec2 vU; varying vec4 vI; varying vec3 vT, vR;
mat4 bone(float b){ int r = int(iA.x+.5), c = int(b+.5)*3; vec4 x = texelFetch(uBones, ivec2(c,r),0), y = texelFetch(uBones, ivec2(c+1,r),0), z = texelFetch(uBones, ivec2(c+2,r),0); return mat4(x.x,y.x,z.x,0., x.y,y.y,z.y,0., x.z,y.z,z.z,0., x.w,y.w,z.w,1.); }
mat4 skin(){ return bone(aB.x)*aW.x + bone(aB.y)*aW.y + bone(aB.z)*aW.z + bone(aB.w)*aW.w; }
vec3 root(vec3 p){ float c = cos(iPos.w), s = sin(iPos.w); return vec3(p.x*c+p.z*s, p.y, -p.x*s+p.z*c); }\n`
export function createArmy(gfx, kit, bin, imgs, max) {
  const aniso = Math.min(8, gfx.r.capabilities.getMaxAnisotropy()), n = kit.layers.length, S = 1024, tc = textureArray(n, S, aniso, true), tn = textureArray(n, S, aniso, false)
  imgs.forEach(([c, nn, m], i) => { const o = i * S * S * 4, C = pixels(c, S), D = tc.image.data; for (let k = 0; k < C.length; k += 4) { D[o + k] = C[k]; D[o + k + 1] = C[k + 1]; D[o + k + 2] = C[k + 2] } const Nn = pixels(nn, S), E = tn.image.data; for (let k = 0; k < Nn.length; k += 4) { E[o + k] = Nn[k]; E[o + k + 1] = Nn[k + 1]; E[o + k + 2] = Nn[k + 2] } const M = pixels(m, S); for (let k = 0; k < M.length; k += 4) { D[o + k + 3] = M[k]; E[o + k + 3] = M[k + 1] } }); tc.needsUpdate = tn.needsUpdate = true
  const bones = new Float32Array(max * NB * 3 * 4), bt = new THREE.DataTexture(bones, NB * 3, max, THREE.RGBAFormat, THREE.FloatType); bt.minFilter = bt.magFilter = THREE.NearestFilter; bt.needsUpdate = true
  const uni = { uBones: { value: bt }, uC: { value: tc }, uN: { value: tn }, uWet: { value: 0 } }, parts = {}
  const patchV = s => { Object.assign(s.uniforms, uni, shared); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 bbWorld;\n' + VDEF).replace('#include <begin_vertex>', 'vec3 transformed = root((bbM*vec4(position*4.,1.)).xyz)+iPos.xyz; bbWorld = transformed; vU = uv; vI = iA; vT = iT; vR = position*4.;').replace('#include <beginnormal_vertex>', 'mat4 bbM = skin(); vec3 objectNormal = root(mat3(bbM)*normal);\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(1.,0.,0.);\n#endif') }
  const material = layer => { const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 1 }); m.defines = { ...m.defines, BB_CLOUD: '' }; m.customProgramCacheKey = () => 'army'; m.onBeforeCompile = s => { patchV(s); s.uniforms.uL = { value: layer }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    ${CLOUD}
    uniform highp sampler2DArray uC, uN; uniform float uL, uWet; varying vec2 vU; varying vec4 vI; varying vec3 vT, vR; vec4 bbN; float bbBlood;
    float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); } float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
    .replace('#include <map_fragment>', `vec4 bc = texture(uC, vec3(vU,uL)); bbN = texture(uN, vec3(vU,uL)); vec3 tinted = bc.rgb*vT*2.6; diffuseColor.rgb = mix(bc.rgb, tinted, bc.a); float bn = n3(vR*9.+vI.y*31.), b2 = n3(vR*34.+vI.y*17.);
      float dirt = smoothstep(.75-.6*vI.z, 1.15-.6*vI.z, bn*.7+b2*.3+.35*smoothstep(.9,.0,vR.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105,.078,.050)*(.6+.8*b2), dirt*.75); bbBlood = vI.w > .02 ? smoothstep(1.02-.62*vI.w, 1.10-.62*vI.w, bn*.62+b2*.38+.12) : 0.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085,.004,.003)*(.6+.8*b2), bbBlood*.92);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(mix(bbN.b, .92, dirt*.6), .30, bbBlood*.8)-uWet*.25, .08, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bbN.a*(1.-bbBlood*.8)*(1.-dirt*.5);')
    .replace('#include <normal_fragment_maps>', `{ vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition); vec2 du1 = dFdx(vU), du2 = dFdy(vU); vec3 p2 = cross(dp2,normal), p1 = cross(normal,dp1); vec3 T = p2*du1.x+p1*du2.x, B = p2*du1.y+p1*du2.y; float iv = max(dot(T,T),dot(B,B)); if(iv > 0.){ iv = inversesqrt(iv); vec2 nx = bbN.xy*2.-1.; vec3 t = vec3(nx.x, -nx.y, sqrt(max(0.,1.-dot(nx,nx)))); normal = normalize(T*iv*t.x + B*iv*t.y + normal*t.z); } }`) }
    return m }
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); depthMat.onBeforeCompile = s => { patchV(s); s.vertexShader = s.vertexShader.replace('vec3 transformed = root(', 'mat4 bbD = skin(); vec3 transformed = root(').replace('(bbM*vec4(position', '(bbD*vec4(position') }; depthMat.customProgramCacheKey = () => 'armyDepth'
  const mats = kit.layers.map((_, i) => material(i)), all = []
  for (const k in kit.parts) { const p = kit.parts[k]; parts[k] = p.lods.map((l, li) => {
    const [vo, vc, io, ic] = l, g = new THREE.InstancedBufferGeometry(), ib = new THREE.InterleavedBuffer(new Int16Array(bin, vo, vc * 12), 12), u8 = new THREE.InterleavedBuffer(new Uint8Array(bin, vo, vc * 24), 24), i8 = new THREE.InterleavedBuffer(new Int8Array(bin, vo, vc * 24), 24), u16 = new THREE.InterleavedBuffer(new Uint16Array(bin, vo, vc * 12), 12)
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(i8, 3, 8, true)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(u16, 2, 6, true)); g.setAttribute('aB', new THREE.InterleavedBufferAttribute(u8, 4, 16, false)); g.setAttribute('aW', new THREE.InterleavedBufferAttribute(u8, 4, 20, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, io, ic), 1))
    const cap = li === 0 ? 72 : max, d = { a: new Float32Array(cap * 4), b: new Float32Array(cap * 4), c: new Float32Array(cap * 3), n: 0, cap, ic }, at = [['iPos', d.a, 4], ['iA', d.b, 4], ['iT', d.c, 3]].map(([nm, arr, s]) => { const q = new THREE.InstancedBufferAttribute(arr, s); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(nm, q); return q })
    const m = new THREE.Mesh(g, mats[p.layer]); m.customDepthMaterial = depthMat; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; d.mesh = m; d.at = at; d.g = g; gfx.scene.add(m); all.push(d); return d }) }
  const A = { bones, parts, max, uni, tris: 0,
    begin() { for (const d of all) d.n = 0 },
    /** Add one instance of a part at a level of detail. */
    add(k, lod, x, y, z, yaw, row, seed, dirt, blood, t) { const p = parts[k]; let d = p[lod < p.length ? lod : p.length - 1]; if (d.n >= d.cap) { d = p[Math.min(1, p.length - 1)]; if (d.n >= d.cap) return } const i = d.n++, a = i * 4, c = i * 3; d.a[a] = x; d.a[a + 1] = y; d.a[a + 2] = z; d.a[a + 3] = yaw; d.b[a] = row; d.b[a + 1] = seed; d.b[a + 2] = dirt; d.b[a + 3] = blood; d.c[c] = t[0]; d.c[c + 1] = t[1]; d.c[c + 2] = t[2] },
    end() { A.tris = 0; for (const d of all) { d.mesh.visible = d.n > 0; if (!d.n) continue; d.g.instanceCount = d.n; A.tris += d.n * d.ic / 3; d.at.forEach((q, i) => { q.clearUpdateRanges(); q.addUpdateRange(0, d.n * (i === 2 ? 3 : 4)); q.needsUpdate = true }) } bt.needsUpdate = true },
    ROW }
  return A
}
