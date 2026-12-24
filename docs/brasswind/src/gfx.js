// Renderer and post pipeline.
// scene (MSAA, HDR) -> ambient occlusion + raymarched clouds -> combine with air perspective -> effects -> light shafts, bloom, optional depth of field -> final grade
import * as THREE from 'three';
import { clamp, store } from './util.js';

export const CLOUD_TOP = -4, CLOUD_BOT = -78, PUFFS = 8;
const V = (x, y) => new THREE.Vector2(x, y), C = (...a) => new THREE.Vector3(...a);
const v4s = n => Array.from({ length: n }, () => new THREE.Vector4());

// Uniforms shared by scene materials and effects.
export const shared = {
  time: { value: 0 }, tNoise: { value: null }, tDepth: { value: null }, res: { value: V(1, 1) }, nf: { value: V(0.4, 3200) }, sun: { value: C(0, 1, 0) },
  zen: { value: C() }, mid: { value: C() }, hor: { value: C() }, low: { value: C() }, sunC: { value: C() }, haze: { value: 1 }, wind: { value: V(1, 0.4) },
};
export const MOODS = {
  gold:  { sun: [-0.74, 0.40, 0.42], zen: [0.09, 0.27, 0.56], mid: [0.36, 0.58, 0.78], hor: [1.22, 0.80, 0.47], low: [0.17, 0.27, 0.38], sunC: [1.75, 1.16, 0.70], light: 0xffd09a, power: 4.6, env: 0.75, haze: 1, sat: 1.12, tint: [1.02, 0.99, 0.95] },
  ember: { sun: [0.78, 0.24, -0.46], zen: [0.10, 0.10, 0.23], mid: [0.44, 0.27, 0.34], hor: [1.42, 0.56, 0.22], low: [0.15, 0.10, 0.14], sunC: [1.95, 0.84, 0.40], light: 0xff9a5c, power: 5.0, env: 0.9, haze: 0.95, sat: 1.1, tint: [1.06, 0.97, 0.95] },
  frost: { sun: [0.46, 0.55, 0.62], zen: [0.18, 0.36, 0.60], mid: [0.48, 0.66, 0.82], hor: [0.96, 0.97, 0.98], low: [0.32, 0.44, 0.56], sunC: [1.42, 1.30, 1.14], light: 0xfff0da, power: 4.0, env: 0.85, haze: 1.5, sat: 1.05, tint: [0.96, 1.0, 1.05] },
};

const PAL = 'uniform vec3 zen,mid,hor,low,sunC;';
const SKY = /* glsl */`${PAL}
vec3 skyColor(vec3 d, vec3 sun){ float h=d.y, s=max(dot(d,sun),0.);
  float warm=.35+.65*pow(max(dot(normalize(vec3(d.x,0.001,d.z)),normalize(vec3(sun.x,0.,sun.z))),0.),1.5);
  vec3 hz=mix(mid*1.05,hor,warm);
  vec3 c=h>0.?mix(hz,mix(mid,zen,smoothstep(.12,.75,h)),pow(clamp(h*3.,0.,1.),.55)):mix(hz,low,smoothstep(.0,.5,-h));
  return c+sunC*(pow(s,6.)*.16+pow(s,60.)*.35)+vec3(1.,.9,.72)*pow(s,2400.)*24.; }`;
