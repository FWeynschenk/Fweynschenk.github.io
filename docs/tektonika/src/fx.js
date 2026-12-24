// Effects: flat printed shapes, drawn as instanced quads, and tumbling solid pieces.
import * as THREE from 'three';
import { S, inkMat } from './gfx.js';
import { make, rgb } from './build.js';
import { groundBelow } from './maps.js';
import { clamp } from './util.js';
export const SH = { disc: 0, ring: 1, tri: 2, bar: 3, burst: 4, cone: 5, half: 6, plus: 7, slash: 8, puff: 9, zig: 10, box: 11, spiral: 12 };
const N = 3000, R = Math.random;

export class Fx {
  constructor() {
    this.scene = new THREE.Scene(); this.list = []; this.now = []; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = {}; for (const k of ['iP', 'iS', 'iC', 'iQ']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.a[k] = a; } this.g = g;
    this.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, uniforms: { ...S, gm: { value: 0 } },
      vertexShader: /* glsl */`in vec4 iP,iS,iC,iQ; out vec2 u; out vec4 c,q,s; out float d; void main(){ u=position.xy; c=iC; q=iQ; s=iS; float a=iP.w; vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*iS.xy*1.06); vec4 e=viewMatrix*vec4(iP.xy+p,iP.z,1.); d=-e.z; gl_Position=projectionMatrix*e; }`,
      fragmentShader: /* glsl */`precision highp float; in vec2 u; in vec4 c,q,s; in float d; out vec4 o; uniform sampler2D tN; uniform vec2 res,off; uniform float gm,dotPx,time;
float dots(vec2 p,float cell){ vec2 k=mat2(.7071,-.7071,.7071,.7071)*p/cell; return length(fract(k)-.5)*1.4142; }
void main(){ vec2 p=u*1.06; int k=int(s.z+.5); float f; vec2 z=s.xy; float m=min(z.x,z.y);
  if(k==0) f=(length(p)-1.)*m; else if(k==1) f=(abs(length(p)-1.+q.x*.5)-q.x*.5)*m; else if(k==2) f=max(-p.x-1.,abs(p.y)+(p.x-1.)*.5)*m; else if(k==3) f=max((abs(p.x)-1.)*z.x,(abs(p.y)-1.)*z.y);
  else if(k==4){ float n=max(3.,q.x), a=atan(p.y,p.x)*n/6.2832, w=abs(fract(a)-.5)*2.; f=(length(p)-mix(q.y,1.,w*w))*m*.7; } else if(k==5) f=max(abs(p.y)-(p.x+1.)*.5,length(vec2(p.x+1.,p.y))-1.98)*m;
  else if(k==6) f=max(length(p)-1.,-p.x)*m; else if(k==7) f=min(max(abs(p.x)-1.,abs(p.y)-.3),max(abs(p.y)-1.,abs(p.x)-.3))*m; else if(k==8){ float l=length(p), a=abs(atan(p.y,p.x)); f=max(abs(l-.8)-.2*max(0.,1.-a/max(q.x,.01)),a-q.x)*m; } else if(k==9) f=(length(p)-1.)*m; else if(k==10){ float y=(abs(fract(p.x*q.x+.25)-.5)*4.-1.)*.6; f=max(abs(p.y-y)-.22,abs(p.x)-1.)*m; } else if(k==11) f=max(abs(p.x)-1.,abs(p.y)-1.)*m, f=max(f,-(f+q.x)); else { float l=length(p), a=atan(p.y,p.x)/6.2832; f=max(abs(fract(l*q.x-a+q.y)-.5)-.22,l-1.)*m/q.x*.6; }
  float w=fwidth(f)+1e-5, v=clamp(.5-f/w,0.,1.); if(k==9){ float r=length(p); v*=step(dots(gl_FragCoord.xy+off,dotPx*1.25),clamp((1.-r)*1.9,0.,1.)*c.a*1.25); } else if(k==5) v*=step(dots(gl_FragCoord.xy+off,dotPx*1.1),clamp(1.15-(p.x+1.)*.5,0.,1.)*c.a*1.3); else if(c.a<.999) v*=step(dots(gl_FragCoord.xy+off,dotPx),c.a*1.15);
  float g=texture(tN,gl_FragCoord.xy/res).z; if(gm>.5) g=texture(tN,gl_FragCoord.xy*4./res).z; if(g>0.&&g<d-.25-q.w) v=0.; if(v<=0.) discard;
  if(gm>.5) o=vec4(c.rgb*s.w*v,0.); else o=vec4(c.rgb,1.)*v; }` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.solid = null;
  }
  glow(on) { this.m.uniforms.gm.value = on ? 1 : 0; }
  // One shape for this frame only. o: { rot, z, a, glow, p, p2, front }
  put(k, x, y, sx, sy, c, o = {}) { this.now.push([x, y, o.z ?? 1.2, o.rot || 0, sx, sy, SH[k], o.glow || 0, ...(typeof c === 'string' ? rgb(c) : c), o.a ?? 1, o.p ?? 0.3, o.p2 ?? 0.4, 0, o.front || 0]); }
  // A particle. o: { vx, vy, g, drag, life, s: [from, to], sy, rot, spin, a: [from, to], glow, z, p, p2, along: stretch along speed, delay, front }
  add(k, x, y, c, o = {}) { if (this.list.length > 2300) return; this.list.push({ k: SH[k], x, y, z: o.z ?? 0.9 + R() * 0.8, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, drag: o.drag || 0, t: -(o.delay || 0), life: o.life || 0.4, s0: o.s?.[0] ?? 0.2, s1: o.s?.[1] ?? 0, sy: o.sy ?? 1, rot: o.rot ?? 0, spin: o.spin || 0, a0: o.a?.[0] ?? 1, a1: o.a?.[1] ?? 1, glow: o.glow || 0, p: o.p ?? 0.3, p2: o.p2 ?? 0.4, along: o.along || 0, c: typeof c === 'string' ? rgb(c) : c, f: o.front || 0, grow: o.p1 }); }
  update(dt) {
    const L = this.list; let j = 0; for (let i = 0; i < L.length; i++) { const p = L[i]; p.t += dt; if (p.t >= p.life) continue; if (p.t > 0) { p.vy -= p.g * dt; if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; } p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; } L[j++] = p; } L.length = j; this.debris?.update(dt);
  }
  flush() {
    const { iP, iS, iC, iQ } = this.a; let n = 0; const w = (a, i, x, y, z, v) => { const d = a.array; i *= 4; d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = v; };
    for (const p of this.list) { if (n >= N || p.t < 0) continue; const k = p.t / p.life, e = 1 - (1 - k) * (1 - k), s = p.s0 + (p.s1 - p.s0) * e; if (s <= 0.002) continue; let r = p.rot, sx = s, sy = s * p.sy; if (p.along) { const v = Math.hypot(p.vx, p.vy); r = Math.atan2(p.vy, p.vx); sx = Math.max(s * 0.6, v * p.along) * (1 - k * 0.6); } w(iP, n, p.x, p.y, p.z, r); w(iS, n, sx, sy, p.k, p.glow * (1 - k)); w(iC, n, p.c[0], p.c[1], p.c[2], p.a0 + (p.a1 - p.a0) * k); w(iQ, n, p.grow ? p.p + (p.grow - p.p) * e : p.p, p.p2, 0, p.f); n++; }
    for (const q of this.now) { if (n >= N) break; w(iP, n, q[0], q[1], q[2], q[3]); w(iS, n, q[4], q[5], q[6], q[7]); w(iC, n, q[8], q[9], q[10], q[11]); w(iQ, n, q[12], q[13], q[14], q[15]); n++; } this.now.length = 0; this.g.instanceCount = n; for (const a of [iP, iS, iC, iQ]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.debris?.flush();
  }
  clear() { this.list.length = 0; this.debris?.clear(); }
}

