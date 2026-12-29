const { readScene } = kit;
import {
  voices,
  stamps as designs,
  views,
  names as prefix,
  endings as suffix,
  rack as cards2,
  periods as names4,
  periodInks as dots,
  hours,
  islandInks as colors3
} from "../data/almanac.json";
const { abs, max, min, round, hypot, ceil, atan2, exp, floor, sqrt } = Math,
  { assign } = Object;
const factor = (dt, rate) => 1 - exp(-dt * rate);
const scaleTo = (a, b, rate, dt) => lerp(a, b, factor(dt, rate));
let isles = {},
  courier;
const byName = new Map();
// Prepend declarations before replacing a Three shader slot.
const leafNormal = T.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", "");
function replaceChunk(shader, slot, code, prefix2 = "") {
  const stage = slot.endsWith("_vertex") ? "vertexShader" : "fragmentShader";
  shader[stage] = prefix2 + shader[stage].replace("#include <" + slot + ">", code);
}
function afterChunk(shader, slot, code, prefix2) {
  replaceChunk(shader, slot, "#include <" + slot + ">\n" + code, prefix2);
}
const uniform = (value) => ({ value });
// Shared expressions keep the horizon, water and interior lighting in phase.
const viewVectorGL = "(vec4(vViewPosition,0.)*viewMatrix).xyz";
const worldPointGL = `cameraPosition-${viewVectorGL}`;
const worldNormalGL = "normalize((vec4(normal,0.)*viewMatrix).xyz)";
const facingGL = "dot(normal,normalize(vViewPosition))";
const sunGL = (am, ev) =>
  `normalize(vec3(-6.8+${am}*11.8+2.8*${ev},5.64+.96*${am}-3.14*${ev},-8.9+.9*(${am}+${ev})))`;
