// Particles, ground rings, lost hats and aim markers. Drawn after the clouds, so shaders test depth themselves.
import * as THREE from 'three';
import { shared } from './gfx.js';
import { hatGeometry, mat } from './models.js';
import { rand, TAU, clamp } from './util.js';

const DEPTH = /* glsl */`uniform sampler2D tDepth; uniform vec2 res, nf;
float sceneZ(){ float d=texture(tDepth,gl_FragCoord.xy/res).x; return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }`;
const DU = { tDepth: shared.tDepth, res: shared.res, nf: shared.nf, time: shared.time };
export const premult = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

const MAX = 1500;
export const SMOKE = 0, GLOW = 1, STREAK = 2, FLAKE = 3;

export class Fx {
  constructor(gfx) {
    this.gfx = gfx; this.p = []; this.n = 0;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (k, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.a = { pos: at('iPos', 4), col: at('iCol', 4), ext: at('iExt', 4), vel: at('iVel', 3) }; g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ ...premult, uniforms: { ...DU, sun: shared.sun },
      vertexShader: `attribute vec4 iPos,iCol,iExt; attribute vec3 iVel; varying vec4 vC; varying vec2 vQ; varying float vZ,vT,vAdd; uniform vec3 sun; varying vec2 vS;
        void main(){ vC=iCol; vQ=position.xy; vT=iExt.y; vAdd=iExt.z; vec4 mv=viewMatrix*vec4(iPos.xyz,1.); vec2 q=position.xy*iPos.w; float a=iExt.x,c=cos(a),s=sin(a);
          if(vT>1.5&&vT<2.5){ vec2 v=(viewMatrix*vec4(iVel,0.)).xy; float l=length(v); v=l>1e-3?v/l:vec2(1.,0.); q=v*position.x*iPos.w*(1.+l*iExt.w)+vec2(-v.y,v.x)*position.y*iPos.w*.35; }
          else { if(vT>2.5) q.y*=abs(cos(a*3.))*.9+.1; q=mat2(c,s,-s,c)*q; }
          mv.xy+=q; vZ=-mv.z; vec3 l=(viewMatrix*vec4(sun,0.)).xyz; vS=mat2(c,-s,s,c)*l.xy; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec4 vC; varying vec2 vQ; varying float vZ,vT,vAdd; varying vec2 vS; ${DEPTH}
        void main(){ float r=dot(vQ,vQ), a; vec3 c=vC.rgb;
          if(vT<.5){ a=exp(-r*2.6)*smoothstep(1.,.55,r); c*=.72+.5*dot(vQ,vS); }
          else if(vT<1.5) a=exp(-r*5.)*smoothstep(1.,.6,r);
          else if(vT<2.5) a=exp(-r*3.)*smoothstep(1.,.6,r);
          else a=1.;
          a*=vC.a*clamp((sceneZ()-vZ)*(vT<.5?1.4:6.)+(vT<.5?0.:.6),0.,1.); if(a<.003) discard;
          gl_FragColor=vec4(c*a,a*(1.-vAdd)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; gfx.fx.add(this.mesh); this.geo = g;
    // Ground rings
    const rg = new THREE.PlaneGeometry(2, 2); rg.rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: 10 }, () => { const e = new THREE.Mesh(rg, new THREE.ShaderMaterial({ ...premult, side: THREE.DoubleSide, uniforms: { ...DU, c: { value: new THREE.Color() }, k: { value: 0 } },
      vertexShader: 'varying vec2 q; varying float vZ; void main(){ q=position.xz; vec4 mv=modelViewMatrix*vec4(position,1.); vZ=-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: `varying vec2 q; varying float vZ; uniform vec3 c; uniform float k; ${DEPTH} void main(){ float r=length(q); float a=smoothstep(.74,.95,r)*smoothstep(1.,.95,r)*k*clamp((sceneZ()-vZ)*4.+1.,0.,1.); gl_FragColor=vec4(c*a,a*.3); }` })); e.visible = false; e.frustumCulled = false; gfx.fx.add(e); return { e, t: 1, d: 1 }; });
    // Hats that come off
    this.hats = []; this.hatMesh = new THREE.InstancedMesh(hatGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), 70); this.hatMesh.castShadow = true; this.hatMesh.frustumCulled = false; this.hatMesh.count = 0;
    this.hatMesh.setColorAt(0, new THREE.Color()); gfx.scene.add(this.hatMesh);
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler();
  }
  // o: x,y,z, vx,vy,vz, size, grow, life, color [r,g,b], a, type, add, drag, g(ravity), stretch
  emit(o) {
    if (this.p.length >= MAX) this.p.shift();
    this.p.push({ vx: 0, vy: 0, vz: 0, size: 0.3, grow: 0, life: 1, a: 1, type: 0, add: 0, drag: 1.5, g: 0, stretch: 0.1, color: [1, 1, 1], rot: rand(TAU), spin: rand(-1.5, 1.5), t: 0, ...o });
  }
  burst(n, p, f) { for (let i = 0; i < n; i++) { const a = rand(TAU), u = rand(-1, 1), s = Math.sqrt(1 - u * u); this.emit({ x: p.x, y: p.y, z: p.z, ...f(Math.cos(a) * s, u, Math.sin(a) * s, i) }); } }
  ring(p, r, color = 0xffffff, d = 0.45, k = 1.4) { const q = this.rings.reduce((a, b) => (a.t / a.d > b.t / b.d ? a : b)); q.t = 0; q.d = d; q.r = r; q.k = k; q.e.position.set(p.x, p.y + 0.12, p.z); q.e.material.uniforms.c.value.set(color); }
  dust(p, n = 6, s = 1) { this.burst(n, p, (x, y, z) => ({ vx: x * 2.4 * s, vy: Math.abs(y) * 1.4 * s, vz: z * 2.4 * s, size: rand(0.2, 0.5) * s, grow: 0.9 * s, life: rand(0.4, 0.9), color: [0.95, 0.84, 0.68], a: 0.5, drag: 3 })); }
  sparks(p, n = 10, s = 1, color = [6, 3.2, 1]) { this.burst(n, p, (x, y, z) => ({ vx: x * 9 * s, vy: Math.abs(y) * 8 * s + 1, vz: z * 9 * s, size: rand(0.06, 0.12), life: rand(0.2, 0.55), color, type: STREAK, add: 1, g: 16, stretch: 0.22, drag: 1.2 })); }
  explode(p, s = 1) {
    this.burst(26, p, (x, y, z) => ({ vx: x * 6 * s, vy: Math.abs(y) * 6 * s, vz: z * 6 * s, size: rand(0.5, 1.1) * s, grow: 1.4 * s, life: rand(0.18, 0.42), color: [7, 2.6, 0.55], a: 0.85, type: GLOW, add: 0.85, drag: 5 }));
    this.burst(24, p, (x, y, z) => ({ vx: x * 5 * s, vy: Math.abs(y) * 5 * s + 1, vz: z * 5 * s, size: rand(0.5, 1) * s, grow: 1.6 * s, life: rand(0.7, 1.6), color: [0.34, 0.28, 0.27], a: 0.62, drag: 3.2, g: -1.2 }));
    this.sparks(p, 26, 1.5 * s); this.ring(p, 5.5 * s, 0xffd9a0, 0.4, 2.2); this.gfx.boom(p, s); this.gfx.wave(p, 0.9 * s, 0.55);
  }
  cloudPuff(x, z, s, top) { this.burst(12, { x, y: top, z }, (a, b, c) => ({ vx: a * 3.4, vy: Math.abs(b) * 5 + 1.5, vz: c * 3.4, size: rand(0.7, 1.5) * s, grow: 1.3, life: rand(0.8, 1.7), color: [1.5, 1.32, 1.18], a: 0.5, drag: 2.2, g: 2.5 })); this.gfx.puncture(x, z, 1.9 * s); }
  confetti(p, n = 40) { const C = [[1.6, 0.18, 0.2], [1.7, 1.2, 0.2], [0.2, 1.1, 1.1], [1.6, 1.5, 1.4], [1.6, 0.4, 0.7]]; this.burst(n, p, (x, y, z, i) => ({ vx: x * 8, vy: Math.abs(y) * 9 + 5, vz: z * 8, size: rand(0.1, 0.17), life: rand(1.4, 2.6), color: C[i % 5], type: FLAKE, drag: 1.5, g: 9, spin: rand(-6, 6) })); }
  hat(p, v, color, s = 1) { if (this.hats.length >= 70) this.hats.shift(); this.hats.push({ x: p.x, y: p.y + 0.5 * s, z: p.z, vx: v.x * 0.55 + rand(-2, 2), vy: Math.max(v.y, 0) * 0.5 + rand(4, 7), vz: v.z * 0.55 + rand(-2, 2), a: 0, b: rand(TAU), sa: rand(-9, 9), sb: rand(-5, 5), s, c: new THREE.Color(color) }); }
  update(dt) {
    const { pos, col, ext, vel } = this.a, ps = this.p; let n = 0, w = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i]; if ((p.t += dt) >= p.life) continue;
      const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d - p.g * dt; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; p.rot += p.spin * dt; ps[w++] = p;
      const k = p.t / p.life, f = Math.min(k * 12, 1) * (1 - k * k);
      pos.setXYZW(n, p.x, p.y, p.z, p.size); col.setXYZW(n, p.color[0], p.color[1], p.color[2], p.a * f); ext.setXYZW(n, p.rot, p.type, p.add, p.stretch); vel.setXYZ(n, p.vx, p.vy, p.vz); n++;
    }
    ps.length = w; this.geo.instanceCount = n; for (const a of [pos, col, ext, vel]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    for (const q of this.rings) { q.t += dt; const k = q.t / q.d; q.e.visible = k < 1; if (k < 1) { const s = q.r * (1 - (1 - k) ** 3); q.e.scale.set(s, 1, s); q.e.material.uniforms.k.value = (1 - k) * q.k; } }
    this.hats = this.hats.filter(h => h.y > -26);
    this.hats.forEach((h, i) => { h.vy = Math.max(h.vy - 11 * dt, -7); h.vx *= 1 - dt * 0.7; h.vz *= 1 - dt * 0.7; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.a += h.sa * dt; h.b += h.sb * dt; this.Q.setFromEuler(this.E.set(h.a, h.b, 0)); this.M.compose(new THREE.Vector3(h.x, h.y, h.z), this.Q, new THREE.Vector3(h.s, h.s, h.s)); this.hatMesh.setMatrixAt(i, this.M); this.hatMesh.setColorAt(i, h.c); });
    this.hatMesh.count = this.hats.length; this.hatMesh.instanceMatrix.needsUpdate = true; this.hatMesh.instanceColor.needsUpdate = true;
  }
  clear() { this.p.length = 0; this.hats.length = 0; }
}

// Aim overlay: a band that follows the road, arrows and a ring.
export class Aim {
  constructor(gfx) {
    this.g = new THREE.Group(); this.g.visible = false; gfx.fx.add(this.g);
    const mk = frag => new THREE.ShaderMaterial({ ...premult, side: THREE.DoubleSide, uniforms: { ...DU, c: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'varying vec2 vUv; varying float vZ; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vZ=-mv.z; gl_Position=projectionMatrix*mv; }', fragmentShader: `varying vec2 vUv; varying float vZ; uniform vec3 c; uniform float time; ${DEPTH} void main(){ float a; ${frag} a*=clamp((sceneZ()-vZ)*3.+1.6,.18,1.); gl_FragColor=vec4(c*a,a*.55); }` });
    const n = this.n = 28, geo = new THREE.BufferGeometry(), uv = [], ix = [];
    for (let i = 0; i <= n; i++) { uv.push(i / n, 0, i / n, 1); if (i) { const b = i * 2; ix.push(b - 2, b, b - 1, b - 1, b, b + 1); } }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((n + 1) * 6), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
    this.band = new THREE.Mesh(geo, mk('vec2 e=min(vUv,1.-vUv); a=.30+.6*smoothstep(.07,.02,min(e.x,e.y))+.12*step(.5,fract(vUv.x*9.-time*1.5));'));
    const sh = new THREE.Shape([[-0.35, -1.6], [0.35, -1.6], [0.35, 0.2], [0.85, 0.2], [0, 1.4], [-0.85, 0.2], [-0.35, 0.2]].map(p => new THREE.Vector2(...p))), ag = new THREE.ShapeGeometry(sh); ag.rotateX(Math.PI / 2);
    this.arrow = new THREE.Mesh(ag, mk('a=1.;'));
    const rg = new THREE.PlaneGeometry(2, 2); rg.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(rg, mk('float r=length(vUv-.5)*2.; a=smoothstep(1.,.97,r)*(.16+.8*smoothstep(.86,.95,r));'));
    this.dots = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(rg, mk('float r=length(vUv-.5)*2.; a=smoothstep(1.,.95,r)*smoothstep(.62,.72,r)*(.75+.25*sin(time*7.));')); m.scale.setScalar(1.5); return m; });
    this.g.add(this.band, this.arrow, this.ring, ...this.dots); this.g.traverse(o => { o.frustumCulled = false; o.renderOrder = 8; });
  }
  hide() { this.g.visible = false; }
  begin(color) { this.g.visible = true; this.band.visible = this.arrow.visible = this.ring.visible = false; this.dots.forEach(d => { d.visible = false; }); this.g.traverse(o => o.material?.uniforms.c.value.set(color).multiplyScalar(1.5)); }
  road(world, a, b, half = 1.95) { this.band.visible = true; const p = this.band.geometry.attributes.position; for (let i = 0; i <= this.n; i++) { const s = clamp(a + (b - a) * (i / this.n), 0, world.len); for (const k of [0, 1]) { const q = world.at(s, k ? half : -half); p.setXYZ(i * 2 + k, q.x, q.y + 0.07, q.z); } } p.needsUpdate = true; }
  arrowAt(p, yaw, s = 1) { this.arrow.visible = true; this.arrow.position.set(p.x, p.y + 0.3, p.z); this.arrow.rotation.y = yaw; this.arrow.scale.setScalar(s); }
  circle(p, r) { this.ring.visible = true; this.ring.position.set(p.x, p.y + 0.1, p.z); this.ring.scale.setScalar(r); }
  pads(list) { list.forEach((p, i) => { const d = this.dots[i]; if (!d) return; d.visible = true; d.position.set(p.x, p.y + 0.35, p.z); }); }
}
