// Renderer in the manner of a printed poster.
// shadow map -> geometry (flat ink colours, light, normals, depth) -> contact shading -> print pass (halftone, cut-paper edges, sky)
// -> effects -> glow, itself drawn as halftone -> press pass (shock waves, misregistration, paper)
import * as THREE from 'three';
import { clamp, lerp } from './util.js';
import { rgb } from './build.js';

THREE.ColorManagement.enabled = false;
const v2 = (x = 0, y = 0) => new THREE.Vector2(x, y), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v4 = (...a) => new THREE.Vector4(...a), HF = THREE.HalfFloatType;
export const MAXL = 14;
export const THEMES = {
  day: { paper: '#ece2cb', ink: '#1b1918', sky: '#e8dcc0', sky2: '#d8c7a2', sun: '#f6efdd', shape: '#1b1918', far: '#dccfb2', red: '#d62b1d', blue: '#1b5790', wall: '#cbbd9d', wall2: '#a99b7e', dark: '#33302c', accent: '#d99a22', shade: '#6d5a5a', light: [-0.5, 0.95, 0.75], fog: 0.042, rays: 1, weather: 'sheet' },
  dusk: { paper: '#ece2cb', ink: '#191a1c', sky: '#8fa8a2', sky2: '#6f8c88', sun: '#efe3c4', shape: '#e6d9ba', far: '#8aa19b', red: '#d8301f', blue: '#143f6b', wall: '#d9ceb4', wall2: '#a8a48f', dark: '#2b2f31', accent: '#e0a52b', shade: '#4d5a64', light: [0.65, 0.8, 0.7], fog: 0.045, rays: 1, weather: 'dust' },
  night: { paper: '#e9dfc8', ink: '#0f1116', sky: '#171a22', sky2: '#262b38', sun: '#e9dfc8', shape: '#30384a', far: '#232836', red: '#e63a28', blue: '#4b9bd6', wall: '#5b6272', wall2: '#434959', dark: '#1f232d', accent: '#e2ab35', shade: '#2a2e42', light: [-0.45, 0.9, 0.8], fog: 0.036, rays: 0.5, weather: 'snow' },
};
export const col3 = c => v3(...rgb(c));
export const S = { time: { value: 0 }, res: { value: v2(1, 1) }, tG: { value: null }, tN: { value: null }, tPaper: { value: null }, tSh: { value: null }, shM: { value: new THREE.Matrix4() }, lDir: { value: v3(0, 1, 0) }, fogC: { value: v3() }, fogD: { value: 0.01 }, uL: { value: Array.from({ length: MAXL }, () => v4()) }, uLC: { value: Array.from({ length: MAXL }, () => v4()) }, nL: { value: 0 }, dotPx: { value: 6 }, off: { value: v2() }, paper: { value: v3(1, 1, 1) }, ink: { value: v3() }, shade: { value: v3() } };

const HALF = /* glsl */`
uniform float time,dotPx; uniform vec2 off,res; uniform sampler2D tPaper; uniform vec3 paper,ink,shade;
// 0 in the middle of a printed dot, 1 between four dots
float screenDot(vec2 p,float ang,float cell){ float s=sin(ang),c=cos(ang); vec2 q=mat2(c,-s,s,c)*p/cell; vec2 f=fract(q)-.5; return length(f)*1.4142; }
float cover(float d,float k,float px){ float r=k*1.12; return clamp((r-d)/px+.5,0.,1.); }`;