const roomSun = sunGL("roomSuns.x", "roomSuns.z");
const noiseGL = (p = "gl_FragCoord.xy") => `fract(52.982*fract(dot(${p},vec2(.06711056,.00583715))))`;
const hashGL = `float hash(vec2 p){return ${noiseGL("p")};}`;
var bearing = `
 const vec3 lantern=vec3(-5.5,9.02,-53.);
 vec3 opticAxis(float t){
   float a=.464*t+.907;
   return normalize(vec3(cos(a),-.055,sin(a)));
 }
`;
var seaFog =
  bearing +
  `
 // Integrate a soft, finite cone along the visible camera segment. The
 // closest intersection is bounded by the opaque depth of this pixel.
 float shaft(vec3 v,float reach,vec3 origin,vec3 axis){
   float proj=dot(v,axis),span=max(.001,1.-proj*proj);
   float middle=(proj*dot(axis,origin)-dot(v,origin))/span, s=clamp(middle,0.,reach);
   vec3 delta=origin+v*s;
   float z=dot(axis,delta);
   if(z<.3||z>82.)return 0.;
   float r=.339+.074*z;
   vec3 off=delta-axis*z;
   float rr=dot(off,off)/(r*r), edge=exp(-1.86*rr)+.144*exp(-rr*.335);
   float ramp=smoothstep(.31,1.54,z)*(1.-smoothstep(25.,82.,z)), nearFade=smoothstep(.0,.6,reach);
   float phase=.79+.45*proj*proj+.35*max(0.,-proj);
   return nearFade*ramp*phase*edge/(1.+z*.056);
 }
 float lighthouse(vec3 pos,vec3 line,float reach,float t){
   vec3 cam=pos-lantern, axis=opticAxis(t);
   float near=clamp(-dot(cam,line),0.,reach);
   vec3 closest=cam+line*near;
   float halo=exp(-.62*dot(closest,closest)), flash=pow(abs(dot(normalize(cam),axis)),42.);
   float fog=shaft(line,reach,cam,axis)+.76*shaft(line,reach,cam,axis*vec3(-1.,1.,-1.));
   return (fog*.537+halo*(.157+.68*flash))*(1.-smoothstep(91.,149.,length(cam)));
 }
`;
var vs = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
var head = `
 varying vec2 v;
 uniform sampler2D dep;
 uniform vec2 stepUV,proj,framing;
#if FOLLOW_VIEW
 uniform float nearPlane;
 #else
 #define nearPlane .04
 #endif
 float eyeDepth(vec2 uv){return nearPlane/(1.-texture2D(dep,uv).x*(1.-nearPlane/440.));}
 vec3 eye(vec2 uv){return vec3((uv*2.-1.+framing)*proj,-1.)*eyeDepth(uv);}
 ${hashGL}
`;
var gather =
  head +
  `
 #include <packing>
 uniform sampler2D occluder;
 uniform mat4 eyeToLight,cameraWorld;
 uniform float density, seaMist;
 uniform vec3 sunAim;
 void main(){
   vec3 p=eye(v);
   float d=-p.z, jitter=hash(gl_FragCoord.xy), broad=0.,contact=0.;
   // Reconstruct the local plane using the shorter derivative across discontinuities.
   if(d<59.){
     vec3 dx=eye(v+vec2(stepUV.x,0))-p,dx2=p-eye(v-vec2(stepUV.x,0));
     vec3 dy=eye(v+vec2(0,stepUV.y))-p,dy2=p-eye(v-vec2(0,stepUV.y));
     vec3 n=normalize(cross(abs(dx.z)<abs(dx2.z)?dx:dx2,abs(dy.z)<abs(dy2.z)?dy:dy2));
     float rad=clamp(d*.063,.117,1.375);
     vec2 off=vec2(cos(6.283185*jitter),sin(6.283185*jitter)), radius=.5*rad/(d*proj);
     for(int i=0;i<AO_TAPS;i++){
       float k=(float(i)+.53)/float(AO_TAPS);
       vec2 q=v+off*(.024+.976*k*k)*radius;
       vec3 dp=eye(q)-p;
       float l=length(dp), occl=max(0.,(dot(n,dp)-.00035*d)/max(.0001,l)-.072);
       broad+=occl*(1.-smoothstep(.13*rad,1.31*rad,l));
       contact+=occl*(1.-smoothstep(.04*rad,.29*rad,l));
       off=mat2(-.737369,.67549,-.67549,-.737369)*off;
     }
   }
   float ao=min(.68,(broad*2.16+contact*2.31)/float(AO_TAPS))*(1.-smoothstep(25.,59.,d)), mist=0.;
   if(density>.005){
     vec3 at=cameraWorld[3].xyz,ray=mat3(cameraWorld)*normalize(p);
     float distance=min(length(p),11.);
     vec3 endP=normalize(p)*distance, start=eyeToLight[3].xyz, change=mat3(eyeToLight)*endP;
     // March only through the room, using the live shadow map. Nearby objects also cut the shafts.
     for(int j=0;j<AIR_TAPS;j++){
       float u=(float(j)+jitter)/float(AIR_TAPS);
       vec3 w=at+ray*distance*u, st=start+change*u;
       float front=smoothstep(-1.48,-1.06,w.z)*(1.-smoothstep(5.04,5.58,w.y));
       float lit=step(st.z,unpackRGBAToDepth(texture2D(occluder,st.xy)));
       mist+=front*lit*(1.-smoothstep(4.8,5.41,abs(w.x)))*(1.-smoothstep(4.,9.,w.z));
     }
     mist*=distance* density/float(AIR_TAPS);
   }else if(seaMist>.002){
     // Marine haze is lit only where a ray clears the landscape. A very
     // short segment covers interior-facing alleys and the gaps between trees.
     vec3 ray=mat3(cameraWorld)*normalize(p);
     float facing=pow(max(0.,dot(ray,sunAim)),5.);
     if(facing>.031){
       float travel=min(21.,length(p));
       vec3 change=mat3(eyeToLight)*(normalize(p)*travel), origin=eyeToLight[3].xyz;
       for(int j=0;j<BAY_TAPS;j++){
         float t=(float(j)+jitter)/float(BAY_TAPS);
         vec3 u=origin+change*t;
         vec2 edge=abs(u.xy-.5);
         float mask=1.-smoothstep(.408,.496,max(edge.x,edge.y));
         float lit=step(u.z-.00032,unpackRGBAToDepth(texture2D(occluder,u.xy)));
         mist+=mix(.63,lit,mask)*(1.-.63*t);
       }
       mist*=travel/float(BAY_TAPS)*seaMist*(facing-.031)*1.032;
     }
   }
   gl_FragColor=vec4(ao,mist,d/(d+10.),1.);
 }
`;
var bilateral =
  head +
  `
 uniform sampler2D nearby;
 uniform vec2 stride;
 void main(){
    vec3 c=texture2D(nearby,v).rgb;
    vec2 oc=c.xy*4.;float sum=4.;
    float d=eyeDepth(v), f=1./(.00068+.00027*min(d,5.));
    for(int i=-3;i<=3;i++){
      if(i==0)continue;
      vec3 a=texture2D(nearby,v+float(i)*stride).rgb;
      float z=(a.b-c.b)*f, w=(4.-abs(float(i)))/(1.+z*z);
      oc+=a.xy*w;sum+=w;
    }
    gl_FragColor=vec4(oc/sum,c.b,1.);
 }
`;
var glow = `
 uniform sampler2D src;
 uniform vec2 stride;
 uniform float extract;
 varying vec2 v;
 vec3 getPixel(float x,float y){
  vec3 c=texture2D(src,v+stride*vec2(x,y)).rgb;
  if(extract<.5)return c;
  float intensity=max(max(c.r,c.g),c.b), tail=smoothstep(.62,1.49,intensity);
  return clamp(c*(tail*.52+max(0.,intensity-1.1)*.13),0.,5.);
 }
 void main(){
   vec3 c=getPixel(0.,0.)*4.;
   c+=2.*(getPixel(-1.,0.)+getPixel(1.,0.)+getPixel(0.,-1.)+getPixel(0.,1.));
   c+=getPixel(-1.,-1.)+getPixel(-1.,1.)+getPixel(1.,-1.)+getPixel(1.,1.);
   gl_FragColor=vec4(c*.0625,1.);
 }
`;
var develop =
  head +
  seaFog +
  `
 uniform sampler2D picture,localLight,smallGlow,bigGlow,wideGlow;
 uniform float fade,night,sunset,morning,saturation;
 uniform vec3 scatter;uniform mat4 cameraWorld;uniform float t;
 vec3 film(vec3 c){
   // A smooth shoulder keeps texture in both white glaze and bright exterior plaster.
   c=max(vec3(0.),c-.003);
   vec3 t=(c*(1.262*c+1.147))/(c*(1.128*c+1.719)+.995);
   return pow(max(t,vec3(.00002)),vec3(.451));
 }
 void main(){
   vec3 color=texture2D(picture,v).rgb;
   float depth=eyeDepth(v);
   vec4 local=texture2D(localLight,v);
   float edge=abs(local.z-depth/(10.+depth)), localAO=local.r*(1.-smoothstep(.002,.019,edge));
   color*=max(vec3(.28),1.-localAO*vec3(.84,.911,.976));
   vec3 sheen=texture2D(smallGlow,v).rgb*.068+texture2D(bigGlow,v).rgb*.085+texture2D(wideGlow,v).rgb*.113;
   color+=sheen*vec3(1.04,.99,.945)*(.86+.63*night);
   color+=scatter*local.g;
   if(night>.002){
      vec3 point=mat3(cameraWorld)*vec3((v*2.-1.+framing)*proj,-1.)*depth;
      float beam=lighthouse(cameraWorld[3].xyz,normalize(point),length(point),t);
      color+=vec3(1.12,.764,.348)*night*beam;
   }
   vec3 rgb=film(color*(1.047+.114*night));
   float l=dot(rgb,vec3(.214,.715,.071));
   rgb=mix(vec3(l),rgb,saturation*(1.048+.026*night));
   rgb=mix(rgb,rgb*vec3(1.036,.992,.984),sunset);
   rgb+=vec3(.027,.022,.02)*(.94-.69*night);
   rgb*=1.014-.178*dot(v-.5,v-.5);
   rgb+=(hash(gl_FragCoord.xy)-.5)*.009;
   gl_FragColor=vec4(mix(rgb,vec3(.995,.95,.84),fade),1.);
 }
`;
const screenMaterial = (fs, uniforms3, defines = {}) =>
  new T.ShaderMaterial({
    fragmentShader: fs,
    vertexShader: vs,
    uniforms: uniforms3,
    defines,
    depthTest: false,
    depthWrite: false
  });