const PU = { zen: shared.zen, mid: shared.mid, hor: shared.hor, low: shared.low, sunC: shared.sunC };
const FSQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const fsMat = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: FSQ, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });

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
uniform sampler3D tNoise; uniform sampler2D tDepth; uniform mat4 invVP; uniform vec3 cam, sun; uniform float time, steps, frame; uniform vec4 puffs[${PUFFS}]; uniform vec4 flash;
varying vec2 vUv;
${SKY}
const float Y0=${CLOUD_BOT}., Y1=${CLOUD_TOP}.;
float dens(vec3 p, float detail){
  float h=(p.y-Y0)/(Y1-Y0); if(h<=0.||h>=1.) return 0.;
  vec3 q=p+vec3(time*2.4,0.,time*1.);
  float c=texture(tNoise,vec3(q.xz*.00125,.37)).b, cover=smoothstep(.38,.62,c), top=.38+.62*cover;
  float prof=smoothstep(0.,.12,h)*(1.-smoothstep(top-.42,top,h));
  float b=texture(tNoise,q*vec3(.0038,.0052,.0038)).r, d=b*prof-mix(.48,.20,cover);
  if(detail>0.) d-=(1.-texture(tNoise,q*.017+vec3(0.,time*.01,0.)).g)*.24*detail;
  return clamp(d*5.,0.,1.);
}
float puff(vec3 p, vec4 k, float detail){ vec3 l=(p-k.xyz)*vec3(1.,1.9,1.)/k.w; l.y=l.y<0.?l.y*1.6:l.y; float e=dot(l,l); if(e>1.) return 0.;
  vec3 q=p+vec3(time*1.6,0.,time*.7); float d=(1.-sqrt(e))*1.35+(texture(tNoise,q*.0075).r-.62)*1.5; if(detail>0.) d-=(1.-texture(tNoise,q*.024).g)*.34; return clamp(d*3.2,0.,1.); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  float z=texture(tDepth,vUv).x;
  vec4 w=invVP*vec4(vUv*2.-1.,z*2.-1.,1.); w.xyz/=w.w;
  vec3 rd=w.xyz-cam; float tScene=length(rd); rd/=tScene; if(z>=1.) tScene=1e5;
  float T=1., mu=dot(rd,sun), ph=.55+.75*pow(max(mu,0.),5.)+.35*pow(max(mu,0.),40.), jit=ign(gl_FragCoord.xy+frame*5.588238); vec3 L=vec3(0.);
  vec3 sC=sunC*1.75, amb=mix(mid,zen,.45)*.95, hz=skyColor(normalize(vec3(rd.x,.02,rd.z)),sun);
  for(int j=0;j<${PUFFS};j++){ vec4 k=puffs[j]; if(k.w<=0.||T<.03) continue; vec3 sc=vec3(1.,1.9,1.), o=(cam-k.xyz)*sc, r=rd*sc; float a=dot(r,r), b=dot(o,r), c=dot(o,o)-k.w*k.w, disc=b*b-a*c; if(disc<=0.) continue; disc=sqrt(disc);
    float t0=max((-b-disc)/a,0.), t1=min((-b+disc)/a,tScene); if(t1<=t0) continue; float dt=(t1-t0)/11., t=t0+dt*jit;
    for(int i=0;i<11;i++){ if(T<.03) break; vec3 p=cam+rd*t; float d=puff(p,k,1.);
      if(d>.004){ float od=puff(p+sun*4.,k,0.)*1.+puff(p+sun*12.,k,0.)*1.9; float lit=exp(-od*.95)*.85+exp(-od*.2)*.15; vec3 c=sC*lit*ph+amb*(.45+.5*clamp((p.y-k.y)/k.w+.5,0.,1.)); vec3 fl=p-flash.xyz; c+=vec3(1.,.55,.22)*flash.w/(1.+dot(fl,fl)*.02);
        c=mix(c,hz,1.-exp(-t*.0008)); float al=1.-exp(-d*dt*.16); L+=T*al*c; T*=1.-al; } t+=dt; } }
  float ta=(Y1-cam.y)/rd.y, tb=(Y0-cam.y)/rd.y, t0=max(min(ta,tb),0.), t1=min(max(ta,tb),min(tScene,2800.));
  if(cam.y>Y0&&cam.y<Y1) t0=0.;
  if(!(rd.y>-.002&&cam.y>Y1)&&t1>t0&&T>.02){ float dt=min((t1-t0)/steps,12.), t=t0+dt*jit;
    for(int i=0;i<56;i++){ if(float(i)>=steps||T<.02||t>t1) break; vec3 p=cam+rd*t; float d=dens(p,1.);
      if(d>.004){ float od=dens(p+sun*4.5,.6)+dens(p+sun*13.,0.)*1.9+dens(p+sun*30.,0.)*2.6, h=clamp((p.y-Y0)/(Y1-Y0),0.,1.);
        float lit=exp(-od*.85)*.85+exp(-od*.18)*.15; vec3 c=sC*lit*ph+amb*(.30+.66*h); c=mix(c,hz,smoothstep(150.,1500.,t)*.95);
        float a=1.-exp(-d*dt*.23); L+=T*a*c; T*=1.-a; }
      t+=dt; }
    // The far cloud sea closes up into a solid horizon.
    if(rd.y<0.&&z>=1.){ float k=smoothstep(500.,1900.,t0); L+=T*k*hz*.97; T*=1.-k; } }
  gl_FragColor=vec4(L,T);
}`;

const AO = /* glsl */`
uniform sampler2D tDepth; uniform mat4 invP, P; uniform vec2 res; varying vec2 vUv;
vec3 vp(vec2 uv){ vec4 v=invP*vec4(uv*2.-1.,texture(tDepth,uv).x*2.-1.,1.); return v.xyz/v.w; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  if(texture(tDepth,vUv).x>=1.){ gl_FragColor=vec4(1.); return; }
  vec3 p=vp(vUv); if(-p.z>420.){ gl_FragColor=vec4(1.); return; } vec2 e=1./res;
  vec3 a=vp(vUv+vec2(e.x,0.))-p,b=p-vp(vUv-vec2(e.x,0.)),c=vp(vUv+vec2(0.,e.y))-p,d=p-vp(vUv-vec2(0.,e.y));
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(d.z)?c:d));
  float R=clamp(-p.z*.035,.7,7.), rs=R*P[1][1]*.5/-p.z, ph=ign(gl_FragCoord.xy)*6.2832, o=0.;
  for(int i=0;i<12;i++){ float k=(float(i)+.5)/12., r=sqrt(k)*rs, an=ph+float(i)*2.39996;
    vec3 q=vp(vUv+vec2(cos(an)*r*res.y/res.x,sin(an)*r))-p; float l=dot(q,q);
    o+=max(dot(q,n)-.02*R-.0006*-p.z,0.)*R/(l+.015*R*R)*smoothstep(R*R*2.,0.,l); }
  gl_FragColor=vec4(mix(clamp(1.-o*.15,0.,1.),1.,smoothstep(260.,420.,-p.z))); }`;

const COMBINE = /* glsl */`${SKY}
uniform sampler2D tScene,tAO,tCloud,tDepth; uniform vec2 resAO,resC; uniform mat4 invVP; uniform vec3 cam,sun; uniform float haze; varying vec2 vUv;
void main(){ vec3 c=texture(tScene,vUv).rgb; float ao=0., z=texture(tDepth,vUv).x; vec2 e=1./resAO;
  for(int x=0;x<4;x++)for(int y=0;y<4;y++) ao+=texture(tAO,vUv+(vec2(x,y)-1.5)*e).r; ao/=16.;
  if(z<1.){ c*=mix(vec3(.26,.28,.36),vec3(1.),ao); vec4 w=invVP*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 d=w.xyz/w.w-cam; float l=length(d); d/=l;
    float wy=cam.y+d.y*l, low=1.+1.4*smoothstep(50.,-20.,wy), f=1.-exp(-pow(l*haze/1050.*low,1.25)); vec3 f3=1.-exp(-pow(l*haze/1050.*low,1.25)*vec3(.82,1.,1.22));
    c=mix(c,skyColor(normalize(vec3(d.x,max(d.y,.03)*.6,d.z)),sun)*.92,f3);
    // Anything deep in the storm dissolves into what lies behind it, so rock bases never show an edge.
    c=mix(c,skyColor(d,sun),smoothstep(14.,-44.,wy)); }
  vec2 k=.8/resC; vec4 cl=texture(tCloud,vUv)*.36+(texture(tCloud,vUv+k)+texture(tCloud,vUv-k)+texture(tCloud,vUv+vec2(k.x,-k.y))+texture(tCloud,vUv+vec2(-k.x,k.y)))*.16;
  gl_FragColor=vec4(min(c*cl.a+cl.rgb,vec3(40.)),cl.a); }`;

const SHAFT = /* glsl */`uniform sampler2D tDepth,tCloud; uniform vec3 sunUv; uniform vec2 res; varying vec2 vUv;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ if(sunUv.z<=0.){ gl_FragColor=vec4(0.); return; } vec2 d=(sunUv.xy-vUv)/26., u=vUv+d*ign(gl_FragCoord.xy); float s=0.,w=1.;
  for(int i=0;i<26;i++){ if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) s+=w*step(1.,texture(tDepth,u).x)*texture(tCloud,u).a; else s+=w*.4; w*=.965; u+=d; }
  float r=length((sunUv.xy-vUv)*vec2(res.x/res.y,1.)); gl_FragColor=vec4(vec3(s/26.*exp(-r*1.5)*sunUv.z),1.); }`;

const DOWN = /* glsl */`uniform sampler2D t; uniform vec2 e; uniform float pre; varying vec2 vUv;
vec3 s(vec2 o){ vec3 c=min(texture(t,vUv+o*e).rgb,vec3(30.)); if(pre>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(pre,pre*2.2,l); c=c/(1.+l*.05);} return c; }
void main(){ gl_FragColor=vec4(s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.)))*.1875,1.); }`;
const UP = /* glsl */`uniform sampler2D t; uniform vec2 e; uniform float k; varying vec2 vUv;
void main(){ vec3 c=texture(t,vUv).rgb*4.;
 c+=(texture(t,vUv+vec2(e.x,0.)).rgb+texture(t,vUv-vec2(e.x,0.)).rgb+texture(t,vUv+vec2(0.,e.y)).rgb+texture(t,vUv-vec2(0.,e.y)).rgb)*2.;
 c+=texture(t,vUv+e).rgb+texture(t,vUv-e).rgb+texture(t,vUv+vec2(e.x,-e.y)).rgb+texture(t,vUv+vec2(-e.x,e.y)).rgb; gl_FragColor=vec4(c/16.*k,1.); }`;
const COC = /* glsl */`uniform vec2 nf; uniform vec3 focus;
float viewZ(float d){ return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }
float coc(float d){ return clamp((abs(viewZ(d)-focus.x)-focus.y)/focus.z,0.,1.); }`;
const BLUR = /* glsl */`uniform sampler2D t,tDepth; uniform vec2 res; uniform float rad; varying vec2 vUv; ${COC}
void main(){ float c0=coc(texture(tDepth,vUv).x); vec3 s=texture(t,vUv).rgb; float w=1.;
  for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.), a=float(i)*2.39996; vec2 u=vUv+vec2(cos(a),sin(a))*r*rad/res;
    float c=coc(texture(tDepth,u).x), k=smoothstep(0.,.35,c); s+=min(texture(t,u).rgb,vec3(8.))*k; w+=k; }
  gl_FragColor=vec4(s/w,c0); }`;

const FINAL = /* glsl */`
uniform sampler2D t,tBlur,tBloom,tDepth,tShaft; uniform vec2 res; uniform float time,ca,flash,sat,vig,hurt,dof,grey; uniform vec3 tint,sunC; uniform vec4 waves[6]; varying vec2 vUv; ${COC}
vec3 grab(vec2 u){ vec3 c=texture(t,u).rgb; if(dof<.5) return c; return mix(c,texture(tBlur,u).rgb,smoothstep(.04,.5,coc(texture(tDepth,u).x))); }
vec3 aces(vec3 x){ x*=.60; const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec2 u=vUv, asp=vec2(res.x/res.y,1.); float hl=0.;
  for(int i=0;i<6;i++){ vec4 w=waves[i]; if(w.w<=0.) continue; vec2 d=(vUv-w.xy)*asp; float l=length(d), b=.02+w.z*.12, k=(l-w.z)/b, s=exp(-k*k*3.)*w.w; u-=d/max(l,.001)/asp*s*.03; hl+=s*.08; }
  vec2 o=(u-.5)*(ca+.0012); vec3 c=vec3(grab(u+o).r,grab(u).g,grab(u-o).b);
  c+=texture(tBloom,u).rgb*.55+sunC*texture(tShaft,u).r*.62; c*=1.+hl; c+=flash*vec3(1.,.9,.75);
  c=aces(c*1.75*tint); c=pow(c,vec3(1./2.2));
  float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,sat*(1.-grey)); c+=mix(vec3(-.010,.002,.016),vec3(.016,.004,-.012),l);
  vec2 q=vUv-.5; float r=dot(q,q); c*=1.-r*vig; c=mix(c,vec3(.55,.06,.02),hurt*smoothstep(.10,.55,r)*.75);
  c+=(h(gl_FragCoord.xy+fract(time)*61.)-.5)*.018; gl_FragColor=vec4(c,1.); }`;

export const TIER_NAMES = ['Low', 'Medium', 'High'];
const TIERS = [
  { dpr: 1, px: 1.0e6, msaa: 0, shadow: 1024, cloud: 0.25, steps: 18, ao: false },
  { dpr: 1.25, px: 2.1e6, msaa: 2, shadow: 2048, cloud: 0.33, steps: 26, ao: true },
  { dpr: 1.75, px: 3.8e6, msaa: 4, shadow: 4096, cloud: 0.5, steps: 38, ao: true },
];

export class Gfx {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.fx = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, shared.nf.value.x, shared.nf.value.y);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.waves = []; this.puffs = []; this.tier = store.get('tier', 2); this.auto = store.get('tier', -1) < 0; this.slow = 0; this.ca = 0; this.flash = 0; this.hurt = 0; this.grey = 0; this.dof = false; this.frame = 0; this.focus = new THREE.Vector3();
    this.#noise(); this.#lights(); this.#passes(); this.mood('gold'); this.resize();
  }
  #draw(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.autoClear = false; this.r.render(this.quad, this.ocam); this.r.autoClear = true; }
  #noise() {
    const n = 64, rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false });
    Object.assign(rt.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const m = fsMat(NOISE3, { z: { value: 0 } }); this.quad.material = m;
    for (let i = 0; i < n; i++) { m.uniforms.z.value = (i + 0.5) / n; this.r.setRenderTarget(rt, i); this.r.render(this.quad, this.ocam); }
    this.r.setRenderTarget(null); shared.tNoise.value = rt.texture; m.dispose();
  }
  #lights() {
    const mk = env => new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { sun: shared.sun, time: shared.time, tNoise: shared.tNoise, ...PU },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `precision highp sampler3D; varying vec3 d; uniform vec3 sun; uniform float time; uniform sampler3D tNoise; ${SKY} void main(){ vec3 n=normalize(d); vec3 c=skyColor(n,sun);
        ${env ? 'c=min(c,vec3(4.)); if(n.y<0.) c=mix(c,mix(hor,mid,.6)*.75,smoothstep(0.,-.35,n.y)*.8);' : `if(n.y>.02){ vec2 p=n.xz/(n.y+.12)*.09+time*.0004; float a=texture(tNoise,vec3(p*vec2(.7,2.1),.2)).b, b=texture(tNoise,vec3(p*vec2(2.6,6.)+a*.3,.6)).r; float k=smoothstep(.50,.78,a*.6+b*.45)*smoothstep(.02,.25,n.y)*.55; float s=max(dot(n,sun),0.); c=mix(c,mix(mid*1.25,sunC*.95,.35+.5*pow(s,3.)),k); }`} gl_FragColor=vec4(c,1.); }`,
    }));
    this.sky = mk(false); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky); this.envScene = new THREE.Scene(); this.envScene.add(mk(true));
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 4); s.castShadow = true; const c = s.shadow.camera; c.left = c.bottom = -120; c.right = c.top = 120; c.near = 10; c.far = 900;
    s.shadow.bias = -0.0004; s.shadow.normalBias = 0.12; s.shadow.radius = 1.6; this.scene.add(s, s.target);
    // Two roaming lights for explosions and muzzle flashes.
    this.pts = [0, 1].map(() => { const p = new THREE.PointLight(0xffa040, 0, 90, 1.5); this.scene.add(p); return p; }); this.ptN = 0;
  }
  mood(name) {
    const m = MOODS[name], u = shared; this.moodName = name; for (const k of ['zen', 'mid', 'hor', 'low', 'sunC']) u[k].value.set(...m[k]);
    u.sun.value.set(...m.sun).normalize(); u.haze.value = m.haze; this.sun.color.set(m.light); this.sun.intensity = m.power; this.m.final.uniforms.tint.value.set(...m.tint); this.m.final.uniforms.sat.value = m.sat;
    this.env?.dispose(); const pm = new THREE.PMREMGenerator(this.r); this.env = pm.fromScene(this.envScene, 0.02, 1, 5000).texture; pm.dispose(); this.scene.environment = this.env; this.scene.environmentIntensity = m.env;
  }
  #passes() {
    const T = () => ({ value: null }), N = shared, M4 = () => ({ value: new THREE.Matrix4() });
    this.m = {
      cloud: fsMat(CLOUDS, { ...PU, tNoise: N.tNoise, tDepth: N.tDepth, invVP: M4(), cam: { value: C() }, sun: N.sun, time: N.time, steps: { value: 30 }, frame: { value: 0 }, puffs: { value: v4s(PUFFS) }, flash: { value: new THREE.Vector4() } }),
      ao: fsMat(AO, { tDepth: N.tDepth, invP: T(), P: T(), res: { value: V(1, 1) } }),
      combine: fsMat(COMBINE, { ...PU, tScene: T(), tAO: T(), tCloud: T(), tDepth: N.tDepth, resAO: { value: V(1, 1) }, resC: { value: V(1, 1) }, invVP: M4(), cam: { value: C() }, sun: N.sun, haze: N.haze }),
      shaft: fsMat(SHAFT, { tDepth: N.tDepth, tCloud: T(), sunUv: { value: C() }, res: N.res }),
      down: fsMat(DOWN, { t: T(), e: { value: V(1, 1) }, pre: { value: 0 } }),
      up: fsMat(UP, { t: T(), e: { value: V(1, 1) }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }),
      blur: fsMat(BLUR, { t: T(), tDepth: N.tDepth, res: { value: V(1, 1) }, rad: { value: 7 }, nf: N.nf, focus: { value: C(40, 12, 60) } }),
    };
    this.m.final = fsMat(FINAL, { t: T(), tBlur: T(), tBloom: T(), tDepth: N.tDepth, tShaft: T(), res: N.res, time: N.time, ca: { value: 0 }, flash: { value: 0 }, sat: { value: 1 }, vig: { value: 0.55 }, hurt: { value: 0 }, grey: { value: 0 }, dof: { value: 0 }, tint: { value: C(1, 1, 1) }, sunC: N.sunC, waves: { value: v4s(6) }, nf: N.nf, focus: this.m.blur.uniforms.focus });
  }
  resize() {
    const q = TIERS[this.tier], w = innerWidth || 800, h = innerHeight || 600, cap = Math.sqrt(q.px / (w * h));
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, q.dpr, Math.max(cap, 0.5))); this.r.setSize(w, h, false);
    const b = this.r.getDrawingBufferSize(V(0, 0)), W = Math.max(b.x, 2), H = Math.max(b.y, 2); shared.res.value.set(W, H);
    for (const k of ['rs', 'rh', 'rc', 'ra', 'rb', 'rf']) this[k]?.dispose(); this.mips?.forEach(m => m.dispose());
    const mk = (s, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.ceil(W * s)), Math.max(1, Math.ceil(H * s)), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.rs = mk(1, { samples: q.msaa, depthBuffer: true, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.rh = mk(1); this.rc = mk(q.cloud); this.ra = mk(0.5, { type: THREE.UnsignedByteType }); this.rb = mk(0.5); this.rf = mk(0.25);
    this.mips = [0.5, 0.25, 0.125, 0.0625, 0.03125].map(s => mk(s)); shared.tDepth.value = this.rs.depthTexture;
    if (this.sun.shadow.mapSize.x !== q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  setTier(t, manual) { t = clamp(t, 0, 2); if (manual) { this.auto = false; store.set('tier', t); } if (t !== this.tier) { this.tier = t; this.resize(); } }
  // Lower the quality tier when frames stay slow.
  watch(ms) { if (!this.auto || ms > 250 || document.hidden) return; this.slow = ms > 24 ? this.slow + 1 : Math.max(0, this.slow - 0.6); if (this.slow > 100) { this.slow = 0; this.setTier(this.tier - 1); } }
  project(p) { const v = new THREE.Vector3(p.x, p.y, p.z).project(this.cam); return { x: v.x * 0.5 + 0.5, y: v.y * 0.5 + 0.5, z: v.z }; }
  wave(p, strength = 1, speed = 0.5) { const s = this.project(p); if (s.z > 1 || s.z < -1) return; this.waves.push({ x: s.x, y: s.y, t: 0, k: strength, v: speed }); if (this.waves.length > 6) this.waves.shift(); }
  light(p, power = 1, color = 0xffa040) { const l = this.pts[this.ptN = 1 - this.ptN]; l.position.set(p.x, p.y, p.z); l.color.set(color); l.intensity = Math.max(l.intensity, 0) * 0 + 900 * power; }

  render(dt) {
    const { r, m, cam } = this, q = TIERS[this.tier], s = this.sun, S = shared.sun.value; r.info.reset(); shared.time.value += dt; this.frame = (this.frame + 1) % 64;
    for (const p of this.pts) p.intensity *= Math.exp(-dt * 9); this.ca *= Math.exp(-dt * 5); this.flash *= Math.exp(-dt * 9); this.hurt *= Math.exp(-dt * 2.2);
    cam.updateMatrixWorld(); this.sky.position.copy(cam.position);
    // Shadow box follows the action, snapped to whole texels so edges do not crawl.
    const f = this.focus, tx = 240 / q.shadow, rx = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), S).normalize(), uy = new THREE.Vector3().crossVectors(S, rx), a = Math.round(f.dot(rx) / tx) * tx, b = Math.round(f.dot(uy) / tx) * tx;
    s.target.position.copy(rx).multiplyScalar(a).addScaledVector(uy, b).addScaledVector(S, f.dot(S)); s.position.copy(s.target.position).addScaledVector(S, 420); s.target.updateMatrixWorld();
    r.setRenderTarget(this.rs); r.render(this.scene, cam);
    if (q.ao) { const u = m.ao.uniforms; u.invP.value = cam.projectionMatrixInverse; u.P.value = cam.projectionMatrix; u.res.value.set(this.ra.width, this.ra.height); this.#draw(m.ao, this.ra); }
    else { r.setRenderTarget(this.ra); r.setClearColor(0xffffff, 1); r.clear(); r.setClearColor(0, 1); }
    const c = m.cloud.uniforms; c.steps.value = q.steps; c.frame.value = 0; c.cam.value.copy(cam.position); c.invVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    const near = this.puffs.map(p => [p, (p[0] - cam.position.x) ** 2 + (p[1] - cam.position.y) ** 2 + (p[2] - cam.position.z) ** 2]).sort((x, y) => x[1] - y[1]); c.puffs.value.forEach((v, i) => (near[i] ? v.set(...near[i][0]) : v.set(0, 0, 0, 0)));
    const L = this.pts[this.ptN]; c.flash.value.set(L.position.x, L.position.y, L.position.z, L.intensity / 260);
    this.#draw(m.cloud, this.rc);
    let u = m.combine.uniforms; u.tScene.value = this.rs.texture; u.tAO.value = this.ra.texture; u.tCloud.value = this.rc.texture; u.resAO.value.set(this.ra.width, this.ra.height); u.resC.value.set(this.rc.width, this.rc.height); u.invVP.value.copy(c.invVP.value); u.cam.value.copy(cam.position);
    this.#draw(m.combine, this.rh);
    r.autoClear = false; r.setRenderTarget(this.rh); r.render(this.fx, cam); r.autoClear = true;
    const sp = this.project(cam.position.clone().addScaledVector(S, 2000)), facing = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).dot(S); u = m.shaft.uniforms; u.tCloud.value = this.rc.texture; u.sunUv.value.set(sp.x, sp.y, clamp((facing - 0.15) * 2.2)); this.#draw(m.shaft, this.rf);
    if (this.dof) { u = m.blur.uniforms; u.t.value = this.rh.texture; u.res.value.set(this.rb.width, this.rb.height); u.rad.value = this.rb.height / 110; this.#draw(m.blur, this.rb); }
    let src = this.rh; const d = m.down.uniforms;
    this.mips.forEach((mip, i) => { d.t.value = src.texture; d.e.value.set(1 / src.width, 1 / src.height); d.pre.value = i ? 0 : 1.6; this.#draw(m.down, mip); src = mip; });
    const up = m.up.uniforms; for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; up.t.value = s.texture; up.e.value.set(1 / s.width, 1 / s.height); up.k.value = 0.8; this.#draw(m.up, this.mips[i - 1]); }
    const F = m.final.uniforms; F.t.value = this.rh.texture; F.tBlur.value = this.dof ? this.rb.texture : this.rh.texture; F.dof.value = this.dof ? 1 : 0; F.tBloom.value = this.mips[0].texture; F.tShaft.value = this.rf.texture; F.ca.value = this.ca; F.flash.value = this.flash; F.hurt.value = this.hurt; F.grey.value = this.grey;
    this.waves = this.waves.filter(w => (w.t += dt) < 0.9); F.waves.value.forEach((v, i) => { const w = this.waves[i]; w ? v.set(w.x, w.y, w.t * w.v, w.k * (1 - w.t / 0.9) ** 2) : v.set(0, 0, 0, 0); });
    this.#draw(m.final, null);
  }
}
