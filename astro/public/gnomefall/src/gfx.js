// Renderer and post pipeline.
// scene (MSAA, HDR) -> ambient occlusion + raymarched clouds -> combine -> effects -> depth of field + bloom -> final grade
import * as THREE from 'three';
import { clamp } from './util.js';

export const SUN = new THREE.Vector3(-0.72, 0.68, 0.3).normalize();
export const CLOUD_TOP = -12, CLOUD_BOT = -27;

const V = (x, y) => new THREE.Vector2(x, y);
const v4s = n => Array.from({ length: n }, () => new THREE.Vector4());

// Uniforms shared by scene materials and effects.
export const shared = {
  time: { value: 0 }, tNoise: { value: null }, tDepth: { value: null },
  res: { value: V(1, 1) }, nf: { value: V(1, 400) }, ice: { value: v4s(16) }, sun: { value: SUN },
  sky: { value: new THREE.Vector3(1, 1, 1) }, low: { value: new THREE.Vector3(0.03, 0.215, 0.3) }, cloud: { value: new THREE.Vector3(1, 1, 1) },
};

const SKY = /* glsl */`
uniform vec3 uSky, uLow;
vec3 skyColor(vec3 d, vec3 sun){
  float h = d.y;
  vec3 zen = vec3(.07,.34,.68), mid = vec3(.30,.70,.92), hor = vec3(1.12,.86,.64), low = uLow/uSky;
  vec3 c = h > 0. ? mix(hor, mix(mid, zen, smoothstep(.12,.75,h)), pow(clamp(h*3.6,0.,1.),.5))
                  : mix(mix(hor, vec3(.52,.80,.92), smoothstep(-.01,.10,-h)), low, smoothstep(.10,.55,-h));
  float s = max(dot(d,sun),0.);
  return c*uSky + (vec3(1.,.72,.42)*(pow(s,6.)*.28 + pow(s,60.)*.5) + vec3(1.,.9,.7)*pow(s,1800.)*18.)*mix(vec3(1.),uSky,.5);
}`;

const FSQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const fsMat = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({
  vertexShader: FSQ, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra,
});

const NOISE3 = /* glsl */`
uniform float z; varying vec2 vUv;
vec3 h3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float worley(vec3 p, float per){ p*=per; vec3 i=floor(p), f=fract(p); float m=1.;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int k=-1;k<2;k++){ vec3 o=vec3(x,y,k); vec3 r=o+h3(mod(i+o,per)+per*7.)-f; m=min(m,dot(r,r)); }
  return 1.-sqrt(m); }
float vnoise(vec3 p, float per){ p*=per; vec3 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  #define H(a) h3(mod(i+a,per)+per*3.).x
  return mix(mix(mix(H(vec3(0,0,0)),H(vec3(1,0,0)),f.x),mix(H(vec3(0,1,0)),H(vec3(1,1,0)),f.x),f.y),
             mix(mix(H(vec3(0,0,1)),H(vec3(1,0,1)),f.x),mix(H(vec3(0,1,1)),H(vec3(1,1,1)),f.x),f.y),f.z); }
void main(){ vec3 p=vec3(vUv,z);
  float v=vnoise(p,4.)*.5+vnoise(p,8.)*.27+vnoise(p,16.)*.15+vnoise(p,32.)*.08;
  float w=worley(p,4.)*.6+worley(p,8.)*.27+worley(p,16.)*.13;
  float w2=worley(p,8.)*.6+worley(p,16.)*.27+worley(p,32.)*.13;
  float f=vnoise(p,16.)*.5+vnoise(p,32.)*.5;
  gl_FragColor=vec4(clamp(mix(v,w,.55),0.,1.), w2, v, f); }`;

