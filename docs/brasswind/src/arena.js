// Arena view: rock, scenery, docks, wells, crate, mines, harpoon lines, weather.
import * as THREE from 'three';
import { shared } from './gfx.js';
import { DU, DEPTH_GLSL, FIRE, SMOKE, premult } from './fx.js';
import { TEAM_GLOW, crateModel, dockModel, mat, millSails, mineGeo, propParts, wellModel } from './models.js';
import { WELL_R, DOCK_R } from './sim.js';
import { clamp, rand, rot, add } from './util.js';

const LOOK = {
  grass: { rock: [0.37, 0.30, 0.235], dark: [0.17, 0.135, 0.12], top: [0.085, 0.145, 0.038], top2: [0.17, 0.19, 0.062], lava: 0 },
  ash: { rock: [0.125, 0.108, 0.108], dark: [0.05, 0.043, 0.047], top: [0.16, 0.135, 0.125], top2: [0.10, 0.085, 0.085], lava: 1 },
  snow: { rock: [0.25, 0.27, 0.31], dark: [0.12, 0.135, 0.17], top: [0.80, 0.84, 0.90], top2: [0.66, 0.73, 0.83], lava: 0 },
};
function rockMat(cover) {
  const L = LOOK[cover], m = new THREE.MeshStandardMaterial({ roughness: 0.95 }), v = a => `vec3(${a.map(n => n.toFixed(4)).join(',')})`;
  m.onBeforeCompile = s => {
    s.uniforms.tNoise = shared.tNoise; s.uniforms.time = shared.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying vec3 vW,vN; varying float vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); vAo=ao;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform highp sampler3D tNoise; uniform float time; varying vec3 vW,vN; varying float vAo; float gTop; float bumpH(vec3 p){ return texture(tNoise,p*.021*vec3(1.,1.6,1.)).r*2.2+texture(tNoise,p*.062*vec3(1.,2.1,1.)).r*1.05+texture(tNoise,p*.31).r*.16; }`)
      .replace('#include <color_fragment>', `
      float n1=texture(tNoise,vW*.0065).b, n2=texture(tNoise,vW*.05).r, n3=texture(tNoise,vW*.2).g; float st=smoothstep(.32,.68,texture(tNoise,vec3(vW.x*.0016+n2*.04,vW.y*.021,vW.z*.0016)).b);
      vec3 rc=mix(${v(L.dark)},${v(L.rock)},clamp(st*.55+n2*.75-.12,0.,1.)); rc*=.72+.5*n3; rc=mix(rc,rc*vec3(1.18,.94,.78),smoothstep(.45,.7,n1));
      gTop=smoothstep(.56,.74,vN.y+(n2-.5)*.45); vec3 tc=mix(${v(L.top)},${v(L.top2)},smoothstep(.4,.7,n1*.6+n3*.45))*(.75+.5*n3); diffuseColor.rgb=mix(rc,tc,gTop)*mix(.35,1.,vAo);`)
      .replace('#include <normal_fragment_maps>', `{ float e=.35, h=bumpH(vW); vec3 g=vec3(bumpH(vW+vec3(e,0,0))-h,bumpH(vW+vec3(0,e,0))-h,bumpH(vW+vec3(0,0,e))-h)/e; g-=vN*dot(g,vN); float fade=1.-smoothstep(120.,520.,length(vViewPosition)); vec3 wn=normalize(vN-g*mix(1.5,.35,gTop)*(.35+.65*fade)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`)
      .replace('#include <emissivemap_fragment>', L.lava ? `{ float c=abs(texture(tNoise,vW*.011).r-.60+(n2-.5)*.10); float k=(smoothstep(.030,.004,c)+.10*smoothstep(.10,.0,c))*smoothstep(44.,-6.,vW.y+(n1-.5)*40.)*smoothstep(-46.,-14.,vW.y)*(1.-gTop); totalEmissiveRadiance+=vec3(4.6,.80,.07)*k*(.7+.3*sin(time*1.3+vW.x*.2)); }` : '');
  }; m.customProgramCacheKey = () => 'rock' + cover; return m;
}

export class Arena {
  constructor(gfx, fx) { this.gfx = gfx; this.fx = fx; this.key = null; }
  build(terrain, mode) {
    this.clear(); const def = terrain.def, g = this.g = new THREE.Group(); this.t = terrain; this.gfx.scene.add(g); this.gfx.mood(def.mood); this.own = [];
    const rm = rockMat(def.cover); this.own.push(rm);
    for (const o of terrain.parts) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(o.mesh.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(o.mesh.nor, 3)); geo.setAttribute('ao', new THREE.BufferAttribute(o.ao, 1)); geo.setIndex(new THREE.BufferAttribute(o.mesh.idx, 1)); this.own.push(geo);
      for (const c of o.copies) { const m = new THREE.Mesh(geo, rm); m.position.set(c.x, o.y, c.z); m.rotation.y = c.flip > 0 ? 0 : Math.PI; m.castShadow = m.receiveShadow = true; g.add(m); }
    }
    const by = {}; for (const p of terrain.props) (by[p.kind === 'pine' && def.cover === 'snow' ? 'snowpine' : p.kind] ??= []).push(p);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); this.mills = []; this.stacks = [];
    for (const [k, list] of Object.entries(by)) {
      for (const [mk, geo] of Object.entries(propParts(k))) { const im = new THREE.InstancedMesh(geo, mat(mk), list.length); list.forEach((p, i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(Y, p.rot), new THREE.Vector3(p.s, p.s, p.s)))); im.castShadow = mk !== 'glow'; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); }
      if (k === 'mill') for (const p of list) { const s = millSails(), h = new THREE.Group(); s.position.set(0, 8.4, -3.1); h.add(s); h.position.set(p.x, p.y, p.z); h.rotation.y = p.rot; g.add(h); this.mills.push(s); }
      if (k === 'stack') this.stacks.push(...list);
    }
    for (const t of [0, 1]) { const s = t ? 1 : -1, d = dockModel(t, 26); d.position.set(def.dock.x * s, def.dock.y - 2, def.dock.z * s); g.add(d); }
    this.wells = mode === 'wells' ? def.wells.map(p => this.#well(p)) : [];
    if (mode === 'cargo') { this.crate = crateModel(); this.crate.g = new THREE.Group(); this.crate.g.add(this.crate.box, this.crate.chute); g.add(this.crate.g); this.crate.beam = this.#beam([4, 2.8, 0.9], 2.2, 320); } else this.crate = null;
    if (mode === 'cargo') for (const t of [0, 1]) { const s = t ? 1 : -1, r = this.#ring(DOCK_R, TEAM_GLOW[t]); r.position.set(def.dock.x * s, def.dock.y + 20, def.dock.z * s); }
    this.gfx.puffs = def.clouds.flatMap(([x, y, z, r]) => [[x, y, z, r], [-x, y, -z, r]]);
    this.mines = new Map(); this.lines = []; this.#weather(def.weather); this.fogT = 0;
  }
  #beam(c, r, h) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true), new THREE.ShaderMaterial({ ...premult, side: THREE.DoubleSide, uniforms: { ...DU, c: { value: new THREE.Vector3(...c) }, k: { value: 1 } }, vertexShader: 'varying vec2 u; varying float vZ,f; void main(){ u=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vZ=-mv.z; f=abs(dot(normalize(normalMatrix*normal),normalize(mv.xyz))); gl_Position=projectionMatrix*mv; }', fragmentShader: `varying vec2 u; varying float vZ,f; uniform vec3 c; uniform float k,time; ${DEPTH_GLSL} void main(){ float y=abs(u.y-.5)*2.; float a=pow(f,2.)*pow(1.-y,1.6)*(.75+.25*sin(u.y*60.-time*5.))*k*clamp((sceneZ()-vZ)*.5+.2,0.,1.); gl_FragColor=vec4(c*a*.55,a*.1); }` })); m.renderOrder = 2; m.frustumCulled = false; this.gfx.fx.add(m); this.own.push(m.geometry, m.material); (this.fxm ??= []).push(m); return m;
  }
  #ring(R, c) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 7, 90, 1, true), new THREE.ShaderMaterial({ ...premult, side: THREE.DoubleSide, uniforms: { ...DU, c: { value: new THREE.Vector3(...c) }, k: { value: 1 }, cap: { value: 1 } }, vertexShader: 'varying vec2 u; varying float vZ; void main(){ u=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vZ=-mv.z; gl_Position=projectionMatrix*mv; }', fragmentShader: `varying vec2 u; varying float vZ; uniform vec3 c; uniform float k,cap,time; ${DEPTH_GLSL} void main(){ float d=step(.35,fract(u.x*72.+time*.12)), l=smoothstep(.5,.42,abs(u.y-.5))*(.18+.82*smoothstep(.1,.0,abs(u.y-.5))); float on=mix(.18,1.,step(u.x,cap)); float a=l*d*k*on*clamp((sceneZ()-vZ)*.5+.2,0.,1.); gl_FragColor=vec4(c*a*.6,a*.12); }` })); m.renderOrder = 2; m.frustumCulled = false; this.gfx.fx.add(m); this.own.push(m.geometry, m.material); (this.fxm ??= []).push(m); return m;
  }
  #well(p) { const w = wellModel(), g = new THREE.Group(); g.add(w.core, w.ring, w.ring2); g.position.set(...p); this.g.add(g); const glow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), new THREE.MeshBasicMaterial()); g.add(glow); this.own.push(glow.geometry, glow.material); const beam = this.#beam([1, 1, 1], 1.6, 420), ring = this.#ring(WELL_R, [1, 1, 1]); beam.position.set(...p); ring.position.set(...p); return { ...w, g, glow, beam, ring, c: new THREE.Vector3(2, 2, 2), p }; }
  #weather(kind) {
    const N = kind === 'motes' ? 260 : 1500, g = new THREE.BufferGeometry(), a = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const c = { motes: [1.6, 1.3, 0.8], ash: [2.6, 0.9, 0.35], snow: [1, 1.05, 1.15] }[kind], v = { motes: [2, 0.4, 1], ash: [3, 1.6, 2], snow: [9, -7, 5] }[kind];
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ ...premult, uniforms: { ...DU, c: { value: new THREE.Vector3(...c) }, v: { value: new THREE.Vector3(...v) } }, vertexShader: 'uniform float time; uniform vec3 v; uniform vec2 res; varying float vZ,a; void main(){ vec3 B=vec3(90.,60.,90.); vec3 p=position*B+v*time+sin(time*.7+position.yzx*40.)*1.5; p=mod(p-cameraPosition,B)-B*.5+cameraPosition; vec4 mv=viewMatrix*vec4(p,1.); vZ=-mv.z; a=smoothstep(45.,20.,vZ)*smoothstep(1.,4.,vZ); gl_PointSize=clamp(res.y*(.05+.05*position.x)/max(vZ,.5),1.,9.); gl_Position=projectionMatrix*mv; }', fragmentShader: `varying float vZ,a; uniform vec3 c; ${DEPTH_GLSL} void main(){ float r=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.2,r)*a*step(vZ,sceneZ())*.75; gl_FragColor=vec4(c*k,k*.4); }` })); m.frustumCulled = false; m.renderOrder = 7; this.gfx.fx.add(m); (this.fxm ??= []).push(m); this.own.push(g, m.material);
  }
  clear() { if (!this.g) return; this.gfx.scene.remove(this.g); this.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); for (const m of this.fxm || []) this.gfx.fx.remove(m); this.fxm = []; for (const o of this.own) o.dispose(); this.g = null; }

  // pose(id) gives the drawn position of a ship.
  update(dt, world, pose, tracers) {
    const t = shared.time.value, fx = this.fx, cam = this.gfx.cam.position;
    for (const m of this.mills) m.rotation.z += dt * 0.7;
    if ((this.fogT -= dt) < 0) { this.fogT = 0.16; for (const s of this.stacks) if (Math.hypot(s.x - cam.x, s.z - cam.z) < 600) fx.emit({ x: s.x, y: s.y + 15 * s.s, z: s.z, vx: rand(-1, 1), vy: rand(5, 8), vz: rand(-1, 1), size: 2, grow: 2.4, life: rand(5, 8), color: [0.13, 0.11, 0.11], a: 0.55, drag: 0.5, type: SMOKE }); }
    this.wells.forEach((w, i) => {
      const s = world.wells[i], own = s.own, col = own < 0 ? [1.5, 1.45, 1.3] : TEAM_GLOW[own]; w.c.lerp(new THREE.Vector3(...col), 1 - Math.exp(-dt * 4)); w.ring.material.uniforms; const cap = Math.abs(s.cap), side = s.cap < 0 ? 0 : 1, busy = cap < 0.99 && cap > 0.01;
      w.core.rotation.y += dt * 0.3; w.ring2.rotation.x += dt * (0.8 + cap); w.ring2.rotation.y += dt * 0.5; w.g.children[1].rotation.y += dt * 0.35; w.g.children[1].rotation.x = Math.sin(t * 0.4 + i) * 0.4; w.glow.material.color.setRGB(w.c.x * 1.6, w.c.y * 1.6, w.c.z * 1.6); w.glow.scale.setScalar(1 + 0.12 * Math.sin(t * 3 + i)); w.beam.uniformsNeedUpdate = true; w.beam.material.uniforms.c.value.copy(w.c); w.beam.material.uniforms.k.value = own < 0 ? 0.35 : 0.9;
      const R = w.ring.children, u = w.ringM ??= this.fxm.find(m => m.position.distanceToSquared(w.g.position) < 0.01 && m.material.uniforms.cap); u.material.uniforms.c.value.copy(busy ? new THREE.Vector3(...TEAM_GLOW[side]) : w.c); u.material.uniforms.cap.value = busy ? cap : 1; u.material.uniforms.k.value = 1;
    });
    if (this.crate) { const c = world.crate, C = this.crate, on = c.state > 0; C.g.visible = on; C.beam.visible = on; if (on) { const carried = c.state === 3, q = carried && world.ships[c.by], po = q && pose(q.id), p = po ? add(po.p, rot(po.q, { x: 0, y: -q.spec.depth - 5, z: 0 })) : c.p; C.g.position.set(p.x, p.y, p.z); C.g.rotation.y = t * 0.3; C.chute.visible = !carried; C.beam.position.copy(C.g.position); C.beam.material.uniforms.k.value = carried ? 0.35 : 0.9; if (po) { const h = add(po.p, rot(po.q, { x: 0, y: -q.spec.depth, z: 0 })); tracers.add(h, p, 0.1, [0.25, 0.2, 0.12]); } } }
    for (const k of world.tethers) { const a = world.ships[k.a], b = world.ships[k.b]; if (a.dead || b.dead) continue; const pa = pose(k.a), pb = pose(k.b), A = add(pa.p, rot(pa.q, { x: 0, y: 1, z: -a.spec.len * 0.35 })), B = add(pb.p, rot(pb.q, k.at)); let pr = A; const L = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z), sag = clamp((k.l + 14 - L) * 0.3, 0.4, 12); for (let i = 1; i <= 10; i++) { const u = i / 10, n = { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u - Math.sin(u * Math.PI) * sag, z: A.z + (B.z - A.z) * u }; tracers.add(n, pr, 0.13, [0.5, 0.42, 0.28]); tracers.add(pr, n, 0.13, [0.5, 0.42, 0.28]); pr = n; } }
  }
  mine(id, p, on) {
    let m = this.mines.get(id); if (on && !m) { this.mg ??= mineGeo(); m = this.mg.mesh(); this.g.add(m); this.mines.set(id, m); } if (!on && m) { this.g.remove(m); this.mines.delete(id); return; } if (m) { m.position.set(p.x, p.y, p.z); m.rotation.y += 0.02; }
  }
}