// Ink material. Vertex colours carry the paint; aMat = glow, team tint, texture.
export function inkMat(o = {}) {
  const u = { tint: { value: o.tint || v3(1, 0, 0) }, flash: { value: 0 }, cut: { value: o.cut ? 1 : 0 }, glowK: { value: 1 }, fade: { value: 0 }, map: { value: o.map || null }, over: { value: v4(0, 0, 0, 0) } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: o.side ?? THREE.FrontSide, defines: { ...(o.map ? { MAP: 1 } : {}), ...(o.inst ? { ITINT: 1 } : {}), MAXL }, uniforms: { ...S, ...u },
    vertexShader: /* glsl */`in vec3 color; in vec4 aMat; out vec3 vC,vW,vN,vO,vON; out vec4 vM; out vec2 vU; out float vD;
#ifdef ITINT
in vec4 iCol; out vec4 vI;
#endif
void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
#ifdef ITINT
vI=iCol;
#endif
vO=position; vON=normal; vC=color; vM=aMat; vU=uv; vec4 w=modelMatrix*p; vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); vec4 e=viewMatrix*w; vD=-e.z; gl_Position=projectionMatrix*e; }`,
    fragmentShader: /* glsl */`precision highp float; precision highp sampler2DShadow; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; in vec3 vC,vW,vN,vO,vON; in vec4 vM; in vec2 vU; in float vD;
uniform vec3 tint,lDir,fogC; uniform float flash,cut,glowK,fogD,fade; uniform int nL; uniform vec4 uL[MAXL],uLC[MAXL],over; uniform sampler2DShadow tSh; uniform mat4 shM; uniform sampler2D map;
#ifdef ITINT
in vec4 vI;
#endif
float sh(vec3 p,float nl){ vec4 q=shM*vec4(p+vN*.06,1.); vec3 c=q.xyz*.5+.5; if(c.x<.002||c.x>.998||c.y<.002||c.y>.998||c.z>1.) return 1.; float s=0.; const float t=1./2048.; c.z-=.0009; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)-.5; s+=texture(tSh,vec3(c.xy+d*t*1.3,c.z)); } return s*.25; }
void main(){
  if(fade>0.&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))<fade) discard;
  vec3 a=mix(vC,tint,vM.y); float glow=vM.x*glowK;
#ifdef ITINT
  a=mix(vC*vI.rgb,vI.rgb,vM.y); glow=max(glow,vI.a);
#endif
#ifdef MAP
  vec4 t=texture(map,vU); if(t.a<.5) discard; a=t.rgb;
#endif
  vec3 n=normalize(vN); vec3 g=abs(vON); vec2 q=g.y>.6?vO.xz:g.x>.6?vO.zy:vO.xy; int tx=int(vM.z+.5);
  if(tx==1){ float s=fract((q.x+q.y)*1.4); a*=mix(1.,.84,step(.5,s)); } else if(tx==2){ vec2 f=fract(q*1.6)-.5; a*=mix(1.,.8,step(length(f),.2)); } else if(tx==3){ float s=fract(q.y*1.15); a*=mix(1.,.72,step(s,.07)); a*=.95+.05*step(.5,fract(floor(q.y*1.15)*.37)); } else if(tx==4){ vec2 c=abs(fract(q*.5)-.5); a*=mix(1.,.74,step(.47,max(c.x,c.y))); vec2 r=abs(c-.42); a*=mix(1.,.6,step(length(r),.035)); } else if(tx==5){ float s=fract((q.x+q.y)*.55); a=mix(a,vec3(.09),step(.5,s)); }
  float nl=dot(n,lDir), key=clamp(nl*1.25+.08,0.,1.); if(key>0.) key*=sh(vW,nl); float L=key*.86+.14+.12*n.y+.08*n.z;
  vec3 add=vec3(0.); for(int i=0;i<nL;i++){ vec3 d=uL[i].xyz-vW; float l=length(d), k=max(0.,1.-l/uL[i].w); k*=k*(.35+.65*max(0.,dot(n,d/max(l,.01))))*uLC[i].w; L+=k*.7; add+=uLC[i].rgb*k; }
  a=mix(a,a*.6+add,clamp(max(add.r,max(add.g,add.b)),0.,.75));
  float f=.88*(1.-exp(-max(vD-44.5,0.)*fogD)); a=mix(a,fogC,f); L=mix(L,.72,f*.75); a=mix(a,over.rgb,over.a); a=mix(a,vec3(1.,.97,.9),flash); L=max(L,flash);
  o0=vec4(a,clamp(L,0.,1.)); vec3 vn=mat3(viewMatrix)*n; o1=vec4(vn.xy,vD,max(glow,flash*.4)*.9+cut*2.);
}` }); m.u = u; return m;
}