const CLOUDS = /* glsl */`
precision highp sampler3D;
uniform sampler3D tNoise; uniform sampler2D tDepth; uniform mat4 invVP; uniform vec3 cam, sun; uniform float time, steps; uniform vec4 holes[12]; uniform vec3 uCloud;
varying vec2 vUv;
${SKY}
const float Y0=${CLOUD_BOT}., Y1=${CLOUD_TOP}.;
float dens(vec3 p, float detail){
  float h=(p.y-Y0)/(Y1-Y0); if(h<=0.||h>=1.) return 0.;
  vec3 q=p+vec3(time*.55,0.,time*.2);
  float c=texture(tNoise,vec3(q.xz*.0062,.37)).b;
  float cover=smoothstep(.40,.62,c);
  float top=.34+.66*cover;
  float prof=smoothstep(0.,.12,h)*(1.-smoothstep(top-.42,top,h));
  float b=texture(tNoise,q*vec3(.019,.026,.019)).r;
  float d=b*prof-mix(.50,.21,cover);
  if(detail>0.) d-=(1.-texture(tNoise,q*.085+vec3(0.,time*.012,0.)).g)*.24*detail;
  // Gnomes dropping through punch holes and push up a rim.
  for(int i=0;i<12;i++){ vec4 k=holes[i]; if(k.w<=0.) continue; float r=length(p.xz-k.xy), a=k.z, R=k.w*(1.+a*2.4);
    float fade=exp(-a*.75); d-=fade*.55*smoothstep(R,R*.35,r); d+=fade*.10*smoothstep(R*.7,R,r)*smoothstep(R*1.6,R,r); }
  return clamp(d*5.,0.,1.);
}
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  float z=texture(tDepth,vUv).x;
  vec4 w=invVP*vec4(vUv*2.-1.,z*2.-1.,1.); w.xyz/=w.w;
  vec3 rd=w.xyz-cam; float tScene=length(rd); rd/=tScene; if(z>=1.) tScene=1e5;
  float ta=(Y1-cam.y)/rd.y, tb=(Y0-cam.y)/rd.y; float t0=max(min(ta,tb),0.), t1=min(max(ta,tb),min(tScene,260.));
  if(rd.y>-.004 && cam.y>Y1 || t1<=t0){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
  float n=steps, dt=min((t1-t0)/n, 2.6), t=t0+dt*ign(gl_FragCoord.xy), T=1.; vec3 L=vec3(0.);
  float mu=dot(rd,sun), ph=.62+.55*pow(max(mu,0.),4.);
  vec3 sunC=vec3(1.62,1.18,.84)*1.85, amb=vec3(.27,.47,.60), hz=skyColor(normalize(vec3(rd.x,.03,rd.z)),sun);
  for(int i=0;i<48;i++){ if(float(i)>=n||T<.02||t>t1) break;
    vec3 p=cam+rd*t; float d=dens(p,1.);
    if(d>.004){
      float od=dens(p+sun*.9,.6)*1.0+dens(p+sun*2.6,0.)*1.9+dens(p+sun*6.,0.)*2.6;
      float h=clamp((p.y-Y0)/(Y1-Y0),0.,1.);
      float lit=exp(-od*.85)*.85+exp(-od*.18)*.15;
      vec3 c=(sunC*lit*ph+amb*(.34+.66*h))*uCloud;
      c=mix(c,hz,smoothstep(70.,240.,t)*.85);
      float a=1.-exp(-d*dt*1.15); L+=T*a*c; T*=1.-a; }
    t+=dt; }
  gl_FragColor=vec4(L,T);
}`;

const AO = /* glsl */`
uniform sampler2D tDepth; uniform mat4 invP, P; uniform vec2 res; varying vec2 vUv;
vec3 vp(vec2 uv){ vec4 v=invP*vec4(uv*2.-1.,texture(tDepth,uv).x*2.-1.,1.); return v.xyz/v.w; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  if(texture(tDepth,vUv).x>=1.){ gl_FragColor=vec4(1.); return; }
  vec3 p=vp(vUv); vec2 e=1./res;
  vec3 a=vp(vUv+vec2(e.x,0.))-p,b=p-vp(vUv-vec2(e.x,0.)),c=vp(vUv+vec2(0.,e.y))-p,d=p-vp(vUv-vec2(0.,e.y));
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(d.z)?c:d));
  float R=1.15, rs=R*P[1][1]*.5/-p.z, ph=ign(gl_FragCoord.xy)*6.2832, o=0.;
  for(int i=0;i<12;i++){ float k=(float(i)+.5)/12., r=sqrt(k)*rs, an=ph+float(i)*2.39996;
    vec3 q=vp(vUv+vec2(cos(an)*r*res.y/res.x,sin(an)*r))-p; float l=dot(q,q);
    o+=max(dot(q,n)-.025,0.)/(l+.02)*smoothstep(R*R*2.,0.,l); }
  gl_FragColor=vec4(clamp(1.-o*.17,0.,1.)); }`;

