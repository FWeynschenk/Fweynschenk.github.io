// Renderer.
// light field (every lamp, bomb and flame, with 2D shadows and bounce) + water ripples -> mirrored view for wet floors -> scene (MSAA, HDR)
// -> volumetric haze lit by the light field -> effects -> bloom -> grade with shock distortion
import * as THREE from 'three';
import { clamp, lerp } from './util.js';

export const MAXL = 56, PAD = 7, V2 = (x = 0, y = 0) => new THREE.Vector2(x, y), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (...a) => new THREE.Vector4(...a);
const H = THREE.HalfFloatType, NV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export const S = { // uniforms shared by every material
  time: { value: 0 }, res: { value: V2(1, 1) }, nf: { value: V2(1, 200) }, tDepth: { value: null }, soft: { value: 1 }, tLF: { value: null }, tLD: { value: null }, tOcc: { value: null }, tWave: { value: null }, tMark: { value: null }, tTile: { value: null }, tNoise: { value: null }, tRefl: { value: null },
  rMat: { value: new THREE.Matrix4() }, lfMin: { value: V2(-PAD, -PAD) }, lfSize: { value: V2(30, 30) }, arena: { value: V2(19, 15) }, wet: { value: 0.6 }, refl: { value: 1 }, fogC: { value: V3(0.02, 0.03, 0.05) }, fogD: { value: V4(0.02, 20, 0.1, 0) }, amb: { value: V3() }, flash: { value: 0 }, gate: { value: V4(0, 0, 0, 0) }, acc: { value: V3(1, 0.5, 0.2) },
};
const LF = /* glsl */`uniform sampler2D tLF,tLD,tOcc,tNoise; uniform vec2 lfMin,lfSize,arena; uniform float time,flash; uniform vec3 fogC,amb; uniform vec4 fogD;
vec2 lfUv(vec2 p){ return (p-lfMin)/lfSize; }
vec3 hazeTo(vec3 c, vec3 wp, vec3 cam){ vec2 q=max(abs(wp.xz-(arena-1.)*.5)-arena*.5,0.); float d=length(q); float f=1.-exp(-d*fogD.x - max(-wp.y-.5,0.)*fogD.z); return mix(c,fogC,clamp(f,0.,1.)); }`;