const TRI = new THREE.BufferGeometry(); TRI.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const pass = (frag, u = {}, extra = {}) => { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { ...S, ...u }, vertexShader: 'in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; in vec2 vUv; out vec4 o;\n' + frag, ...extra }); m.u = m.uniforms; return m; };

const AO = /* glsl */`uniform sampler2D tG,tN; uniform vec2 res; uniform vec4 pj; uniform float rad;
vec3 vp(vec2 uv,float d){ return vec3((uv*2.-1.)*pj.xy*d,-d); }
void main(){ vec4 g=texture(tN,vUv); float d=g.z; if(d<=0.||d>150.){ o=vec4(1.); return; } vec3 p=vp(vUv,d),n=vec3(g.xy,sqrt(max(0.,1.-dot(g.xy,g.xy)))); float a0=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283, s=0.; for(int i=0;i<12;i++){ float a=a0+float(i)*2.3999, r=sqrt((float(i)+.5)/12.)*rad/d; vec2 u=vUv+vec2(cos(a),sin(a))*r*vec2(1./pj.x,1./pj.y)*.5; float e=texture(tN,u).z; if(e<=0.) continue; vec3 v=vp(u,e)-p; float l=length(v); s+=max(0.,dot(n,v/max(l,1e-3))-.12)*smoothstep(rad*1.6,rad*.3,l); } o=vec4(clamp(1.-s/12.*2.3,0.,1.)); }`;