const COMBINE = /* glsl */`
uniform sampler2D tScene,tAO,tCloud,tDepth; uniform vec2 resAO,resC; varying vec2 vUv;
void main(){ vec3 c=texture(tScene,vUv).rgb; float ao=0.; vec2 e=1./resAO;
  for(int x=0;x<4;x++)for(int y=0;y<4;y++) ao+=texture(tAO,vUv+(vec2(x,y)-1.5)*e).r; ao/=16.;
  c*=mix(vec3(.30,.36,.46),vec3(1.),ao);
  vec2 k=.75/resC; vec4 cl=(texture(tCloud,vUv+k)+texture(tCloud,vUv-k)+texture(tCloud,vUv+vec2(k.x,-k.y))+texture(tCloud,vUv+vec2(-k.x,k.y)))*.25;
  if(texture(tDepth,vUv).x<1.) cl=texture(tCloud,vUv);
  gl_FragColor=vec4(min(c*cl.a+cl.rgb,vec3(40.)),1.); }`;

const DOWN = /* glsl */`uniform sampler2D t; uniform vec2 e; uniform float pre; varying vec2 vUv;
vec3 s(vec2 o){ vec3 c=texture(t,vUv+o*e).rgb; if(pre>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(pre,pre*2.2,l); c=c/(1.+l*.05);} return c; }
void main(){ gl_FragColor=vec4(s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.)))*.1875,1.); }`;
const UP = /* glsl */`uniform sampler2D t; uniform vec2 e; uniform float k; varying vec2 vUv;
void main(){ vec3 c=vec3(0.); c+=texture(t,vUv).rgb*4.;
 c+=(texture(t,vUv+vec2(e.x,0.)).rgb+texture(t,vUv-vec2(e.x,0.)).rgb+texture(t,vUv+vec2(0.,e.y)).rgb+texture(t,vUv-vec2(0.,e.y)).rgb)*2.;
 c+=texture(t,vUv+e).rgb+texture(t,vUv-e).rgb+texture(t,vUv+vec2(e.x,-e.y)).rgb+texture(t,vUv+vec2(-e.x,e.y)).rgb; gl_FragColor=vec4(c/16.*k,1.); }`;

const COC = /* glsl */`uniform vec2 nf; uniform vec3 focus; // distance, sharp range, falloff
float viewZ(float d){ return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }
float coc(float d){ return clamp((abs(viewZ(d)-focus.x)-focus.y)/focus.z,0.,1.); }`;
const BLUR = /* glsl */`uniform sampler2D t,tDepth; uniform vec2 res; uniform float rad; varying vec2 vUv; ${COC}
void main(){ float c0=coc(texture(tDepth,vUv).x); vec3 s=texture(t,vUv).rgb; float w=1.;
  for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.), a=float(i)*2.39996; vec2 u=vUv+vec2(cos(a),sin(a))*r*rad/res;
    float c=coc(texture(tDepth,u).x); float k=smoothstep(0.,.35,max(c,.0)); s+=min(texture(t,u).rgb,vec3(8.))*k; w+=k; }
  gl_FragColor=vec4(s/w,c0); }`;