// Solid pieces that bounce on the map. When a hero falls, the figure comes apart into these.
export class Debris {
  constructor(scene, map) {
    this.map = map; this.list = []; const kinds = [make(b => b.cube(0, 0, 0, 1, 1, 1, '#ffffff')), make(b => b.prism([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5]], -0.3, 0.3, '#ffffff')), make(b => b.cylZ(0, 0, 0, 0.5, 0.5, 0.5, 12, '#ffffff')), make(b => b.cube(0, 0, 0, 1.8, 0.22, 0.22, '#ffffff'))]; this.M = 160;
    this.im = kinds.map(g => { const c = new THREE.InstancedBufferAttribute(new Float32Array(this.M * 4), 4); g.setAttribute('iCol', c); const m = new THREE.InstancedMesh(g, (this.mat ??= inkMat({ inst: true })), this.M); m.frustumCulled = false; m.count = 0; m.c = c; scene.add(m); return m; }); this.o = new THREE.Object3D();
  }
  add(k, x, y, z, s, c, vx, vy, vz = 0, life = 3) { if (this.list.length > 400) this.list.shift(); this.list.push({ k, x, y, z, s, c: typeof c === 'string' ? rgb(c) : c, vx, vy, vz, rx: R() * 6, ry: R() * 6, rz: R() * 6, wx: (R() - 0.5) * 14, wy: (R() - 0.5) * 10, wz: (R() - 0.5) * 18, t: life * (0.7 + R() * 0.6) }); }
  burst(x, y, n, cols, v = 8, s = 0.3, life = 2.6) { for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, q = v * (0.4 + R()); this.add((R() * 4) | 0, x + (R() - 0.5) * 0.6, y + (R() - 0.5) * 0.8, (R() - 0.5) * 1.2, s * (0.5 + R()), cols[(R() * cols.length) | 0], Math.cos(a) * q, Math.abs(Math.sin(a)) * q + v * 0.3, (R() - 0.3) * 4, life); } }
  update(dt) { for (const p of this.list) { p.t -= dt; p.vy -= 32 * dt; const ny = p.y + p.vy * dt; p.x += p.vx * dt; p.z = clamp(p.z + p.vz * dt, -2.2, 2.2); if (p.vy < 0) { const g = groundBelow(this.map, p.x, p.y + 0.3).y + p.s * 0.3; if (ny < g && p.y > g - 0.6) { p.y = g; p.vy *= -0.38; p.vx *= 0.62; p.vz *= 0.6; p.wx *= 0.5; p.wy *= 0.5; p.wz *= 0.5; if (Math.abs(p.vy) < 1) { p.vy = 0; p.wx = p.wy = p.wz = 0; } } else p.y = ny; } else p.y = ny; p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt; } this.list = this.list.filter(p => p.t > 0 && p.y > -30); }
  flush() { for (const m of this.im) m.count = 0; const o = this.o; for (const p of this.list) { const m = this.im[p.k]; if (m.count >= this.M) continue; const s = p.s * Math.min(1, p.t * 3); o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx, p.ry, p.rz); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); m.c.array.set([...p.c, 0], m.count * 4); m.count++; } for (const m of this.im) { m.instanceMatrix.needsUpdate = true; m.c.needsUpdate = true; } }
  clear() { this.list.length = 0; }
}