const PRINT = /* glsl */`uniform sampler2D tG,tN,tA; uniform vec3 sky,sky2,sun,shape,redC,blueC,fogC; uniform vec4 skyP; uniform float lead,raysK,asp,studio; ${HALF}
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
float side(vec2 p,vec2 a,vec2 b){ return (b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x); }
// Large flat shapes: a red wedge and a ring press against each other and move with the state of the match.
vec3 heaven(vec2 uv,float px){
  vec2 p=(uv-.5)*vec2(asp,1.); vec2 w=p+skyP.xy*.55; vec3 c=sky; float grad=clamp(.62-uv.y*.9,0.,1.); float d=screenDot(gl_FragCoord.xy+off*.25,.6,dotPx*1.5); c=mix(c,sky2,cover(d,grad*.95,.12));
  vec2 sp=vec2(.12,.16)+skyP.xy*.4; vec2 q=p+sp-vec2(.1,.22); float a=atan(q.y,q.x)+time*.012, r=length(q); float ray=step(.5,fract(a*18./6.2832)); c=mix(c,mix(c,sun,.42),ray*smoothstep(1.35,.12,r)*raysK*.8); c=mix(c,sun,smoothstep(px,-px,r-.15)); c=mix(c,shape,smoothstep(px,-px,abs(r-.19)-.0035));
  float x=lead*.42; vec2 e=w-vec2(x,0.); vec2 tip=vec2(.10,-.03), t1=vec2(-1.6,.62), t2=vec2(-1.6,-.44);
  float ring=length(e-vec2(.52,.02)); c=mix(c,blueC,smoothstep(px,-px,ring-.36)*.92); c=mix(c,mix(blueC,sky,.72),smoothstep(px,-px,abs(ring-.27)-.016)*.55);
  float in1=min(side(e,t2,tip),min(side(e,tip,t1),1.)); c=mix(c,redC,smoothstep(-px,px,in1)*.95);
  float ln=min(seg(e,vec2(-.7,-.5),vec2(.75,.34)),seg(e,vec2(-.52,-.56),vec2(.93,.28))); c=mix(c,shape,smoothstep(px,-px,ln-.0028)*.8); c=mix(c,shape,smoothstep(px,-px,max(abs(e.x*.86-e.y*.5+.38)-.045,abs(e.y*.86+e.x*.5-.02)-.42))*.9); return c; }
void main(){
  vec4 g=texture(tG,vUv),n=texture(tN,vUv); vec2 px=1./res; float d=n.z; vec3 c; float glow=0.; vec2 hp=gl_FragCoord.xy+off;
  if(d<=0.){ c=studio>.5?sky:heaven(vUv,1.5*px.y); if(studio>.5){ float k=clamp(.55-vUv.y*.8,0.,1.); c=mix(c,sky2,cover(screenDot(hp,.6,dotPx*1.4),k,.12)); } }
  else {
    float ao=(texture(tA,vUv+px*vec2(1.,1.)).r+texture(tA,vUv+px*vec2(-1.,1.)).r+texture(tA,vUv+px*vec2(1.,-1.)).r+texture(tA,vUv+px*vec2(-1.,-1.)).r)*.25; float cutF=step(1.2,n.w); glow=clamp((n.w-cutF*2.)/.9,0.,1.);
    float L=g.a*mix(.45,1.,ao); L=max(L,glow); vec3 a=g.rgb; vec3 lit=a*1.04+.02, dk=a*mix(shade*1.25,vec3(1.),.12)*.92; float lum=dot(a,vec3(.3,.6,.1)); dk=mix(dk,a*.55+shade*.10,smoothstep(.3,.08,lum));
    float k=1.-smoothstep(.24,.66,L); float cell=dotPx*(d>70.?.8:1.); c=mix(lit,dk,cover(screenDot(hp,.785,cell),k,1.6/cell)); if(k>.97) c=mix(c,c*.86,step(.62,fract((hp.x-hp.y)/(cell*1.1)))*.55); c=mix(c,lit*1.05+.05,smoothstep(.93,1.,L)*.5*(1.-glow));
    // ink sits thicker on creases
    vec2 e=px*1.1; vec4 nx=texture(tN,vUv+vec2(e.x,0.)),ny=texture(tN,vUv+vec2(0.,e.y)); if(nx.z>0.&&ny.z>0.&&d<80.){ float dz=max(abs(nx.z-d),abs(ny.z-d)); float en=length(nx.xy-n.xy)+length(ny.xy-n.xy); c=mix(c,c*.72+paper*.10,smoothstep(.35,.9,en)*.5*step(dz,.5)); }
  }
  // figures are cut out: a paper edge around them
  if(n.w<1.2){ float m=0.; float w=res.y/1080.*2.6; for(int i=0;i<8;i++){ float a=float(i)*.7854; vec4 s=texture(tN,vUv+vec2(cos(a),sin(a))*px*w); if(s.w>1.2&&(d<=0.||s.z<d+.3)) m=1.; } c=mix(c,paper,m*.95); }
  o=vec4(c,glow);
}`;
const GLOW0 = /* glsl */`uniform sampler2D t; void main(){ vec4 a=texture(t,vUv); o=vec4(a.rgb*a.a*a.a,1.); }`;
const DOWN = /* glsl */`uniform sampler2D t; uniform vec2 px; void main(){ vec3 s=texture(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; s+=texture(t,vUv+d*px).rgb*2.; } s+=texture(t,vUv+vec2(px.x*2.,0.)).rgb+texture(t,vUv-vec2(px.x*2.,0.)).rgb+texture(t,vUv+vec2(0.,px.y*2.)).rgb+texture(t,vUv-vec2(0.,px.y*2.)).rgb; o=vec4(s/16.,1.); }`;
const UP = /* glsl */`uniform sampler2D t; uniform vec2 px; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; s+=texture(t,vUv+d*px).rgb; } o=vec4(s*.25,1.); }`;
const PRESS = /* glsl */`uniform sampler2D tB,tGlow; uniform vec4 shock[6]; uniform float asp,kick,dark,hurt,grey; uniform vec3 hurtC; ${HALF}
void main(){
  vec2 uv=vUv; for(int i=0;i<6;i++){ vec4 s=shock[i]; if(s.w<=0.) continue; vec2 d=(uv-s.xy)*vec2(asp,1.); float l=length(d), k=smoothstep(.05,0.,abs(l-s.z)); uv-=normalize(d+1e-5)/vec2(asp,1.)*k*s.w; }
  // red plate slightly out of register, more so on impact
  vec2 r=(uv-.5)*(.0009+kick*.007)+vec2(.35,-.25)/res; vec3 c=vec3(texture(tB,uv+r).r,texture(tB,uv).g,texture(tB,uv-r*.6).b);
  vec3 g=texture(tGlow,uv).rgb; float gl=max(g.r,max(g.g,g.b)); vec2 hp=gl_FragCoord.xy+off; float cell=dotPx*1.15; float k=cover(screenDot(hp,.26,cell),clamp(sqrt(gl)*1.15,0.,1.05),1.6/cell); vec3 gc=g/max(gl,1e-3); c=mix(c,mix(c,gc,.88),k*smoothstep(.015,.12,gl)); c+=g*.22;
  float gr=dot(c,vec3(.3,.59,.11)); c=mix(c,mix(ink,paper,smoothstep(.1,.85,gr)),grey);
  vec2 q=(vUv-.5)*vec2(asp,1.); float v=length(q); c=mix(c,hurtC,cover(screenDot(hp,1.1,cell*1.6),clamp((v-.62)*2.2,0.,1.)*hurt,.1)*.9);
  // paper: fibres, grain and missing ink
  vec4 pn=texture(tPaper,(gl_FragCoord.xy+off*.5)/512./max(1.,res.y/1080.)); float f=pn.r*.6+pn.g*.4; float lum=dot(c,vec3(.33)); c*=.93+.12*f; c=mix(c,paper,smoothstep(.70,.95,pn.b)*(.05+.13*(1.-lum))); c+=(pn.a-.5)*.035; c*=1.-.24*smoothstep(.55,1.15,v); c=mix(c,ink,dark); o=vec4(c,1.);
}`;

