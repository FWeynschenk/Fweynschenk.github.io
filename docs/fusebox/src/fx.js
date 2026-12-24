// Particles, holographic markers, rain and traffic. All drawn after the scene with soft depth fades.
import * as THREE from 'three';
import { fxMat } from './gfx.js';

const MAXP = 3600, MAXH = 700, rnd = (a = 1, b) => (b == null ? (Math.random() * 2 - 1) * a : a + Math.random() * (b - a));
export const K = { FIRE: 0, SMOKE: 1, SPARK: 2, GLOW: 3, FROST: 4, RING: 5, BIT: 6 };
export const HO = { WARN: 0, GATE: 1, ZONE: 2, BEAM: 3, SHADOW: 4, FOOT: 5, LASER: 6, AIM: 7 };
export const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

function quads(max, attrs) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = {}; for (const [k, n] of Object.entries(attrs)) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); o[k] = a; } g.instanceCount = 0; return [g, o]; }
const flush = (g, a, n) => { g.instanceCount = n; for (const k in a) { a[k].clearUpdateRanges(); a[k].addUpdateRange(0, n * a[k].itemSize); a[k].needsUpdate = true; } };

export class Fx {
  constructor(gfx) {
    this.g = gfx; this.p = []; this.free = []; this.h = 0; const [g, a] = quads(MAXP, { iP: 4, iC: 4, iM: 4, iV: 3 }); this.pg = g; this.pa = a;
    const m = fxMat({ vertexShader: /* glsl */`attribute vec4 iP,iC,iM; attribute vec3 iV; varying vec4 vM; varying vec2 vQ; varying vec3 vW; void main(){ vM=iM; vC=iC; vQ=position.xy; vec4 mv; vW=iP.xyz; if(iM.x>4.5&&iM.x<5.5){ vec3 w=iP.xyz+vec3(position.x,0.,position.y)*iP.w; mv=viewMatrix*vec4(w,1.); } else if(iM.x>1.5&&iM.x<2.5){ mv=viewMatrix*vec4(iP.xyz,1.); vec3 v=(viewMatrix*vec4(iV,0.)).xyz; float l=length(v.xy); vec2 d=l>1e-3?v.xy/l:vec2(0.,1.); float s=iP.w*(1.+min(l*.9,16.)); mv.xy+=d*position.y*s+vec2(-d.y,d.x)*position.x*iP.w; } else { mv=viewMatrix*vec4(iP.xyz,1.); float c=cos(iM.z),s=sin(iM.z); mv.xy+=mat2(c,s,-s,c)*position.xy*iP.w; } vZ=-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: /* glsl */`varying vec4 vM; varying vec2 vQ; varying vec3 vW; void main(){ float r=length(vQ), a=vM.y; int k=int(vM.x+.5); vec3 c=vC.rgb; float al=0.; vec3 o=vec3(0.);
        if(k==0){ vec2 u=vQ*.32+vM.w*7.; float n=texture2D(tNoise,u+vec2(0.,-a*.5)).r*.6+texture2D(tNoise,u*2.3-vec2(0.,a*.8)).b*.55; float d=smoothstep(1.,.15,r+ (n-.5)*.9); float t=d-a*1.05; float f=smoothstep(.0,.28,t); vec3 hot=mix(c*1.25,c+vec3(.75,.62,.42),smoothstep(.3,.85,t)); o=hot*f*vC.a*(1.5-a); al=f*.62*(1.-a*a); }
        else if(k==1){ if(r>1.) discard; float n=texture2D(tNoise,vQ*.22+vM.w*5.+a*.06).r; float d=smoothstep(1.,.2,r+(n-.5)*1.1); vec3 L=texture2D(tLF,lfUv(vW.xz)).rgb; al=d*vC.a*(1.-a)*smoothstep(0.,.12,a); o=c*(L*.55+amb*1.5+fogC)*al; }
        else if(k==2){ float d=(1.-abs(vQ.x))*(1.-abs(vQ.y)); o=c*d*d*vC.a*(1.-a*a)*3.; }
        else if(k==3){ float d=max(0.,1.-r); o=c*d*d*d*vC.a*(1.-a); }
        else if(k==4){ float n=texture2D(tNoise,vQ*.3+vM.w*5.).b; float d=smoothstep(1.,.0,r+(n-.5)*.8); al=d*(1.-a)*vC.a*.6; o=c*al*1.4; }
        else if(k==5){ float q=smoothstep(.12,.0,abs(r-.82))+smoothstep(.82,.2,r)*.0; o=c*q*vC.a*(1.-a)*(1.-a)*2.; }
        else { float d=step(abs(vQ.x),.8)*step(abs(vQ.y),.8); o=c*d*vC.a*(1.-a)*2.5; }
        float s=softK(k==1||k==0?.5:.12); if(k==5) s=1.; gl_FragColor=vec4(o*s,al*s); }` });
    const me = this.mesh = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 3; gfx.fx.add(me);
    const [hg, ha] = quads(MAXH, { iP: 3, iS: 3, iC: 4, iT: 2 }); this.hg = hg; this.ha = ha;
    const hm = fxMat({ vertexShader: /* glsl */`attribute vec3 iP,iS; attribute vec4 iC; attribute vec2 iT; varying vec2 vQ; varying vec2 vT; varying vec2 vSz; void main(){ vQ=position.xy; vC=iC; vT=iT; vSz=iS.xy; vec3 w=iP; if(iS.z<.5) w+=vec3(position.x*iS.x,0.,position.y*iS.y); else if(iS.z<1.5) w+=vec3(position.x*iS.x,(position.y*.5+.5)*iS.y,0.); else if(iS.z<2.5) w+=vec3(0.,(position.y*.5+.5)*iS.y,position.x*iS.x); vec4 mv=viewMatrix*vec4(w,1.); vZ=-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: /* glsl */`varying vec2 vQ,vT,vSz; void main(){ int k=int(vT.x+.5); float p=vT.y; vec2 q=vQ; vec3 o=vec3(0.); float al=0.; float e=max(abs(q.x),abs(q.y));
        if(k==0){ float b=smoothstep(.80,.84,e)*step(e,.94); float h=step(.5,fract((q.x+q.y)*2.-time*1.6))*step(e,.8); float f=step(e,p*.8); o=vC.rgb*(b*2.6+h*.35+f*.55*(.6+.4*step(.5,fract(time*8.))))*vC.a; }
        else if(k==1){ float y=q.y*.5+.5; float sc=.55+.45*sin(y*70.-time*14.); float n=texture2D(tNoise,vec2(q.x*.2+time*.1,y*.5-time*.35)).b; float ed=smoothstep(.9,1.,abs(q.x))+smoothstep(.93,1.,y); o=vC.rgb*(sc*.28+n*.7+ed*3.+(1.-y)*.5)*vC.a; }
        else if(k==2){ float y=q.y*.5+.5; float s=smoothstep(.55,.5,abs(fract(y*5.-time*.6)-.5)); o=vC.rgb*(pow(1.-y,2.5)*1.5+s*.16*(1.-y))*vC.a; }
        else if(k==3){ float y=q.y*.5+.5; float d=max(0.,1.-abs(q.x)); o=vC.rgb*d*d*pow(1.-y,1.5)*vC.a; }
        else if(k==4){ float d=smoothstep(1.,.2,length(q)); al=d*vC.a; }
        else if(k==5){ float r=length(q); float d=smoothstep(.12,.0,abs(r-.82)); float a2=atan(q.y,q.x); o=vC.rgb*d*(1.4+.8*step(.0,sin(a2*4.+time*3.)))*vC.a; al=smoothstep(1.,.3,r)*.28*vC.a; }
        else if(k==6){ float d=max(0.,1.-abs(q.y)); float n=texture2D(tNoise,vec2(q.x*.3-time*2.,.3)).b; o=(vC.rgb*pow(d,1.5)*2.+vec3(1.)*pow(d,8.)*4.)*(.6+.8*n)*vC.a; }
        else { float d=step(abs(q.y),.25+.75*p); o=vC.rgb*d*vC.a*(.3+.7*p)*step(.3,fract(q.x*2.-time*4.)); }
        float s=k==4||k==5||k==0||k==7?softK(.02)*step(.5,1.):softK(.15); if(k==0||k==4||k==5||k==7) s=softK(.03)>.0?1.:0.; gl_FragColor=vec4(o*s,al*s); }` });
    const hh = new THREE.Mesh(hg, hm); hh.frustumCulled = false; hh.renderOrder = 1; gfx.fx.add(hh); this.rain = this.#rain(); gfx.fx.add(this.rain); this.cars = this.#cars(); gfx.fx.add(this.cars);
  }
  add(k, x, y, z, vx, vy, vz, life, size, c, o = {}) { if (this.p.length >= MAXP) this.p.shift(); this.p.push({ k, x, y, z, vx, vy, vz, t: -(o.delay || 0), life, s: size, gr: o.grow ?? 0, c, a: o.a ?? 1, drag: o.drag ?? 0, g: o.g ?? 0, rot: o.rot ?? Math.random() * 6.28, spin: o.spin ?? 0, seed: Math.random(), b: o.bounce ? 1 : 0 }); }
  // One frame's worth of markers: ori 0 = flat on the floor, 1 = upright facing z, 2 = upright facing x
  holo(k, x, y, z, w, h, ori, c, a = 1, p = 0) { const i = this.h++; if (i >= MAXH) return; const A = this.ha; A.iP.setXYZ(i, x, y, z); A.iS.setXYZ(i, w, h, ori); A.iC.setXYZW(i, c[0], c[1], c[2], a); A.iT.setXY(i, k, p); }

  // ---- recipes ----
  fireCell(x, z, d, c, dx, dz, big = 1) {
    for (let i = 0; i < 5; i++) this.add(K.FIRE, x + rnd(0.3), 0.22 + Math.random() * 0.35, z + rnd(0.3), dx * rnd(0.4, 2) + rnd(0.5), rnd(0.5, 1.8), dz * rnd(0.4, 2) + rnd(0.5), rnd(0.32, 0.56) * big, rnd(0.42, 0.66) * big, c, { delay: d + Math.random() * 0.04, grow: 0.7, spin: rnd(2), a: 1.05 });
    this.add(K.GLOW, x, 0.35, z, 0, 0, 0, 0.3, 1.1, c, { delay: d, a: 0.5 }); if (Math.random() < 0.7) this.add(K.SMOKE, x + rnd(0.3), 0.5, z + rnd(0.3), rnd(0.3), rnd(0.5, 1), rnd(0.3), rnd(0.9, 1.7), 0.5, [0.22, 0.2, 0.2], { delay: d + 0.22, grow: 0.7, a: 0.42, spin: rnd(0.5), drag: 0.8 });
    for (let i = 0; i < 2; i++) this.add(K.SPARK, x, 0.4, z, rnd(4) + dx * 4, rnd(1, 6), rnd(4) + dz * 4, rnd(0.4, 0.9), 0.022, c.map(v => v * 0.6 + 0.6), { delay: d, g: -12, drag: 0.8, bounce: 1 });
  }
  blastCore(x, z, c, p = 1) { for (let i = 0; i < 12; i++) this.add(K.FIRE, x + rnd(0.2), 0.4 + Math.random() * 0.5, z + rnd(0.2), rnd(2.2), rnd(0.5, 3.2), rnd(2.2), rnd(0.4, 0.75), rnd(0.55, 1) * p, c, { grow: 1.1, spin: rnd(2), drag: 3, a: 1.1 }); for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, s = rnd(3, 11); this.add(K.SPARK, x, 0.4, z, Math.cos(a) * s, rnd(1, 8), Math.sin(a) * s, rnd(0.4, 1.2), rnd(0.014, 0.03), c.map(v => v * 0.5 + 0.8), { g: -13, drag: 1, bounce: 1 }); } this.add(K.GLOW, x, 0.6, z, 0, 0, 0, 0.2, 2.5 * p, c.map(v => v + 0.2), { a: 1.1 }); this.add(K.RING, x, 0.06, z, 0, 0, 0, 0.4, 0.4, c, { grow: 7 * p, a: 0.8 }); }
  sparks(x, y, z, n, c, s = 4) { for (let i = 0; i < n; i++) this.add(K.SPARK, x, y, z, rnd(s), rnd(0.5, s), rnd(s), rnd(0.2, 0.7), 0.018, c, { g: -12, bounce: 1 }); }
  dust(x, z, n = 6, c = [0.4, 0.38, 0.36], s = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; this.add(K.SMOKE, x + Math.cos(a) * 0.3 * s, 0.15, z + Math.sin(a) * 0.3 * s, Math.cos(a) * 1.5 * s, rnd(0.1, 0.6), Math.sin(a) * 1.5 * s, rnd(0.5, 1.1), 0.25 * s, c, { grow: 0.8, drag: 2.5, a: 0.5 }); } }
  bits(x, y, z, n, c, s = 1.6) { for (let i = 0; i < n; i++) this.add(K.BIT, x + rnd(0.3), y + rnd(0.4), z + rnd(0.3), rnd(s), rnd(0.3, s * 1.6), rnd(s), rnd(0.4, 1), rnd(0.015, 0.045), c, { drag: 1.5, rot: 0 }); }
  pickup(x, z, c) { this.add(K.RING, x, 0.08, z, 0, 0, 0, 0.45, 0.25, c, { grow: 2.4, a: 1.2 }); this.bits(x, 0.5, z, 14, c, 1.8); this.add(K.GLOW, x, 0.5, z, 0, 0, 0, 0.3, 0.9, c, { a: 1.2 }); }

  update(dt) {
    const A = this.pa; let n = 0; const keep = []; for (const p of this.p) {
      p.t += dt; if (p.t < 0) { keep.push(p); continue; } if (p.t >= p.life) continue; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.b && p.y < 0.03 && p.vy < 0) { p.y = 0.03; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; } p.s += p.gr * dt; p.rot += p.spin * dt; keep.push(p);
      A.iP.setXYZW(n, p.x, p.y, p.z, p.s); A.iC.setXYZW(n, p.c[0], p.c[1], p.c[2], p.a); A.iM.setXYZW(n, p.k, p.t / p.life, p.rot, p.seed); A.iV.setXYZ(n, p.vx, p.vy, p.vz); n++;
    } this.p = keep; flush(this.pg, A, n); flush(this.hg, this.ha, Math.min(this.h, MAXH)); this.h = 0;
  }
  clear() { this.p = []; }

  #rain() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const N = 2200, s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('iR', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = 0;
    const m = fxMat({ uniforms: { snow: { value: 0 }, tone: { value: new THREE.Vector3(1, 1, 1) } }, vertexShader: /* glsl */`attribute vec4 iR; uniform vec2 lfMin,lfSize; uniform float time,snow; uniform sampler2D tLF; varying vec2 vQ; void main(){ vQ=position.xy; float sp=mix(13.+iR.w*5.,.7+iR.w*.6,snow); float y=fract(iR.y-time*sp/11.)*11.; vec3 w=vec3(lfMin.x+iR.x*lfSize.x,y,lfMin.y+iR.z*lfSize.y); w.x+=y*.09*(1.-snow)+snow*sin(time*.7+iR.w*40.+y)*.5; if(snow>.5) w.y=11.-y; vec3 L=textureLod(tLF,(w.xz-lfMin)/lfSize,1.).rgb; vC=vec4(L*exp(-w.y*.28)+.035,1.); float len=mix(.42,.03,snow), wd=mix(.0055,.022,snow); vec4 mv=viewMatrix*vec4(w,1.); vec3 up=(viewMatrix*vec4(.09*(1.-snow),1.,0.,0.)).xyz; if(snow>.5) up=vec3(0.,1.,0.); mv.xyz+=up*position.y*len+vec3(position.x*wd,0.,0.); vZ=-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 tone; uniform float snow; varying vec2 vQ; void main(){ if(softK(.01)<=0.) discard; float a=(1.-abs(vQ.x))*mix(sin(vQ.y*3.14),1.,snow); gl_FragColor=vec4(vC.rgb*tone*a*mix(.45,2.2,snow),0.); }` }); const r = new THREE.Mesh(g, m); r.frustumCulled = false; r.renderOrder = 5; return r;
  }
  weather(n, snow, tone) { this.rain.geometry.instanceCount = n; this.rain.material.uniforms.snow.value = snow; this.rain.material.uniforms.tone.value.set(...tone); this.rain.visible = n > 0; }
  // Flying cars: lanes { x, y, z, len, dir: 'x' | 'z' }
  #cars() { const [g, a] = quads(160, { iA: 4, iB: 4 }); this.ca = a; const m = fxMat({ vertexShader: /* glsl */`attribute vec4 iA,iB; uniform float time; varying vec2 vQ; void main(){ vQ=position.xy; float t=fract(iB.x+time*iB.y); vec3 w=iA.xyz; float L=iB.z; if(iA.w<.5) w.x+=(t-.5)*L; else w.z+=(t-.5)*L; bool front=iB.y>0.; vC=vec4(iB.w>.5?vec3(1.,.95,.8)*3.:vec3(1.,.09,.05)*2.4,1.); vec4 mv=viewMatrix*vec4(w,1.); mv.xy+=position.xy*vec2(.34,.2); vZ=-mv.z; gl_Position=projectionMatrix*mv; }`, fragmentShader: 'varying vec2 vQ; void main(){ float d=max(0.,1.-length(vQ)); gl_FragColor=vec4(vC.rgb*d*d*d*1.6*step(.01,softK(.2)),0.); }' }); const c = new THREE.Mesh(g, m); c.frustumCulled = false; return c; }
  lanes(list) { let n = 0; for (const l of list) for (let i = 0; i < l.n && n < 158; i++) { const ph = Math.random(), sp = (l.v / l.len) * (0.9 + Math.random() * 0.2); for (const s of [0, 1]) { this.ca.iA.setXYZW(n, l.x, l.y + Math.sin(i * 7) * 0.4, l.z + Math.sin(i * 3) * 0.5, l.d === 'z' ? 1 : 0); this.ca.iB.setXYZW(n, ph + (s * 0.5) / l.len, sp, l.len, s === (l.v > 0 ? 1 : 0) ? 1 : 0); n++; } } flush(this.cars.geometry, this.ca, n); this.cars.visible = n > 0; }
}
export { rnd };