// Standard material plus light field. Vertex colours carry the paint; aMat = emission, metalness, roughness, team tint.
export function lit(o = {}) {
  const { inst = false, floor = false, tint = null, extra = {}, ...rest } = o, m = new THREE.MeshStandardMaterial({ vertexColors: !floor, roughness: 1, metalness: 1, ...rest }); m.userData.u = { tint: { value: tint || new THREE.Color(1, 1, 1) }, glow: { value: 1 }, fade: { value: 0 }, white: { value: 0 }, ...extra };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, S, m.userData.u); const mv = floor ? '' : 'attribute vec4 aMat; varying vec4 vMat;' + (inst ? 'attribute vec4 iTint; varying vec4 vTint;' : '');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n varying vec3 vWP,vOP,vON; ${mv}`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n { vec4 w=vec4(transformed,1.);\n #ifdef USE_INSTANCING\n w=instanceMatrix*w;\n #endif\n vWP=(modelMatrix*w).xyz; vOP=position; vON=objectNormal; } ${floor ? '' : 'vMat=aMat;' + (inst ? 'vTint=iTint;' : '')}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n ${LF}\n varying vec3 vWP,vOP,vON; uniform vec3 tint; float grime; uniform float glow,fade,white; ${floor ? FLOOR_PARS : 'varying vec4 vMat;' + (inst ? 'varying vec4 vTint;' : '')}`)
      .replace('#include <color_fragment>', floor ? FLOOR_COLOR : `#include <color_fragment>\n vec3 tc=${inst ? 'vTint.rgb' : 'tint'}; float gl=${inst ? 'vTint.a' : 'glow'}; vec3 gn=abs(vON); vec2 gu=gn.y>.6?vOP.xz:gn.x>.6?vOP.zy:vOP.xy; grime=texture2D(tNoise,gu*.55+.1).r*.6+texture2D(tNoise,gu*2.3).b*.4; diffuseColor.rgb=mix(diffuseColor.rgb,tc,vMat.w); if(vMat.x<.05) diffuseColor.rgb*=.62+.76*grime; if(fade>0.&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))<fade) discard; totalEmissiveRadiance+=diffuseColor.rgb*vMat.x*gl; diffuseColor.rgb*=1.-min(vMat.x,1.)*.85; totalEmissiveRadiance+=white*vec3(1.,.95,.9);`)
      .replace('#include <roughnessmap_fragment>', floor ? '#include <roughnessmap_fragment>\n roughnessFactor=fRough;' : 'float roughnessFactor=clamp(roughness*vMat.z*(.7+.6*grime),.08,1.);').replace('#include <metalnessmap_fragment>', floor ? 'float metalnessFactor=fMetal;' : 'float metalnessFactor=metalness*vMat.y;')
      .replace('#include <normal_fragment_maps>', floor ? FLOOR_NORMAL : '#include <normal_fragment_maps>')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 lu=lfUv(vWP.xz+wn.xz*.42); vec3 L=textureLod(tLF,lu,0.).rgb; vec2 D=textureLod(tLD,lu,0.).xy; float lm=dot(L,vec3(.333))+1e-4; vec2 dr=D/lm; float cn=clamp(length(dr),0.,1.);
          float up=max(vWP.y,0.); float fall=exp(-up*up*.16)*(vWP.y<-.02?exp(vWP.y*.9):1.); vec3 ld=normalize(vec3(dr.x,.55-min(up,1.5)*.28,dr.y)); vec3 vl=normalize((viewMatrix*vec4(ld,0.)).xyz); float nl=mix(.55+.2*wn.y,max(dot(wn,ld),0.)*1.35+.08,cn);
          vec3 irr=L*fall; reflectedLight.directDiffuse+=irr*nl*material.diffuseColor*.95; reflectedLight.directSpecular+=irr*max(dot(wn,ld),0.)*BRDF_GGX(vl,geometryViewDir,normal,material)*1.4;
          reflectedLight.indirectDiffuse+=amb*(.65+.35*wn.y)*material.diffuseColor; float rim=pow(1.-saturate(dot(normal,geometryViewDir)),3.); reflectedLight.directSpecular+=rim*L*fall*.16*(1.-roughnessFactor*.5); ${floor ? FLOOR_REFL : ''} }`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb=hazeTo(gl_FragColor.rgb,vWP,cameraPosition);');
  }; m.customProgramCacheKey = () => `${inst}${floor}`; return m;
}

// Tile codes in tTile match FL in maps.js.
const FLOOR_PARS = /* glsl */`uniform sampler2D tWave,tMark,tTile,tRefl,tMap,tNrm; uniform mat4 rMat; uniform float wet,refl; uniform vec4 gate; uniform vec3 acc; float fRough,fMetal,gPud; vec3 fN; vec2 sF(vec2 p){return abs(fract(p)-.5);}
float bx(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }`;
const FLOOR_COLOR = /* glsl */`
  vec2 P=vWP.xz, suv=(P+.5)/4.; vec2 tl=floor(P+.5), lp=P-tl; bool inA=tl.x>=0.&&tl.y>=0.&&tl.x<arena.x&&tl.y<arena.y; vec4 td=inA?texelFetch(tTile,ivec2(tl),0):vec4(0.); int code=int(td.r*255.+.5); if(code==7&&td.g<.5) discard;
  vec4 mp=texture2D(tMap,suv), nr=texture2D(tNrm,suv); diffuseColor.rgb=mp.rgb*mp.rgb; fRough=nr.b; fMetal=nr.a; fN=vec3((nr.r-.5)*2.,1.,(nr.g-.5)*2.); vec3 em=acc*mp.a*mp.a*1.2;
  float n1=texture2D(tNoise,P*.021).r, n2=texture2D(tNoise,P*.09+.3).g; diffuseColor.rgb*=.7+.6*n1; gPud=smoothstep(.5,.62,n1*.62+n2*.38+(wet-.5)*.62)*step(.01,wet);
  
  if(code==1){ float c=texture2D(tNoise,P*.31).b, d=texture2D(tNoise,P*.13+.5).r; diffuseColor.rgb=mix(vec3(.18,.36,.44),vec3(.62,.82,.9),c*.6+d*.4); fRough=.12+.3*c; fMetal=0.; fN=vec3((c-.5)*.12,1.,(d-.5)*.12); gPud=max(gPud,.55); }
  else if(code>=2&&code<=5){ vec2 dir=code==2?vec2(0.,-1.):code==3?vec2(1.,0.):code==4?vec2(0.,1.):vec2(-1.,0.); float a=dot(P,dir), b=dot(lp,vec2(-dir.y,dir.x)); float s=fract(a*2.-time*3.4+abs(b)*1.6); float ch=smoothstep(.0,.06,s)*smoothstep(.42,.36,s)*step(abs(b),.3); diffuseColor.rgb=vec3(.035,.036,.04)*(1.-.4*step(.42,abs(b))); em=acc*ch*.9; fRough=.5; fMetal=.4; gPud=0.; float rib=fract(a*8.-time*13.6); fN=vec3(dir.x,0.,dir.y)*(rib-.5)*.25+vec3(0.,1.,0.); if(abs(b)>.43){ diffuseColor.rgb=vec3(.25,.22,.1); fMetal=.8; } }
  else if(code==6){ float r=length(lp); float ring=smoothstep(.05,.0,abs(r-.36))+smoothstep(.04,.0,abs(r-.22-.05*sin(time*3.)))*.8; float sp=smoothstep(.4,1.,sin(atan(lp.y,lp.x)*3.+time*4.+r*10.))*step(r,.36); diffuseColor.rgb*=.4; em=vec3(.35,.8,1.)*(ring*2.2+sp*.7); gPud*=.3; }
  else if(code==8){ float t=abs(abs(lp.y)-.26), tie=smoothstep(.17,.15,abs(fract(P.x*2.)-.5)); diffuseColor.rgb=mix(vec3(.02),vec3(.07,.06,.05),tie); fRough=.8; fMetal=0.; if(t<.05){ diffuseColor.rgb=vec3(.55); fMetal=1.; fRough=.22; fN=vec3(0.,1.,0.); } em=vec3(0.); gPud*=.6*(1.-tie); }
  else if(code==9||code==10){ float up=code==9?gate.x:gate.y, w=gate.z; float e=abs(max(abs(lp.x),abs(lp.y))-.42); vec3 gc=code==9?vec3(1.,.22,.12):vec3(.15,.6,1.); float ln=smoothstep(.035,.0,e); em=gc*ln*(up*2.5+.35+(1.-up)*w*step(.5,fract(time*5.))*2.); diffuseColor.rgb*=.5; gPud*=.3; }
  else if(code==11){ float r=max(abs(lp.x),abs(lp.y)); float k=fract(r*2.4-time*1.4); em=vec3(.5,1.,.45)*(smoothstep(.3,.0,k)*step(r,.4)*.8+smoothstep(.04,.0,abs(r-.42))*1.6); diffuseColor.rgb*=.4; gPud*=.3; }
  vec4 mk=inA?texture2D(tMark,(P+.5)/arena):vec4(0.); float sn=texture2D(tNoise,P*.4).r; float sc=smoothstep(.12,.8,mk.r*(.5+sn)); diffuseColor.rgb*=1.-sc*.82; fRough=mix(fRough,.92,sc*.7); fMetal*=1.-sc; float ht=mk.g*mk.g*smoothstep(.2,.85,sn+mk.g*.25)*1.3; em+=vec3(1.,.27,.05)*ht*2.6+vec3(1.,.8,.4)*pow(max(ht-.35,0.),2.)*4.; gPud*=1.-min(1.,mk.g*1.6); em+=vec3(.4,.85,1.)*mk.b*.25; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.85,.95),mk.b*.7);
  float edge=inA?1.:.5; diffuseColor.rgb*=edge*(1.-gPud*.45); fRough=mix(fRough,.045,gPud*.92); fMetal*=1.-gPud; totalEmissiveRadiance+=em;`;
const FLOOR_NORMAL = /* glsl */`vec2 wt=vec2(1.)/vec2(textureSize(tWave,0)), wu=lfUv(vWP.xz); float w0=texture2D(tWave,wu-vec2(wt.x,0.)).r,w1=texture2D(tWave,wu+vec2(wt.x,0.)).r,w2=texture2D(tWave,wu-vec2(0.,wt.y)).r,w3=texture2D(tWave,wu+vec2(0.,wt.y)).r; vec2 wg=clamp(vec2(w1-w0,w3-w2),-1.,1.);
  vec3 wnF=normalize(vec3(fN.xz*(1.-gPud)-wg*(.3+2.2*gPud),1.).xzy); normal=normalize((viewMatrix*vec4(wnF,0.)).xyz);`;
const FLOOR_REFL = /* glsl */`if(refl>.5){ vec4 rc=rMat*vec4(vWP,1.); vec2 ru=rc.xy/rc.w+wnF.xz*vec2(.09,-.09)*(.35+gPud); float lod=mix(5.2,0.,smoothstep(.65,.04,fRough)); vec3 R=textureLod(tRefl,ru,lod).rgb; float fr=.035+.965*pow(1.-saturate(dot(normal,geometryViewDir)),4.2); float k=mix(fr*.35,.13+fr*1.1,smoothstep(.55,.05,fRough)); vec3 mc=mix(vec3(1.),diffuseColor.rgb*2.,fMetal); float rw=smoothstep(.75,.1,fRough); reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,R*mc*k*2.1,rw); }
  { vec2 o1=(vWP.xz-lfMin)/lfSize; float ao=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; ao+=texture2D(tOcc,o1+vec2(cos(a),sin(a))*.42/lfSize).r; } ao=1.-ao*.085; reflectedLight.directDiffuse*=ao; reflectedLight.indirectDiffuse*=ao*ao; }`;

// Snippets for effect materials that draw after the scene and fade against its depth.
export const FXV = 'varying float vZ; varying vec4 vC;', FXP = /* glsl */`uniform sampler2D tDepth; uniform vec2 res,nf; uniform float soft; varying float vZ; varying vec4 vC;
float linZ(float d){ return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); } float softK(float r){ if(soft<.5) return 1.; float z=linZ(texture2D(tDepth,gl_FragCoord.xy/res).r); return clamp((z-vZ)/r,0.,1.); }`;
export function fxMat(o) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, ...o, uniforms: { ...S, ...(o.uniforms || {}) }, vertexShader: FXV + o.vertexShader, fragmentShader: FXP + LF + o.fragmentShader }); }

class Pass { constructor(frag, uniforms = {}, o = {}) { this.u = { ...uniforms }; this.m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: NV, fragmentShader: 'varying vec2 vUv;\n' + frag, depthTest: false, depthWrite: false, ...o }); } }
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadGeo = new THREE.BufferGeometry(); quadGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); quadGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

export const QUALITY = { low: { ratio: 0.75, msaa: 0, refl: 0, haze: 0, shadow: 1024, lf: 5, steps: 8 }, medium: { ratio: 1, msaa: 2, refl: 0.4, haze: 8, shadow: 1536, lf: 7, steps: 11 }, high: { ratio: 1.5, msaa: 4, refl: 0.6, haze: 14, shadow: 2048, lf: 9, steps: 14 } };

export class Gfx {
  constructor(canvas, quality = 'high') {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.autoClear = true; r.info.autoReset = false;
    this.canvas = canvas; this.scene = new THREE.Scene(); this.fx = new THREE.Scene(); this.fx.matrixWorldAutoUpdate = true; this.cam = new THREE.PerspectiveCamera(30, 1, 1, 220); this.vcam = new THREE.PerspectiveCamera(); this.quad = new THREE.Mesh(quadGeo); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.key = new THREE.DirectionalLight(0xffffff, 1); this.key.castShadow = true; this.scene.add(this.key, this.key.target); this.lights = []; this.drops = []; this.shocks = []; this.scale = 1; this.frame = 0; this.exposure = 1; this.kick = 0; this.sat = 1; this.fadeTo = 0; this.focus = V3(9, 0, 7);
    S.tNoise.value = noiseTex(); this.q = QUALITY[quality]; this.#passes(); this.setQuality(quality); addEventListener('resize', () => this.resize());
  }
  setQuality(k) { this.q = QUALITY[k] || QUALITY.high; const s = this.key.shadow; s.mapSize.set(this.q.shadow, this.q.shadow); s.map?.dispose(); s.map = null; S.refl.value = this.q.refl ? 1 : 0; this.scale = 1; this.resize(); if (this.W) this.setWorld(this.W, this.H); }

  setWorld(W, Hh) {
    this.W = W; this.H = Hh; const w = W + PAD * 2, h = Hh + PAD * 2, k = this.q.lf; S.lfSize.value.set(w, h); S.lfMin.value.set(-PAD - 0.5, -PAD - 0.5); S.arena.value.set(W, Hh); for (const t of [...(this.lf || []), ...(this.wv || []), this.occ, this.mark, this.tile]) t?.dispose();
    const o = { type: H, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.lf = [0, 1].map(() => new THREE.WebGLRenderTarget(w * k, h * k, { ...o, count: 2 })); this.wv = [0, 1].map(() => new THREE.WebGLRenderTarget(w * 12, h * 12, o));
    this.occ = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h); this.occ.magFilter = this.occ.minFilter = THREE.LinearFilter; S.tOcc.value = this.occ; this.occW = w; this.occH = h;
    this.mk = 10; this.mark = new THREE.DataTexture(new Uint8Array(W * Hh * this.mk * this.mk * 4), W * this.mk, Hh * this.mk); this.mark.magFilter = this.mark.minFilter = THREE.LinearFilter; S.tMark.value = this.mark; this.heat = new Float32Array(W * Hh * this.mk * this.mk); this.scor = new Float32Array(this.heat.length); this.frost = new Float32Array(this.heat.length); this.markT = 0;
    this.tile = new THREE.DataTexture(new Uint8Array(W * Hh * 4), W, Hh); S.tTile.value = this.tile;
    const c = this.key.shadow.camera, e = Math.max(W, Hh) * 0.62 + 2; c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 1; c.far = 60; c.updateProjectionMatrix(); this.key.target.position.set((W - 1) / 2, 0, (Hh - 1) / 2);
  }
  setTiles(floor) { for (let i = 0; i < floor.length; i++) { this.tile.image.data[i * 4] = floor[i]; this.tile.image.data[i * 4 + 1] = 0; } this.tile.needsUpdate = true; }
  setOcc(occ, blocks) { const d = this.occ.image.data; d.fill(0); for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) { const rim = !x || !y || x === this.W - 1 || y === this.H - 1; d[((y + PAD) * this.occW + x + PAD) * 4] = rim ? 60 : Math.round(255 * blocks(occ[y * this.W + x])); } // lamps shine over the low outer wall
    this.occ.needsUpdate = true; }
  // heat, soot and frost left on the floor
  burn(x, z, r, heat, soot, frost = 0) { const k = this.mk, W = this.W * k, HH = this.H * k, cx = (x + 0.5) * k, cy = (z + 0.5) * k, R = r * k; for (let b = Math.max(0, Math.floor(cy - R)); b < Math.min(HH, cy + R); b++) for (let a = Math.max(0, Math.floor(cx - R)); a < Math.min(W, cx + R); a++) { const d = 1 - Math.hypot(a + 0.5 - cx, b + 0.5 - cy) / R; if (d <= 0) continue; const i = b * W + a, e = Math.min(1, d * 1.8); this.heat[i] = Math.max(this.heat[i], heat * e); this.scor[i] = Math.min(1, this.scor[i] + soot * e); if (frost) { this.frost[i] = Math.max(this.frost[i], frost * e); this.heat[i] = 0; } } }
  clearMarks() { this.heat.fill(0); this.scor.fill(0); this.frost.fill(0); }
  light(x, z, r, c, i = 1, h = 0.6) { this.lights.push([x, z, r, h, c[0] * i, c[1] * i, c[2] * i, i * r]); }
  drop(x, z, r, s) { if (this.drops.length < 24) this.drops.push(V4(x, z, r, s)); }
  shock(x, y, z, p) { this.shocks.push({ p: V3(x, y, z), t: 0, k: p }); if (this.shocks.length > 6) this.shocks.shift(); }

  #passes() {
    const T = t => ({ value: t });
    this.pLight = new Pass(/* glsl */`layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; uniform vec4 uL[${MAXL}]; uniform vec4 uC[${MAXL}]; uniform int uN; uniform float fr; uniform vec2 lfMin,lfSize; uniform sampler2D tOcc,pA,pB; uniform int steps;
      float occ(vec2 p){ return texture(tOcc,(p-lfMin)/lfSize).r; }
      void main(){ vec2 p=lfMin+vUv*lfSize; vec3 a=vec3(0.); vec2 b=vec2(0.); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588,vec2(.06711056,.00583715))));
        for(int i=0;i<${MAXL};i++){ if(i>=uN) break; vec2 d=uL[i].xy-p; float r=uL[i].z,l2=dot(d,d); if(l2>r*r) continue; float l=sqrt(l2), h=uL[i].w; float at=pow(1.-l2/(r*r),2.)/(l2*1.1+h*h+.18);
          float vis=1.; bool freeS=occ(p)<.4; float sl=l/float(steps); for(int k=0;k<steps;k++){ float s=(float(k)+j)*sl; if(l-s<.62) break; float o=occ(p+d*(s/max(l,1e-3))); if(!freeS){ if(o<.4) freeS=true; continue; } vis*=exp(-max(o-.3,0.)*sl*7.5); if(vis<.02) break; }
          vec3 c=uC[i].rgb*at*vis; a+=c; b+=d/max(l,.25)*min(1.,l*2.)*dot(c,vec3(.333)); }
        vec3 q=vec3(0.); vec2 s=1.25/lfSize; for(int k=0;k<6;k++){ float an=float(k)*1.047+fr*.7; vec2 u=vUv+vec2(cos(an),sin(an))*s*(k%2==0?1.:.45); q+=texture(pA,u).rgb; } a+=q/6.*.3*(1.-occ(p)*.6);
        vec3 pa=texture(pA,vUv).rgb; vec2 pb=texture(pB,vUv).rg; oA=vec4(mix(pa,min(a,vec3(60.)),.55),1.); oB=vec4(mix(pb,b,.55),0.,1.); }`,
      { uL: T(Array.from({ length: MAXL }, () => V4())), uC: T(Array.from({ length: MAXL }, () => V4())), uN: T(0), fr: T(0), pA: T(null), pB: T(null), steps: T(14), lfMin: S.lfMin, lfSize: S.lfSize, tOcc: S.tOcc }, { glslVersion: THREE.GLSL3, vertexShader: NV.replace('varying', 'out') }); this.pLight.m.fragmentShader = this.pLight.m.fragmentShader.replace('varying vec2 vUv', 'in vec2 vUv');
    this.pWave = new Pass(/* glsl */`uniform sampler2D tP,tOcc; uniform vec2 px,lfMin,lfSize; uniform vec4 dr[24]; uniform int nd; void main(){ vec4 c=texture2D(tP,vUv); float h=c.r,v=c.g; float av=(texture2D(tP,vUv+vec2(px.x,0.)).r+texture2D(tP,vUv-vec2(px.x,0.)).r+texture2D(tP,vUv+vec2(0.,px.y)).r+texture2D(tP,vUv-vec2(0.,px.y)).r)*.25; v+=(av-h)*1.1; v*=.982; h+=v; h*=.996; vec2 p=lfMin+vUv*lfSize; for(int i=0;i<24;i++){ if(i>=nd) break; float d=length(p-dr[i].xy)/dr[i].z; if(d<1.) h-=dr[i].w*(1.-d*d)*(1.-d*d); } h*=1.-smoothstep(.4,.9,texture2D(tOcc,vUv).r)*.6; gl_FragColor=vec4(clamp(h,-3.,3.),v,0.,1.); }`, { tP: T(null), px: T(V2()), dr: T(Array.from({ length: 24 }, () => V4())), nd: T(0), tOcc: S.tOcc, lfMin: S.lfMin, lfSize: S.lfSize });
    const VOL = `uniform mat4 iVP; uniform vec3 cp; vec3 wpos(vec2 u,float d){ vec4 p=iVP*vec4(vec3(u,d)*2.-1.,1.); return p.xyz/p.w; }`;
    this.pHaze = new Pass(/* glsl */`${LF} uniform sampler2D tDepth; ${VOL} uniform float amt,fr; uniform int steps; void main(){ float d=texture2D(tDepth,vUv).r; vec3 e=wpos(vUv,d), v=e-cp; float L=length(v); v/=L; float top=2.4; float t0=max((top-cp.y)/v.y,0.), t1=min(L,(-.02-cp.y)/v.y); if(t1<=t0){ gl_FragColor=vec4(0.); return; } float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588,vec2(.06711056,.00583715)))), st=(t1-t0)/float(steps); vec3 a=vec3(0.); for(int i=0;i<steps;i++){ vec3 p=cp+v*(t0+(float(i)+j)*st); vec2 u=lfUv(p.xz); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) continue; float n=texture2D(tNoise,p.xz*.035+vec2(time*.008,p.y*.06-time*.01)).r*texture2D(tNoise,p.xz*.11-vec2(time*.02,0.)).g; float dn=exp(-p.y*1.05)*(.25+2.6*n); a+=texture2D(tLF,u).rgb*dn*st; } gl_FragColor=vec4(min(a*amt,vec3(20.)),1.); }`, { ...S, iVP: T(new THREE.Matrix4()), cp: T(V3()), amt: T(0.05), fr: T(0), steps: T(14) });
    this.pMix = new Pass(`uniform sampler2D tA,tH; uniform vec2 hp; void main(){ vec3 c=texture2D(tA,vUv).rgb; vec3 h=(texture2D(tH,vUv+hp*vec2(1.,.5)).rgb+texture2D(tH,vUv+hp*vec2(-.5,1.)).rgb+texture2D(tH,vUv+hp*vec2(-1.,-.5)).rgb+texture2D(tH,vUv+hp*vec2(.5,-1.)).rgb)*.25; gl_FragColor=vec4(min(c,vec3(80.))+h,1.); }`, { tA: T(null), tH: T(null), hp: T(V2()) });
    this.pDown = new Pass(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; if(first>.5) c/=1.+max(c.r,max(c.g,c.b))*.12; return c; } void main(){ vec3 c=s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.0625; if(first>.5) c=max(c-.7,0.); gl_FragColor=vec4(c,1.); }`, { t: T(null), px: T(V2()), first: T(0) });
    this.pUp = new Pass(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(t,vUv).rgb*.25; for(int i=0;i<4;i++){ vec2 o=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.); c+=texture2D(t,vUv+o*px).rgb*.125+texture2D(t,vUv+(o+o.yx*vec2(1.,-1.))*px).rgb*.0625; } gl_FragColor=vec4(c*k,1.); }`, { t: T(null), px: T(V2()), k: T(1) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.pFinal = new Pass(/* glsl */`uniform sampler2D tA,tB,tNoise; uniform vec4 sh[6]; uniform float asp,time,expo,sat,kick,dark; uniform vec3 lift,gain; uniform vec2 res;
      vec3 aces(vec3 x){ x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.); }
      void main(){ vec2 u=vUv, off=vec2(0.); for(int i=0;i<6;i++){ if(sh[i].w<=0.) continue; vec2 d=(u-sh[i].xy)*vec2(asp,1.); float l=length(d), w=.018+sh[i].z*.12, k=(l-sh[i].z)/w; off-=d/max(l,1e-4)/vec2(asp,1.)*exp(-k*k)*sh[i].w; } u+=off; vec2 c=u-.5; float ca=dot(c,c)*.0016+length(off)*.2+kick*.0012; vec2 cd=c*ca*2.;
        vec3 a=vec3(texture2D(tA,u-cd).r,texture2D(tA,u).g,texture2D(tA,u+cd).b), b=texture2D(tB,u).rgb; a+=b*.16; a*=expo*1.25; float l=dot(a,vec3(.2126,.7152,.0722)); a=max(mix(vec3(l),a,sat),0.); a=a*gain+lift*(1.-min(l*3.,1.)); a=aces(a*1.05); a=pow(a,vec3(1./2.2)); vec2 q=vUv-.5; a*=1.-dot(q,q)*.62; a*=1.-dark; a+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022; gl_FragColor=vec4(a,1.); }`, { tA: T(null), tB: T(null), tNoise: S.tNoise, sh: T(Array.from({ length: 6 }, () => V4())), asp: T(1), time: S.time, expo: T(1), sat: T(1), kick: T(0), dark: T(0), lift: T(V3()), gain: T(V3(1, 1, 1)), res: S.res });
  }
  resize() {
    const w = innerWidth || 1, h = innerHeight || 1, pr = Math.min(devicePixelRatio || 1, this.q.ratio) * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); const W = this.cw = Math.max(2, Math.floor(w * pr)), HH = this.ch = Math.max(2, Math.floor(h * pr)); S.res.value.set(W, HH); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    for (const t of this.rts || []) { t.depthTexture?.dispose(); t.dispose(); } const mk = (s, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, Math.floor(W * s)), Math.max(2, Math.floor(HH * s)), { type: H, depthBuffer: false, ...o });
    this.rA = mk(1, { depthBuffer: true, samples: this.q.msaa, depthTexture: new THREE.DepthTexture(W, HH, THREE.UnsignedIntType) }); this.rB = mk(1); this.rH = mk(0.5); this.rR = this.q.refl ? mk(this.q.refl, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null; this.bl = [0.5, 0.25, 0.125, 0.0625, 0.03125, 0.015625].map(s => mk(s)); this.rts = [this.rA, this.rB, this.rH, ...this.bl, ...(this.rR ? [this.rR] : [])]; S.tDepth.value = this.rA.depthTexture; S.tRefl.value = this.rR?.texture || S.tNoise.value;
  }
  run(p, target) { this.quad.material = p.m; this.r.setRenderTarget(target); this.r.render(this.qs, quadCam); }

  // Mirror the camera in the plane y = 0.
  #mirror() {
    const c = this.cam, v = this.vcam; v.position.set(c.position.x, -c.position.y, c.position.z); const d = V3(); c.getWorldDirection(d); const up = V3(0, 1, 0).applyQuaternion(c.quaternion); v.up.set(up.x, -up.y, up.z); v.lookAt(v.position.x + d.x, v.position.y - d.y, v.position.z + d.z); v.near = c.near; v.far = c.far; v.updateMatrixWorld(); v.projectionMatrix.copy(c.projectionMatrix);
    S.rMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane(V3(0, 1, 0), 0).applyMatrix4(v.matrixWorldInverse), cp = V4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = v.projectionMatrix.elements, q = V4((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
  }
  render(dt) {
    const r = this.r; if (!this.W) return; this.frame++; S.time.value += dt; r.info.reset(); const fr = this.frame % 64; this.kick *= Math.exp(-dt * 5);
    // floor marks cool down
    if ((this.markT -= dt) <= 0) { const k = 1 / 30, d = this.mark.image.data, c = Math.exp(-k * 1.25), f = Math.exp(-k * 0.5); this.markT = k; for (let i = 0, n = this.heat.length; i < n; i++) { this.heat[i] = this.heat[i] > 0.004 ? this.heat[i] * c - 0.001 : 0; this.scor[i] *= 0.9997; this.frost[i] = this.frost[i] > 0.004 ? this.frost[i] * f : 0; d[i * 4] = this.scor[i] * 255; d[i * 4 + 1] = Math.max(0, this.heat[i]) * 255; d[i * 4 + 2] = this.frost[i] * 255; } this.mark.needsUpdate = true; }
    // lights
    const L = this.lights.sort((a, b) => b[7] - a[7]).slice(0, MAXL), u = this.pLight.u; L.forEach((l, i) => { u.uL.value[i].set(l[0], l[1], l[2], l[3]); u.uC.value[i].set(l[4], l[5], l[6], 0); }); u.uN.value = L.length; u.fr.value = fr; u.steps.value = this.q.steps; u.pA.value = this.lf[0].textures[0]; u.pB.value = this.lf[0].textures[1]; this.run(this.pLight, this.lf[1]); this.lf.reverse(); S.tLF.value = this.lf[0].textures[0]; S.tLD.value = this.lf[0].textures[1]; this.lights = [];
    // ripples
    if (S.wet.value > 0.01) { const w = this.pWave.u; this.drops.forEach((d, i) => w.dr.value[i].copy(d)); w.nd.value = this.drops.length; w.px.value.set(1 / this.wv[0].width, 1 / this.wv[0].height); const n = dt > 0.024 ? 2 : 1; for (let i = 0; i < n; i++) { w.tP.value = this.wv[0].texture; this.run(this.pWave, this.wv[1]); this.wv.reverse(); w.nd.value = 0; } S.tWave.value = this.wv[0].texture; } else S.tWave.value = this.wv[0].texture; this.drops = [];
    this.cam.updateMatrixWorld(); r.shadowMap.needsUpdate = true;
    if (this.rR) { this.#mirror(); for (const o of this.noMirror || []) o.visible = false; S.soft.value = 0; r.setRenderTarget(this.rR); r.setClearColor(0, 1); r.render(this.scene, this.vcam); r.autoClear = false; r.render(this.fx, this.vcam); r.autoClear = true; S.soft.value = 1; for (const o of this.noMirror || []) o.visible = true; }
    const f = S.fogC.value; r.setClearColor(new THREE.Color(f.x, f.y, f.z), 1); r.setRenderTarget(this.rA); r.render(this.scene, this.cam);
    if (this.q.haze) { const h = this.pHaze.u; h.iVP.value.multiplyMatrices(this.cam.matrixWorld, this.cam.projectionMatrixInverse); h.cp.value.copy(this.cam.position); h.fr.value = fr; h.steps.value = this.q.haze; this.run(this.pHaze, this.rH); } else { r.setRenderTarget(this.rH); r.setClearColor(0, 1); r.clear(); }
    this.pMix.u.tA.value = this.rA.texture; this.pMix.u.tH.value = this.rH.texture; this.pMix.u.hp.value.set(1 / this.rH.width, 1 / this.rH.height); this.run(this.pMix, this.rB); r.autoClear = false; r.setRenderTarget(this.rB); r.render(this.fx, this.cam);
    const b = this.pDown.u; let src = this.rB; this.bl.forEach((t, i) => { b.t.value = src.texture; b.px.value.set(1 / src.width, 1 / src.height); b.first.value = i ? 0 : 1; this.run(this.pDown, t); src = t; }); for (let i = this.bl.length - 1; i > 0; i--) { const v = this.pUp.u; v.t.value = this.bl[i].texture; v.px.value.set(1.2 / this.bl[i].width, 1.2 / this.bl[i].height); v.k.value = 0.95; this.run(this.pUp, this.bl[i - 1]); }
    const e = this.pFinal.u, q = V3(); this.shocks = this.shocks.filter(s => (s.t += dt) < 0.55); e.sh.value.forEach((s, i) => { const k = this.shocks[i]; if (!k) return s.set(0, 0, 0, 0); q.copy(k.p).project(this.cam); const a = k.t / 0.55; s.set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5, (0.02 + 0.3 * Math.sqrt(a)) * k.k, 0.02 * (1 - a) * (1 - a) * k.k); }); e.tA.value = this.rB.texture; e.tB.value = this.bl[0].texture; e.asp.value = this.cam.aspect; e.expo.value = this.exposure; e.sat.value = this.sat; e.kick.value = this.kick; e.dark.value = this.fadeTo; this.run(this.pFinal, null); r.autoClear = true;
  }
  // Drop the resolution when frames take too long, and raise it again when there is room.
  adapt(ms) {
    this.ms = lerp(this.ms ?? 16, clamp(ms, 1, 100), 0.05); if ((this.adT = (this.adT || 0) + 1) < 90) return; const set = v => { this.scale = clamp(v, 0.5, 1); this.adT = 0; this.resize(); };
    if (this.ms > 21) {
      if (this.tried && this.ms > this.tried * 0.93) { this.tried = 0; if (this.scale < 1) set(1); this.adT = -1800; return; } // fewer pixels did not help, so the limit is elsewhere
      if (this.raised) { this.raised = false; this.hold = Math.min(16, (this.hold || 1) * 2); } if (this.scale > 0.5) { this.tried = this.ms; set(this.scale - 0.14); } else this.tried = 0;
    } else { this.tried = 0; if (this.ms < 17.6 && this.scale < 1 && this.adT > 300 * (this.hold || 1)) { this.raised = true; set(this.scale + 0.1); } }
  }
}

export function tileNoise(n, cells, seed) { // smooth noise that wraps, n x n values 0..1
  const g = new Float32Array(cells * cells); let a = seed * 9301 + 49297; for (let i = 0; i < g.length; i++) { a = (a * 1103515245 + 12345) & 0x7fffffff; g[i] = (a >> 8 & 0xffff) / 65535; } const o = new Float32Array(n * n), f = t => t * t * (3 - 2 * t); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n) * cells, v = (y / n) * cells, i = Math.floor(u), j = Math.floor(v), s = f(u - i), t = f(v - j), i1 = (i + 1) % cells, j1 = (j + 1) % cells; o[y * n + x] = lerp(lerp(g[j * cells + i], g[j * cells + i1], s), lerp(g[j1 * cells + i], g[j1 * cells + i1], s), t); } return o;
}
export const fbm = (n, cells, seed, oct = 5) => { const o = new Float32Array(n * n); let a = 0.5, s = 0; for (let k = 0; k < oct && cells < n; k++, cells *= 2, a *= 0.55) { const t = tileNoise(n, cells, seed + k * 17); s += a; for (let i = 0; i < o.length; i++) o[i] += t[i] * a; } for (let i = 0; i < o.length; i++) o[i] /= s; return o; };
function noiseTex() { const n = 256, a = fbm(n, 4, 1), b = fbm(n, 5, 2), c = fbm(n, 24, 3, 3), d = new Uint8Array(n * n * 4), st = v => clamp((v - 0.5) * 1.9 + 0.5, 0, 1); for (let i = 0; i < n * n; i++) { d[i * 4] = st(a[i]) * 255; d[i * 4 + 1] = st(b[i]) * 255; d[i * 4 + 2] = st(c[i]) * 255; d[i * 4 + 3] = Math.random() * 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