export class Gfx {
  constructor(canvas, quality = 'high') {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.autoClear = false; this.r.info.autoReset = false; this.scale = 1; this.cam = new THREE.PerspectiveCamera(28, 1, 8, 420); this.sun = new THREE.OrthographicCamera(-32, 32, 24, -24, 1, 140); this.full = new THREE.Mesh(TRI); this.full.frustumCulled = false; this.fcam = new THREE.Camera(); this.fsc = new THREE.Scene(); this.fsc.add(this.full); this.lights = []; this.shocks = []; this.kick = 0; this.dark = 0; this.hurt = 0; this.grey = 0; this.lead = 0; this.studio = false;
    this.shadow = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) }); this.shadow.depthTexture.compareFunction = THREE.LessEqualCompare; this.shadow.depthTexture.minFilter = this.shadow.depthTexture.magFilter = THREE.LinearFilter; S.tSh.value = this.shadow.depthTexture; this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    this.pAO = pass(AO, { pj: { value: v4(1, 1, 0, 0) }, rad: { value: 1.5 } }); this.pPrint = pass(PRINT, { tA: { value: null }, sky: { value: v3() }, sky2: { value: v3() }, sun: { value: v3() }, shape: { value: v3() }, redC: { value: v3() }, blueC: { value: v3() }, skyP: { value: v4() }, lead: { value: 0 }, raysK: { value: 1 }, asp: { value: 1 }, studio: { value: 0 } }); this.pG0 = pass(GLOW0, { t: { value: null } }); this.pDown = pass(DOWN, { t: { value: null }, px: { value: v2() } }); this.pUp = pass(UP, { t: { value: null }, px: { value: v2() } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
    this.pPress = pass(PRESS, { tB: { value: null }, tGlow: { value: null }, shock: { value: Array.from({ length: 6 }, () => v4()) }, asp: { value: 1 }, kick: { value: 0 }, dark: { value: 0 }, hurt: { value: 0 }, grey: { value: 0 }, hurtC: { value: v3() } });
    S.tPaper.value = paperTexture(); this.quality(quality); this.theme('day'); addEventListener('resize', () => this.resize());
  }
  quality(q) { this.q = { low: { msaa: 0, ao: false, max: 0.75 }, medium: { msaa: 2, ao: true, max: 1 }, high: { msaa: 4, ao: true, max: 1 } }[q] || { msaa: 4, ao: true, max: 1 }; this.scale = this.q.max; this.size = ''; this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2) * this.scale, W = Math.max(320, Math.round(w * dpr)), H = Math.max(200, Math.round(h * dpr)), key = W + 'x' + H + this.q.msaa; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (key === this.size) return; this.size = key; this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    for (const t of [this.rG, this.rA, this.rB, ...(this.bl || [])]) t?.dispose(); const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rG = new THREE.WebGLRenderTarget(W, H, { count: 2, samples: this.q.msaa, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.rG.textures[1].type = HF; this.rA = new THREE.WebGLRenderTarget(W >> 1, H >> 1, o); this.rB = new THREE.WebGLRenderTarget(W, H, o); this.bl = [2, 3, 4, 5].map(s => new THREE.WebGLRenderTarget(Math.max(2, W >> s), Math.max(2, H >> s), { ...o, type: HF })); S.res.value.set(W, H); S.tG.value = this.rG.textures[0]; S.tN.value = this.rG.textures[1]; S.dotPx.value = Math.max(3.2, (H / 1080) * 6.2);
  }
  theme(k) { const t = (this.th = THEMES[k]); const p = this.pPrint.u; S.paper.value.copy(col3(t.paper)); S.ink.value.copy(col3(t.ink)); S.shade.value.copy(col3(t.shade)); S.fogC.value.copy(col3(t.far)); S.fogD.value = t.fog; S.lDir.value.set(...t.light).normalize(); for (const [a, b] of [['sky', 'sky'], ['sky2', 'sky2'], ['sun', 'sun'], ['shape', 'shape'], ['redC', 'red'], ['blueC', 'blue']]) p[a].value.copy(col3(t[b])); p.raysK.value = t.rays; this.pPress.u.hurtC.value.copy(col3(t.red)); }
  light(x, y, z, r, c, i) { this.lights.push([x, y, z, r, ...(typeof c === 'string' ? rgb(c) : c), i]); }
  shock(x, y, k) { if (this.shocks.length < 6) this.shocks.push({ p: v3(x, y, 0), t: 0, k }); }
  run(m, t) { this.full.material = m; this.r.setRenderTarget(t); this.r.render(this.fsc, this.fcam); }
  // focus: point the shadow map is centred on. fx: effects object with { scene, glow(on) }
  render(scene, fx, dt, focus) {
    const r = this.r, cam = this.cam, W = S.res.value.x, H = S.res.value.y; r.info.reset(); S.time.value += dt; cam.updateMatrixWorld(); const L = this.lights.sort((a, b) => b[7] * b[3] - a[7] * a[3]).slice(0, MAXL); L.forEach((l, i) => { S.uL.value[i].set(l[0], l[1], l[2], l[3]); S.uLC.value[i].set(l[4], l[5], l[6], l[7]); }); S.nL.value = L.length; this.lights = [];
    // shadow, moved in whole texels so that edges do not crawl
    const s = this.sun, d = S.lDir.value, k = 64 / 2048, f = focus; s.position.set(Math.round(f.x / k) * k, Math.round(f.y / k) * k, 0).addScaledVector(d, 70); s.up.set(0, 1, 0); s.lookAt(s.position.clone().sub(d)); s.updateMatrixWorld(); S.shM.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse); scene.overrideMaterial = this.depthMat; const bg = this.noShadow || []; for (const o of bg) o.visible = false; r.setRenderTarget(this.shadow); r.clear(true, true, false); r.render(scene, s); for (const o of bg) o.visible = true; scene.overrideMaterial = null;
    r.setRenderTarget(this.rG); r.setClearColor(0, 0); r.clear(true, true, false); r.render(scene, cam); const t = Math.tan((cam.fov * Math.PI) / 360); this.pAO.u.pj.value.set(t * cam.aspect, t, 0, 0); if (this.q.ao) this.run(this.pAO, this.rA); else { r.setRenderTarget(this.rA); r.setClearColor(0xffffff, 1); r.clear(); }
    const ppu = H / (2 * t * Math.abs(cam.position.z || 40)); S.off.value.set(cam.position.x * ppu, cam.position.y * ppu); const p = this.pPrint.u; p.tA.value = this.rA.texture; p.asp.value = cam.aspect; p.studio.value = this.studio ? 1 : 0; p.lead.value = lerp(p.lead.value, this.lead, 1 - Math.exp(-dt * 0.8)); p.skyP.value.set((cam.position.x - (this.midX || 0)) * 0.0065, (cam.position.y - 16) * 0.008, 0, 0); this.run(this.pPrint, this.rB);
    if (fx) { fx.glow(false); r.setRenderTarget(this.rB); r.render(fx.scene, cam); } this.pG0.u.t.value = this.rB.texture; this.run(this.pG0, this.bl[0]); if (fx) { fx.glow(true); r.setRenderTarget(this.bl[0]); r.render(fx.scene, cam); }
    for (let i = 1; i < this.bl.length; i++) { this.pDown.u.t.value = this.bl[i - 1].texture; this.pDown.u.px.value.set(1 / this.bl[i - 1].width, 1 / this.bl[i - 1].height); this.run(this.pDown, this.bl[i]); } for (let i = this.bl.length - 1; i > 0; i--) { this.pUp.u.t.value = this.bl[i].texture; this.pUp.u.px.value.set(0.8 / this.bl[i].width, 0.8 / this.bl[i].height); this.run(this.pUp, this.bl[i - 1]); }
    const e = this.pPress.u, q = v3(); this.shocks = this.shocks.filter(s => (s.t += dt) < 0.45); e.shock.value.forEach((v, i) => { const k = this.shocks[i]; if (!k) return v.set(0, 0, 0, 0); q.copy(k.p).project(cam); const a = k.t / 0.45; v.set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5, (0.02 + 0.2 * Math.sqrt(a)) * k.k, 0.014 * (1 - a) * (1 - a) * k.k); }); e.tB.value = this.rB.texture; e.tGlow.value = this.bl[0].texture; e.asp.value = cam.aspect; e.kick.value = this.kick; e.dark.value = this.dark; e.hurt.value = this.hurt; e.grey.value = this.grey; this.run(this.pPress, null);
  }
  // Fewer pixels when frames take too long, more again when there is room.
  adapt(ms) { this.ms = lerp(this.ms ?? 16, clamp(ms, 1, 100), 0.05); if ((this.aT = (this.aT || 0) + 1) < 90) return; this.aT = 0; if (this.ms > 21 && this.scale > 0.5) { if (this.was && this.ms > this.was * 0.94) { this.aT = -1500; this.was = 0; return; } this.was = this.ms; this.scale = Math.max(0.5, this.scale - 0.13); this.resize(); } else if (this.ms < 17.4 && this.scale < this.q.max && (this.ok = (this.ok || 0) + 1) > 6) { this.ok = 0; this.was = 0; this.scale = Math.min(this.q.max, this.scale + 0.1); this.resize(); } }
}