const FINAL = /* glsl */`
uniform sampler2D t,tBlur,tBloom,tDepth; uniform vec2 res; uniform float time,ca,flash,sat,vig; uniform vec3 tint; uniform vec4 waves[6]; uniform vec4 hole; varying vec2 vUv; ${COC}
vec3 grab(vec2 u){ vec4 b=texture(tBlur,u); return mix(texture(t,u).rgb,b.rgb,smoothstep(.04,.5,coc(texture(tDepth,u).x))); }
vec3 aces(vec3 x){ x*=.60; const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 u=vUv, asp=vec2(res.x/res.y,1.); float hl=0.;
  for(int i=0;i<6;i++){ vec4 w=waves[i]; if(w.w<=0.) continue; vec2 d=(vUv-w.xy)*asp; float l=length(d), b=.035+w.z*.12, k=(l-w.z)/b;
    float s=exp(-k*k*3.)*w.w; u-=d/max(l,.001)/asp*s*.045; hl+=s*.10; }
  float dark=1.; vec3 ring=vec3(0.);
  if(hole.w>0.){ vec2 d=(vUv-hole.xy)*asp; float l=length(d), R=hole.z; float g=R*R/max(l*l,1e-5)*hole.w;
    float an=min(g*.9,3.)*smoothstep(R*6.,R*1.2,l); float s=sin(an), c=cos(an); vec2 q=mat2(c,-s,s,c)*d*(1.-.55*smoothstep(R*5.,R,l)*hole.w); u=hole.xy+q/asp+(u-vUv);
    dark=smoothstep(R*.92,R*1.06,l)*hole.w+1.-hole.w; float rr=(l-R*1.12)/(R*.14); ring=vec3(1.,.62,.30)*exp(-rr*rr)*5.*hole.w*(.7+.3*sin(atan(d.y,d.x)*3.-time*14.)); }
  vec2 o=(u-.5)*ca; vec3 c;
  if(ca>.0004) c=vec3(grab(u+o).r,grab(u).g,grab(u-o).b); else c=grab(u);
  c+=texture(tBloom,u).rgb*.62; c=c*dark+ring; c*=1.+hl; c+=flash*vec3(1.,.9,.75);
  c=aces(c*2.15*tint);
  c=pow(c,vec3(1./2.2));
  float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,sat);
  c+=mix(vec3(-.012,.004,.018),vec3(.018,.004,-.014),l);
  vec2 q=vUv-.5; c*=1.-dot(q,q)*vig;
  c+=(h(gl_FragCoord.xy+fract(time)*61.)-.5)*.022;
  gl_FragColor=vec4(c,1.); }`;

const TIERS = [
  { dpr: 1, msaa: 0, shadow: 1024, cloud: 0.25, steps: 16, ao: false, dof: false },
  { dpr: 1.25, msaa: 2, shadow: 2048, cloud: 0.33, steps: 22, ao: true, dof: true },
  { dpr: 1.75, msaa: 4, shadow: 4096, cloud: 0.5, steps: 32, ao: true, dof: true },
];

// Time of day per level.
const MOODS = {
  day: { tint: [1, 1, 1], sun: 0xffd9a6, power: 4.3, env: 0.7 },
  gold: { tint: [1.12, 0.96, 0.76], sun: 0xffb868, power: 4.8, env: 0.6 },
  dusk: { tint: [1.1, 0.88, 0.9], sun: 0xff9068, power: 4.6, env: 0.62 },
  night: { tint: [0.34, 0.47, 0.86], sun: 0xbcd4ff, power: 4.2, env: 0.55 },
  cold: { tint: [0.86, 1.0, 1.14], sun: 0xf2f6ff, power: 3.9, env: 0.8 },
  storm: { tint: [0.66, 0.74, 0.82], sun: 0xffe6c8, power: 4.4, env: 0.6 },
  mist: { tint: [0.9, 1.0, 0.82], sun: 0xf4f0b8, power: 3.4, env: 0.75, sky: [0.72, 0.92, 0.55], cloud: [0.7, 0.85, 0.55], low: [0.05, 0.13, 0.05] },
  coast: { tint: [1.03, 1.03, 1.0], sun: 0xfff0d0, power: 4.6, env: 0.78, sky: [0.85, 1.08, 1.1], cloud: [1.0, 1.05, 1.08], low: [0.02, 0.26, 0.38] },
  heat: { tint: [1.12, 0.96, 0.8], sun: 0xffc080, power: 4.9, env: 0.62, sky: [1.25, 0.85, 0.62], cloud: [1.15, 0.86, 0.68], low: [0.16, 0.15, 0.17] },
  ash: { tint: [1.08, 0.86, 0.78], sun: 0xff9a60, power: 4.6, env: 0.62, sky: [1.0, 0.4, 0.3], cloud: [0.72, 0.42, 0.36], low: [0.2, 0.025, 0.012] },
  haunt: { tint: [0.6, 0.62, 0.98], sun: 0xc4c8ff, power: 4.2, env: 0.62, sky: [0.7, 0.5, 0.95], cloud: [0.72, 0.66, 1.0], low: [0.05, 0.04, 0.17] },
  gale: { tint: [0.78, 0.86, 0.96], sun: 0xe6ecff, power: 3.9, env: 0.72, sky: [0.55, 0.62, 0.74], cloud: [0.55, 0.62, 0.74], low: [0.04, 0.08, 0.13] },
  dawn: { tint: [1.08, 0.97, 1.05], sun: 0xffd0b0, power: 4.7, env: 0.75, sky: [1.15, 0.82, 1.02], cloud: [1.15, 0.92, 1.1], low: [0.13, 0.15, 0.36] },
};

