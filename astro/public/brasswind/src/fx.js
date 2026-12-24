// Particles, tracers and trails. Particles move on the GPU: only their birth state is uploaded.
// Drawn after the clouds, so shaders test depth themselves.
import * as THREE from 'three';
import { shared } from './gfx.js';
import { TAU, clamp, rand } from './util.js';

const DEPTH = /* glsl */`uniform sampler2D tDepth; uniform vec2 res, nf; float sceneZ(){ float d=texture(tDepth,gl_FragCoord.xy/res).x; return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }`;
export const DU = { tDepth: shared.tDepth, res: shared.res, nf: shared.nf, time: shared.time };
export const premult = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export const DEPTH_GLSL = DEPTH;
const MAX = 9000, STR = 20;
export const SMOKE = 0, GLOW = 1, STREAK = 2, FIRE = 3;

export class Fx {
  constructor(gfx) {
    this.gfx = gfx; this.i = 0; this.lo = MAX; this.hi = 0; this.high = 0;
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const b = this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * STR).fill(-1e6), STR); b.setUsage(THREE.DynamicDrawUsage);
    [['a0', 4, 0], ['a1', 4, 4], ['a2', 4, 8], ['a3', 4, 12], ['a4', 4, 16]].forEach(([k, n, o]) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, n, o))); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ ...premult, uniforms: { ...DU, sun: shared.sun, sunC: shared.sunC, mid: shared.mid, wind: shared.wind },
      vertexShader: /* glsl */`attribute vec4 a0,a1,a2,a3,a4; uniform float time; uniform vec3 sun; uniform vec2 wind; varying vec4 vC; varying vec3 vL; varying vec2 vQ; varying float vZ,vT,vAdd,vK,vS;
        // a0 pos,birth  a1 vel,life  a2 color,alpha  a3 size,grow,drag,gravity  a4 type,additive,stretch,spin
        void main(){ float t=time-a0.w, k=t/a1.w; if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
          float D=max(a3.z,.001), e=(1.-exp(-D*t))/D; vec3 v=a1.xyz*exp(-D*t); v.y-=a3.w*e; vec3 p=a0.xyz+a1.xyz*e; p.y-=a3.w*(t-e)/D; if(a4.x<.5) p.xz+=wind*t*.8*(1.-exp(-t));
          vK=k; vT=a4.x; vAdd=a4.y; vQ=position.xy; vC=a2; vS=a4.w; float s=a3.x+a3.y*sqrt(k)*a1.w; vec4 mv=viewMatrix*vec4(p,1.); vec2 q=position.xy*s;
          float a=a4.w*6.28+a4.w*t*.7, c=cos(a), n=sin(a);
          if(vT>1.5&&vT<2.5){ vec2 d=(viewMatrix*vec4(v,0.)).xy; float l=length(d); d=l>1e-3?d/l:vec2(1.,0.); q=d*position.x*s*(1.+l*a4.z)+vec2(-d.y,d.x)*position.y*max(s*.35,-mv.z*.0009); }
          else q=mat2(c,n,-n,c)*q;
          mv.xy+=q; vZ=-mv.z; vec3 l=(viewMatrix*vec4(sun,0.)).xyz; vL=vec3(mat2(c,-n,n,c)*l.xy,l.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: /* glsl */`precision highp sampler3D; varying vec4 vC; varying vec3 vL; varying vec2 vQ; varying float vZ,vT,vAdd,vK,vS; uniform vec3 sunC,mid; ${DEPTH} uniform sampler3D tNoise;
        void main(){ float r=dot(vQ,vQ), a; vec3 c=vC.rgb; if(r>1.) discard; float n=texture(tNoise,vec3(vQ*.21+vS*7.,vK*.3+vS)).r;
          if(vT<.5){ a=smoothstep(1.,.15,r+(.60-n)*2.7)*(1.-vK)*smoothstep(0.,.06,vK); vec3 N=normalize(vec3(vQ+(n-.5)*.8,sqrt(max(1.-r,0.))*.9)); c*=sunC*(.18+.85*clamp(dot(N,vL)*.6+.4,0.,1.))+mid*.42; }
          else if(vT<1.5) a=exp(-r*4.5)*smoothstep(1.,.6,r)*(1.-vK);
          else if(vT<2.5) a=exp(-r*3.)*smoothstep(1.,.6,r)*(1.-vK*vK);
          else { a=smoothstep(.95,.15,r+(.60-n)*2.+vK*.5)*smoothstep(1.,.4,vK); c=mix(c,vec3(.55,.08,.02)*c.r*.5,clamp(vK*1.2+r*.4,0.,1.)); }
          a*=vC.a*clamp((sceneZ()-vZ)*(vT<.5?.5:2.)+.02,0.,1.)*clamp(vZ*.25-.2,0.,1.); if(a<.003) discard; gl_FragColor=vec4(c*a,a*(1.-vAdd)); }` });
    m.uniforms.tNoise = shared.tNoise;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; gfx.fx.add(this.mesh);
  }
  emit(o) {
    const n = this.i, a = this.buf.array, j = n * STR, c = o.color; a[j] = o.x; a[j + 1] = o.y; a[j + 2] = o.z; a[j + 3] = shared.time.value + (o.delay || 0); a[j + 4] = o.vx || 0; a[j + 5] = o.vy || 0; a[j + 6] = o.vz || 0; a[j + 7] = o.life || 1;
    a[j + 8] = c[0]; a[j + 9] = c[1]; a[j + 10] = c[2]; a[j + 11] = o.a ?? 1; a[j + 12] = o.size; a[j + 13] = o.grow || 0; a[j + 14] = o.drag ?? 1.5; a[j + 15] = o.g || 0; a[j + 16] = o.type || 0; a[j + 17] = o.add || 0; a[j + 18] = o.stretch ?? 0.05; a[j + 19] = Math.random();
    this.lo = Math.min(this.lo, n); this.hi = Math.max(this.hi, n + 1); this.high = Math.max(this.high, n + 1); this.i = (n + 1) % MAX;
  }
  flush() { if (this.hi > this.lo) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(this.lo * STR, (this.hi - this.lo) * STR); this.buf.needsUpdate = true; this.lo = MAX; this.hi = 0; } this.geo.instanceCount = this.high; }
  burst(n, p, f) { for (let i = 0; i < n; i++) { const a = rand(TAU), u = rand(-1, 1), s = Math.sqrt(1 - u * u); this.emit({ x: p.x, y: p.y, z: p.z, ...f(Math.cos(a) * s, u, Math.sin(a) * s, i) }); } }
  sparks(p, n = 10, s = 1, color = [7, 3.6, 1.1]) { this.burst(n, p, (x, y, z) => ({ vx: x * 22 * s, vy: y * 18 * s + 4, vz: z * 22 * s, size: rand(0.1, 0.22), life: rand(0.25, 0.8), color, type: STREAK, add: 1, g: 14, stretch: 0.12, drag: 1.4 })); }
  smoke(p, n = 6, s = 1, shade = 0.4, v = { x: 0, y: 0, z: 0 }) { this.burst(n, p, (x, y, z) => ({ vx: v.x + x * 4 * s, vy: v.y + y * 3 * s + 1, vz: v.z + z * 4 * s, size: rand(0.8, 1.6) * s, grow: 2.2 * s, life: rand(1, 2.4), color: [shade, shade * 0.97, shade * 0.95], a: 0.6, drag: 1.6, g: -0.8 })); }
  splinters(p, n = 8, s = 1) { this.burst(n, p, (x, y, z) => ({ vx: x * 15 * s, vy: y * 12 * s + 5, vz: z * 15 * s, size: rand(0.12, 0.3), life: rand(0.8, 1.7), color: [0.2, 0.12, 0.07], type: STREAK, g: 13, stretch: 0.05, drag: 0.6 })); }
  muzzle(p, d, s = 1, v = { x: 0, y: 0, z: 0 }) {
    this.emit({ ...p, vx: v.x, vy: v.y, vz: v.z, size: 1.5 * s, life: 0.07, color: [9, 4.6, 1.4], type: GLOW, add: 1 });
    for (let i = 0; i < 3 + 3 * s; i++) { const k = rand(6, 26) * s; this.emit({ ...p, vx: v.x + d.x * k + rand(-2, 2), vy: v.y + d.y * k + rand(-2, 2), vz: v.z + d.z * k + rand(-2, 2), size: rand(0.35, 0.7) * s, grow: 2 * s, life: rand(0.09, 0.2), color: [6, 2.6, 0.7], type: FIRE, add: 0.8, drag: 4 }); }
    if (s > 0.6) for (let i = 0; i < 4 * s; i++) { const k = rand(4, 15) * s; this.emit({ ...p, vx: v.x + d.x * k + rand(-2, 2), vy: v.y + d.y * k + rand(-2, 2), vz: v.z + d.z * k + rand(-2, 2), size: rand(0.5, 1) * s, grow: 1.6 * s, life: rand(0.8, 1.9), color: [0.62, 0.6, 0.57], a: 0.4, drag: 2.2, g: -0.4 }); }
  }
  explode(p, s = 1, big = false) {
    this.emit({ ...p, size: 4.5 * s, life: 0.1, color: [12, 7, 3], type: GLOW, add: 1 });
    this.burst(Math.round(16 * Math.min(s, 2.5)), p, (x, y, z) => ({ vx: x * 11 * s, vy: y * 11 * s, vz: z * 11 * s, size: rand(0.9, 1.7) * s, grow: 3 * s, life: rand(0.25, 0.6) * (big ? 1.7 : 1), color: [6.5, 2.7, 0.7], type: FIRE, add: 0.55, drag: 4.5 }));
    this.burst(Math.round(12 * Math.min(s, 2.5)), p, (x, y, z) => ({ vx: x * 7 * s, vy: y * 7 * s + 1, vz: z * 7 * s, size: rand(1, 1.9) * s, grow: 2.2 * s, life: rand(1.2, 2.8) * (big ? 1.6 : 1), color: [0.2, 0.18, 0.17], a: 0.75, drag: 2.6, g: -0.7, delay: 0.05 }));
    this.sparks(p, Math.round(14 * s), 0.9 * Math.sqrt(s)); this.gfx.light(p, s); if (s > 1.2) this.gfx.wave(p, clamp(60 / this.gfx.cam.position.distanceTo(p), 0, 1) * Math.min(s, 2), 0.5);
  }
}

// Shells in flight: stretched quads that follow the simulation's shot list.
const TMAX = 700;
export class Tracers {
  constructor(gfx) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(TMAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(TMAX * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(TMAX * 4), 4);
    for (const [k, v] of [['iA', this.a], ['iB', this.b], ['iC', this.c]]) { v.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, v); } g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ ...premult, side: THREE.DoubleSide, uniforms: DU,
      vertexShader: `attribute vec4 iA,iB,iC; varying vec2 q; varying vec3 c; varying float vZ; void main(){ vec4 a=viewMatrix*vec4(iA.xyz,1.), b=viewMatrix*vec4(iB.xyz,1.); vec4 m=mix(b,a,position.y); vec2 d=a.xy/max(-a.z,.1)-b.xy/max(-b.z,.1); d=length(d)>1e-6?normalize(d):vec2(0.,1.); float w=max(iA.w,-m.z*.0011); m.xy+=vec2(-d.y,d.x)*position.x*w; if(position.y>.5) m.xy+=d*w; else m.xy-=d*w*.3; q=vec2(position.x,position.y); c=iC.rgb*min(1.,iA.w/max(w,1e-4)+.35); vZ=-m.z; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 q; varying vec3 c; varying float vZ; ${DEPTH} void main(){ float a=exp(-q.x*q.x*4.)*q.y*q.y*smoothstep(1.02,.9,q.y)*clamp((sceneZ()-vZ)*2.+.5,0.,1.); gl_FragColor=vec4(c*a,a*.2); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; gfx.fx.add(this.mesh);
  }
  begin() { this.n = 0; }
  add(h, t, w, c) { if (this.n >= TMAX) return; const i = this.n++; this.a.setXYZW(i, h.x, h.y, h.z, w); this.b.setXYZW(i, t.x, t.y, t.z, 0); this.c.setXYZW(i, c[0], c[1], c[2], 1); }
  end() { this.geo.instanceCount = this.n; for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
}