// r, g: soft fibres; b: patches where ink did not take; a: grain
function paperTexture() {
  const n = 512, d = new Uint8Array(n * n * 4), noise = (cells, seed) => { const g = new Float32Array(cells * cells); let a = seed; for (let i = 0; i < g.length; i++) { a = (a * 1103515245 + 12345) & 0x7fffffff; g[i] = ((a >> 8) & 0xffff) / 65535; } const f = t => t * t * (3 - 2 * t); return (x, y) => { const u = (x / n) * cells, v = (y / n) * cells, i = Math.floor(u), j = Math.floor(v), s = f(u - i), t = f(v - j), I = (i + 1) % cells, J = (j + 1) % cells; return lerp(lerp(g[j * cells + i], g[j * cells + I], s), lerp(g[J * cells + i], g[J * cells + I], s), t); }; };
  const a = noise(8, 11), b = noise(64, 23), c = noise(128, 37), e = noise(256, 51), fib = new Float32Array(n * n).fill(0.5); let s = 99; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 1500; i++) { let x = rnd() * n, y = rnd() * n, w = rnd() * 6.28; const l = 10 + rnd() * 34, v = rnd() < 0.5 ? 0.28 : -0.28; for (let k = 0; k < l; k++) { fib[((y | 0) & 511) * n + ((x | 0) & 511)] += v; x += Math.cos(w); y += Math.sin(w); w += (rnd() - 0.5) * 0.3; } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = 255 * clamp(a(x, y) * 0.5 + b(x, y) * 0.5, 0, 1); d[i + 1] = 255 * clamp(fib[y * n + x], 0, 1); d[i + 2] = 255 * clamp(c(x, y) * 0.55 + e(x, y) * 0.3 + a(x, y) * 0.25, 0, 1); d[i + 3] = 255 * rnd(); } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