export class Gfx {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; // only used by card art, which draws to the canvas directly
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.fx = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1, 1, 400);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.holes = []; this.waves = [];
    this.tier = Math.min(navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900 ? 1 : 2, 2);
    this.slow = 0; this.auto = true; this.ca = 0; this.flash = 0; this.sat = 1.18;
    this.#noise(); this.#sky(); this.#passes(); this.resize();
  }
  #draw(mat, target, clear = false) {
    this.quad.material = mat; this.r.setRenderTarget(target);
    this.r.autoClear = clear; this.r.render(this.quad, this.ocam); this.r.autoClear = true;
  }
  #noise() {
    const n = 64, rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false });
    Object.assign(rt.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const m = fsMat(NOISE3, { z: { value: 0 } });
    this.quad.material = m;
    for (let i = 0; i < n; i++) { m.uniforms.z.value = (i + 0.5) / n; this.r.setRenderTarget(rt, i); this.r.render(this.quad, this.ocam); }
    this.r.setRenderTarget(null); shared.tNoise.value = rt.texture; m.dispose();
  }
  #sky() {
    const mk = env => new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN }, uSky: env ? { value: new THREE.Vector3(1, 1, 1) } : shared.sky, uLow: env ? { value: new THREE.Vector3(0.03, 0.215, 0.3) } : shared.low },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 sun; ${SKY} void main(){ vec3 n=normalize(d); vec3 c=skyColor(n,sun); ${env ? 'c=min(c,vec3(5.)); if(n.y<0.) c=mix(c,vec3(.62,.66,.66),smoothstep(0.,-.35,n.y)*.8);' : ''} gl_FragColor=vec4(c,1.); }`,
    }));
    this.sky = mk(false); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    const es = new THREE.Scene(); es.add(mk(true));
    const pm = new THREE.PMREMGenerator(this.r);
    this.env = pm.fromScene(es, 0.02, 1, 500).texture; pm.dispose();
    this.scene.environment = this.env; this.scene.environmentIntensity = 0.7;
    const s = this.sun = new THREE.DirectionalLight(0xffd9a6, 4.3);
    s.position.copy(SUN).multiplyScalar(70); s.castShadow = true;
    const c = s.shadow.camera; c.left = -29; c.right = 29; c.top = 24; c.bottom = -24; c.near = 20; c.far = 120;
    s.shadow.bias = -0.0006; s.shadow.normalBias = 0.035; s.shadow.radius = 2.2;
    this.scene.add(s, s.target);
    // One roaming light for explosions.
    this.pt = new THREE.PointLight(0xffa040, 0, 22, 1.6); this.scene.add(this.pt);
  }
  #passes() {
    const T = () => ({ value: null }), N = shared;
    this.m = {
      cloud: fsMat(CLOUDS, { tNoise: N.tNoise, tDepth: N.tDepth, invVP: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, sun: N.sun, uSky: N.sky, uLow: N.low, uCloud: N.cloud, time: N.time, steps: { value: 30 }, holes: { value: v4s(12) } }),
      ao: fsMat(AO, { tDepth: N.tDepth, invP: T(), P: T(), res: { value: V(1, 1) } }),
      combine: fsMat(COMBINE, { tScene: T(), tAO: T(), tCloud: T(), tDepth: N.tDepth, resAO: { value: V(1, 1) }, resC: { value: V(1, 1) } }),
      down: fsMat(DOWN, { t: T(), e: { value: V(1, 1) }, pre: { value: 0 } }),
      up: fsMat(UP, { t: T(), e: { value: V(1, 1) }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }),
      blur: fsMat(BLUR, { t: T(), tDepth: N.tDepth, res: { value: V(1, 1) }, rad: { value: 7 }, nf: N.nf, focus: { value: new THREE.Vector3(50, 20, 40) } }),
    };
    this.m.final = fsMat(FINAL, { t: T(), tBlur: T(), tBloom: T(), tDepth: N.tDepth, res: N.res, time: N.time, ca: { value: 0 }, flash: { value: 0 }, sat: { value: 1 }, vig: { value: 0.5 }, tint: { value: new THREE.Vector3(1, 1, 1) }, waves: { value: v4s(6) }, hole: { value: new THREE.Vector4() }, nf: N.nf, focus: this.m.blur.uniforms.focus });
  }
  resize() {
    const q = TIERS[this.tier], w = innerWidth || 800, h = innerHeight || 600;
    const cap = Math.sqrt((this.tier === 2 ? 3.4e6 : 1.7e6) / (w * h));
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, q.dpr, Math.max(cap, 0.6))); this.r.setSize(w, h, false);
    const b = this.r.getDrawingBufferSize(V(0, 0)), W = Math.max(b.x, 2), H = Math.max(b.y, 2);
    shared.res.value.set(W, H);
    for (const k of ['rs', 'rh', 'rc', 'ra', 'rb']) this[k]?.dispose(); this.mips?.forEach(m => m.dispose());
    const mk = (s, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.ceil(W * s)), Math.max(1, Math.ceil(H * s)), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.rs = mk(1, { samples: q.msaa, depthBuffer: true, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.rh = mk(1); this.rc = mk(q.cloud); this.ra = mk(0.5, { type: THREE.UnsignedByteType }); this.rb = mk(0.5);
    this.mips = [0.5, 0.25, 0.125, 0.0625, 0.03125].map(s => mk(s));
    shared.tDepth.value = this.rs.depthTexture;
    if (this.sun.shadow.mapSize.x !== q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  // Light of one time of day, or a blend of two.
  mood(name = 'day', other = name, k = 0) {
    const a = MOODS[name] || MOODS.day, b = MOODS[other] || a, V3 = (v, p, q) => v.set(...p.map((x, i) => x + (q[i] - x) * k)), one = [1, 1, 1]; V3(this.m.final.uniforms.tint.value, a.tint, b.tint); V3(shared.sky.value, a.sky || one, b.sky || one); V3(shared.low.value, a.low || [0.03, 0.215, 0.3], b.low || [0.03, 0.215, 0.3]); V3(shared.cloud.value, a.cloud || one, b.cloud || one);
    this.sun.color.set(a.sun).lerp(new THREE.Color(b.sun), k); this.sun.intensity = a.power + (b.power - a.power) * k; this.scene.environmentIntensity = a.env + (b.env - a.env) * k;
  }
  // Shadows follow this point.
  aimSun(x = 0, y = 0, z = 0) { this.sun.target.position.set(x, y, z); this.sun.position.copy(SUN).multiplyScalar(70).add(this.sun.target.position); }
  setTier(t) { t = clamp(t, 0, 2); if (t !== this.tier) { this.tier = t; this.resize(); } }
  // Lower the quality tier when frames stay slow.
  watch(ms) {
    if (!this.auto || ms > 250 || document.hidden) return;
    this.slow = ms > 25 ? this.slow + 1 : Math.max(0, this.slow - 0.6);
    if (this.slow > 80) { this.slow = 0; this.setTier(this.tier - 1); }
  }
  project(p) { const v = new THREE.Vector3(p.x, p.y, p.z).project(this.cam); return { x: v.x * 0.5 + 0.5, y: v.y * 0.5 + 0.5 }; }
  wave(p, strength = 1, speed = 0.5) { const s = this.project(p); this.waves.push({ x: s.x, y: s.y, t: 0, k: strength, v: speed }); if (this.waves.length > 6) this.waves.shift(); }
  puncture(x, z, size) { this.holes.push({ x, z, t: 0, s: size }); if (this.holes.length > 12) this.holes.shift(); }
  boom(p, power = 1) { this.pt.position.set(p.x, p.y + 1.2, p.z); this.pt.intensity = 130 * power; }

  render(dt, hole) {
    const { r, m, cam } = this, q = TIERS[this.tier];
    r.info.reset(); shared.time.value += dt;
    this.pt.intensity *= Math.exp(-dt * 7); this.ca *= Math.exp(-dt * 5); this.flash *= Math.exp(-dt * 9);
    this.sky.position.copy(cam.position);
    r.setRenderTarget(this.rs); r.render(this.scene, cam);
    if (q.ao) { const u = m.ao.uniforms; u.invP.value = cam.projectionMatrixInverse; u.P.value = cam.projectionMatrix; u.res.value.set(this.ra.width, this.ra.height); this.#draw(m.ao, this.ra); }
    else { r.setRenderTarget(this.ra); r.setClearColor(0xffffff, 1); r.clear(); r.setClearColor(0, 1); }
    const c = m.cloud.uniforms; c.steps.value = q.steps; c.cam.value.copy(cam.position);
    c.invVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    this.holes = this.holes.filter(h => (h.t += dt) < 6);
    c.holes.value.forEach((v, i) => { const h = this.holes[i]; h ? v.set(h.x, h.z, h.t, h.s) : v.set(0, 0, 0, 0); });
    this.#draw(m.cloud, this.rc);
    let u = m.combine.uniforms; u.tScene.value = this.rs.texture; u.tAO.value = this.ra.texture; u.tCloud.value = this.rc.texture;
    u.resAO.value.set(this.ra.width, this.ra.height); u.resC.value.set(this.rc.width, this.rc.height);
    this.#draw(m.combine, this.rh);
    r.autoClear = false; r.setRenderTarget(this.rh); r.render(this.fx, cam); r.autoClear = true;
    if (q.dof) { u = m.blur.uniforms; u.t.value = this.rh.texture; u.res.value.set(this.rb.width, this.rb.height); u.rad.value = this.rb.height / 120; this.#draw(m.blur, this.rb); }
    let src = this.rh; const d = m.down.uniforms;
    this.mips.forEach((mip, i) => { d.t.value = src.texture; d.e.value.set(1 / src.width, 1 / src.height); d.pre.value = i ? 0 : 1.25; this.#draw(m.down, mip); src = mip; });
    const up = m.up.uniforms;
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; up.t.value = s.texture; up.e.value.set(1 / s.width, 1 / s.height); up.k.value = 0.8; this.#draw(m.up, this.mips[i - 1]); }
    const f = m.final.uniforms; f.t.value = this.rh.texture; f.tBlur.value = q.dof ? this.rb.texture : this.rh.texture; f.tBloom.value = this.mips[0].texture;
    f.ca.value = this.ca; f.flash.value = this.flash; f.sat.value = this.sat;
    this.waves = this.waves.filter(w => (w.t += dt) < 0.9);
    f.waves.value.forEach((v, i) => { const w = this.waves[i]; w ? v.set(w.x, w.y, w.t * w.v, w.k * (1 - w.t / 0.9) ** 2) : v.set(0, 0, 0, 0); });
    if (hole) { const s = this.project(hole), e = this.project({ x: hole.x, y: hole.y + hole.r, z: hole.z }); f.hole.value.set(s.x, s.y, Math.abs(e.y - s.y), hole.k); } else f.hole.value.w = 0;
    this.#draw(m.final, null);
  }
}