function createLens() {
  const res = () =>
    new T.WebGLRenderTarget(4, 4, { type: target.texture.type, depthBuffer: false, stencilBuffer: false });
  const capture = res(),
    hblur = res(),
    soft = res(),
    levels = Array.from({ length: 4 }, res);
  const el = uniform,
    post = new T.Scene(),
    pcam = new T.Camera();
  const common = {
    nearPlane: el(0.04),
    framing: el(new T.Vector2()),
    stepUV: el(new T.Vector2()),
    dep: el(target.depthTexture),
    proj: el(new T.Vector2())
  };
  const sample = screenMaterial(
    gather,
    {
      ...common,
      occluder: el(null),
      cameraWorld: el(camera.matrixWorld),
      eyeToLight: el(new T.Matrix4()),
      density: el(0),
      seaMist: el(0),
      sunAim: el(V())
    },
    { AO_TAPS: hi ? 26 : 15, AIR_TAPS: hi ? 24 : 12, BAY_TAPS: hi ? 15 : 8 }
  );
  const blur = screenMaterial(bilateral, {
    ...common,
    nearby: el(capture.texture),
    stride: el(new T.Vector2())
  });
  const spread2 = screenMaterial(glow, {
    src: el(target.texture),
    stride: el(new T.Vector2()),
    extract: el(1)
  });
  const grade = screenMaterial(develop, {
    ...common,
    cameraWorld: el(camera.matrixWorld),
    t: time,
    picture: el(target.texture),
    localLight: el(soft.texture),
    smallGlow: el(levels[1].texture),
    bigGlow: el(levels[2].texture),
    wideGlow: el(levels[3].texture),
    scatter: el(new T.Color()),
    fade,
    night,
    morning,
    sunset,
    saturation
  });
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), sample);
  screen.frustumCulled = false;
  post.add(screen);
  function syncLens() {
    const following = Number(!!courier?.third);
    if (sample.defines.FOLLOW_VIEW !== following)
      for (const mat of [sample, blur, grade]) {
        mat.defines.FOLLOW_VIEW = following;
        mat.needsUpdate = true;
      }
  }
  function run(m, t) {
    screen.material = m;
    drawTo(t, post, pcam);
  }
  return {
    resize(w2, h2) {
      const k = hi ? min(0.69, 1344 / max(w2, h2)) : 0.515;
      for (let t of [capture, hblur, soft]) t.setSize(ceil(w2 * k), ceil(h2 * k));
      const scaled = (n, i) => max(1, ceil(n / (2 << i)));
      levels.forEach((t, i) => t.setSize(scaled(w2, i), scaled(h2, i)));
      common.stepUV.value.set(1 / w2, 1 / h2);
    },
    draw() {
      drawTo(target);
      syncLens();
      common.nearPlane.value = camera.near;
      const projection = camera.projectionMatrix.elements;
      common.framing.value.fromArray(projection, 8);
      common.proj.value.set(1 / projection[0], 1 / projection[5]);
      const uniforms3 = sample.uniforms;
      uniforms3.occluder.value = sun.shadow.map?.texture || null;
      uniforms3.eyeToLight.value.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld);
      const c = camera.position;
      uniforms3.density.value =
        sun.shadow.map && abs(c.x) < 5.5 && c.z > -1.7 && c.z < 10.23 && c.y < 5.58
          ? 0.132 * (1 - night.value)
          : 0;
      uniforms3.sunAim.value.copy(sun.position).sub(sun.target.position).normalize();
      uniforms3.seaMist.value =
        sun.shadow.map && !uniforms3.density.value && c.y < 28 ? 0.078 * (1 - night.value) : 0;
      grade.uniforms.scatter.value.copy(sun.color).multiplyScalar(0.055 + sunset.value * 0.055);
      run(sample, capture);
      for (const pass of [hblur, soft]) {
        blur.uniforms.nearby.value = pass === hblur ? capture.texture : hblur.texture;
        blur.uniforms.stride.value.set(
          pass === hblur ? 1 / capture.width : 0,
          pass === soft ? 1 / capture.height : 0
        );
        run(blur, pass);
      }
      let source2 = target;
      for (let t of levels) {
        spread2.uniforms.src.value = source2.texture;
        spread2.uniforms.stride.value.set(1.31 / source2.width, 1.31 / source2.height);
        spread2.uniforms.extract.value = source2 === target ? 1 : 0;
        run(spread2, t);
        source2 = t;
      }
      run(grade, null);
    }
  };
}
