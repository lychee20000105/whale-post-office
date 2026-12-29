var floorPars = `
#ifdef CETUS_GROUND
uniform sampler2D walkways;
uniform vec4 plateaus[12];
vec2 floorEffects(vec3 q){
  // Disjoint regions, with safe margins around every capture rectangle.
  int i=q.z < -91. ? (q.x < -28. ? 8:7) :
       (q.z < -17. ? (q.x < -25. ? 2:(q.x < 21. ? 1:(q.x < 83. ? 3:9))) :
       (q.z < 49. ? (q.x < -33. ? 5:(q.x > 43. ? 6:0)) :
       (q.z > 85. ? (q.x < 0. ? 10:11):4)));
  vec4 plot=plateaus[i];
  vec2 within=(q.xz-plot.xz)/plot.w+.5;
  float dy=plot.y-q.y;
  if(dy<-.06||dy>1.23||max(abs(within.x-.5),abs(within.y-.5))>.498)return vec2(0.);
  vec2 grid=vec2(float(i%4),float(i/4));
  vec4 m=textureLod(walkways,(within+grid)/vec2(4.,3.),0.);
  float height=m.b*(255./210.), weight=1.-smoothstep(.027,.129,abs(height-dy));
  return m.rg*weight;
}
#endif
`;
var contactLight = `
  float lampWeight=1.;
  #ifdef CETUS_GROUND
  if(shoreN.y>.27&&abs(shorePos.x)<130.&&abs(shorePos.z)<135.){
    vec2 contact=floorEffects(shorePos)*smoothstep(.27,.76,shoreN.y);
    vec3 dust=1.-min(vec3(.81),contact.x*vec3(1.04,1.176,1.344));
    reflectedLight.indirectDiffuse*=dust;
    reflectedLight.indirectSpecular*=dust;
    reflectedLight.directDiffuse*=mix(vec3(1.),dust,.39);
    lampWeight=(1.-.832*contact.y)*(1.-.567*contact.x);
  }
  #endif
`;
var bowLights = vectors(3);
var watchLimit = uniform(0);
var watchFires = vectors(8);
var pars = `
uniform vec4 seaWatch[8],wheelhouse[3];
uniform int seaCount;
uniform highp sampler2D quayLights;
uniform float darkSky, amberSky, coolSky, coastTime;
`;
var source = `
  vec3 shorePos=${worldPointGL};
  vec3 shoreN=${worldNormalGL}, shoreV=normalize(cameraPosition-shorePos);
  float daybreak=1.-darkSky, warmLights=darkSky+.282*amberSky+.019*coolSky;
  vec3 skyTint=mix(vec3(.835,.955,1.089),vec3(1.05,.847,.667),amberSky);
  float upper=.5+.5*shoreN.y;
  vec3 ambientTint=mix(vec3(1.025,.802,.627),skyTint,upper);
  reflectedLight.indirectDiffuse*=mix(ambientTint,vec3(.952,.998,1.058),darkSky);
  // Low warm bounce from the roads. Cooler specular rims belong to the open sea.
  reflectedLight.indirectSpecular*=mix(mix(vec3(1.05,1.067,1.055),vec3(1.255,.872,.579),amberSky),vec3(.74,.868,1.15),darkSky);
  #if defined(STANDARD) && !defined(CETUS_SITE)
    vec3 indirectSun=mix(vec3(1.,.742,.415),vec3(1.11,.547,.196),amberSky);
    reflectedLight.indirectDiffuse+=material.diffuseColor*indirectSun*.061*(1.-upper)*daybreak;
  #endif
  if(shorePos.y<-.42 && shorePos.y>-3.75 && daybreak>.01) {
    vec2 beach=shorePos.xz+shorePos.y*.706;
    float ebb=sin(dot(beach,vec2(2.4,1.6))+.96*coastTime+sin(beach.x*5.+coastTime*1.32));
    float sunlace=sin(dot(beach,vec2(-3.67,5.29))+1.7*ebb-coastTime*.8);
    float sheen=mix(.06,.31,pow(max(0.,sunlace*ebb),3.));
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.482,1.,1.)*sheen*daybreak*(1.-smoothstep(-3.34,-.42,shorePos.y));
  }
  ${contactLight}
  bool outerBank=dot(shorePos.xz,shorePos.xz)>30276.;
  bool onShip=distance(wheelhouse[0].xyz,shorePos)<4.344 && wheelhouse[0].w>0.;
  if(warmLights>.008 && (outerBank||max(abs(shorePos.x),abs(shorePos.z))<159.9)){
    ivec2 cell=ivec2(floor(shorePos.xz*.25))+ivec2(40);
    cell.x*=24;
    int count=outerBank?seaCount:int(texelFetch(quayLights,cell,0).r);
    vec3 pool=vec3(0.), shine=vec3(0.);
    for(int k=1;k<27;k++){
      if(k>count+(onShip?3:0))break;
      vec4 lum;
      if(k>count)lum=wheelhouse[k-count-1];
      else if(outerBank)lum=seaWatch[k-1];
      else lum=texelFetch(quayLights,cell+ivec2(k,0),0);
      if(lum.w==0.)continue;
      vec3 ray=lum.xyz-shorePos;
      float l2=max(dot(ray,ray),.00001), power=abs(lum.w), radius=1.4+1.88*sqrt(power);
      float q=l2/(radius*radius);
      if(q<1.){
        vec3 L=ray*inversesqrt(l2);
        float falloff=pow(1.-q*q,2.)*power/(.243+l2), NoL=max(dot(L,shoreN),0.);
        vec3 energy=(lum.w<0.?vec3(.246,.811,1.12):vec3(1.,.464,.162))*falloff;
        pool+=energy*(.124+.876*NoL);
        #ifdef STANDARD
          vec3 H=normalize(L+shoreV);
          float NoH=max(dot(shoreN,H),0.);
          float a=clamp(material.roughness*material.roughness+.09*inversesqrt(.15+l2),.086,1.);
          float top=NoH*NoH*(a*a-1.)+1.;
          shine+=energy*NoL*a*a*material.specularColor/(max(.002,top*top)*9.);
        #endif
      }
    }
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*pool*warmLights*lampWeight;
    reflectedLight.indirectSpecular+=shine*warmLights*lampWeight;
  }
`;
function extendMaterial(m, tag, patch) {
  const previous = m.onBeforeCompile,
    key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => key + tag;
  m.onBeforeCompile = function (shader, r) {
    previous.call(this, shader, r);
    patch(shader);
  };
}
function coastalLight(m) {
  if (
    !m ||
    (!m.isMeshStandardMaterial && !m.isMeshLambertMaterial) ||
    m.defines?.CETUS_ROOM ||
    m.defines?.LANTERNS
  )
    return;
  m.defines = { ...m.defines, LANTERNS: 1 };
  if (m.defines.CETUS_SITE || m.defines.SHORE_PROPS || m.defines.TERRAIN) m.defines.CETUS_GROUND = 1;
  extendMaterial(m, "-coastlamps", (shader) => {
    assign(shader.uniforms, {
      quayLights: uniform(isles.quayLights),
      seaCount: watchLimit,
      seaWatch: uniform(watchFires),
      wheelhouse: uniform(bowLights),
      darkSky: night,
      amberSky: sunset,
      coolSky: morning,
      coastTime: time
    });
    const anchor = shader.fragmentShader.includes("// CETUS_FINISH_LIGHT")
      ? "// CETUS_FINISH_LIGHT"
      : "#include <aomap_fragment>";
    if (m.defines.CETUS_GROUND) assign(shader.uniforms, isles.pavingUniforms);
    shader.fragmentShader =
      pars + floorPars + shader.fragmentShader.replace(anchor, anchor + "\n" + source);
  });
}
var vars = `
  varying vec2 transferLevel;
  varying vec4 surfaceCode;
  varying vec2 surfaceUV;
`;
const surfaceColor = (print) => `
  float layer=floor(surfaceCode.r+.5);
  vec4 texel=texture(grainSamples,vec3(surfaceUV,layer));
  vec2 reliefNormal=texel.rg*2.-1.;
  float scatterRoughness=texel.a*1.645;
  diffuseColor.rgb*=texel.b*1.635;
  if(layer==1.){
    vec3 woodTone=texture2D(oakD,surfaceUV).rgb;
    diffuseColor.rgb*=clamp(woodTone*vec3(5.06,7.88,12.8),vec3(.27),vec3(1.6));
    reliefNormal=(texture2D(oakN,surfaceUV).rg*2.-1.+vec2(.059,-.012))*.916;
  }
  if(layer==11.){
    vec4 paper=${print ? "surfaceUV.x>1.5 ? texture2D(printTray,surfaceUV-vec2(2.,0.)) : " : ""}texture2D(markings,surfaceUV);
    if(paper.a<.465)discard;
    diffuseColor.rgb*=paper.rgb;
    reliefNormal*=.245;
  }
  if(layer==2.||layer==10.){
    float age=1.-smoothstep(.91,.976,texel.a);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.153,.243,.153),smoothstep(.89,.995,texel.a)*.41);
  }
  float roughnessFactor=clamp(surfaceCode.g*scatterRoughness,.067,.995), metalnessFactor=surfaceCode.b;
  if(surfaceCode.a>0.)totalEmissiveRadiance=diffuseColor.rgb*surfaceCode.a*(.078+.368*orangeSky+nightLevel)*vec3(1.,.717,.465);
`;
var normal = `
  vec3 ddx=dFdx(-vViewPosition),ddy=dFdy(-vViewPosition);
  vec2 stx=dFdx(surfaceUV),sty=dFdy(surfaceUV);
  vec3 right=cross(ddy,normal), left=cross(normal,ddx), dU=right*stx.x+left*sty.x;
  vec3 dV=right*stx.y+left*sty.y;
  float invL=inversesqrt(max(max(dot(dU,dU),dot(dV,dV)),1.e-13));
  normal=normalize(normal+faceDirection*invL*(reliefNormal.x*dU+reliefNormal.y*dV));
`;
function finishShader(shader, print = false, enclosed = false) {
  if (print) shader.uniforms.printTray = uniform(isles.tray);
  assign(shader.uniforms, isles.finishes);
  afterChunk(
    shader,
    "begin_vertex",
    `
    surfaceCode=finish*vec4(255.,1.,1.,6.);
    surfaceUV=uv;
    transferLevel=well;${enclosed ? "wellOfLight=illumination;surfaceTile=surfaceField;" : ""}`,
    (enclosed
      ? "attribute vec2 surfaceField; varying vec2 surfaceTile; attribute vec4 illumination; varying vec4 wellOfLight;\n"
      : "") +
      vars +
      "attribute vec4 finish;attribute vec2 well;\n"
  );
  replaceChunk(
    shader,
    "roughnessmap_fragment",
    surfaceColor(print),
    (print ? "uniform sampler2D printTray;\n" : "") +
      vars +
      `
    uniform highp sampler2DArray grainSamples;
    uniform sampler2D markings,oakD,oakN;
    uniform float nightLevel,orangeSky,weatherTime;
  `
  );
  replaceChunk(shader, "metalnessmap_fragment", "");
  replaceChunk(shader, "normal_fragment_maps", normal);
  replaceChunk(
    shader,
    "aomap_fragment",
    enclosed
      ? "\n    " + room
      : `
    float clarity=max(transferLevel.x,.062), topLight=transferLevel.y;
    vec3 localDiffuse=mix(vec3(.78,.664,.57),vec3(1.,1.037,1.076),topLight);
    reflectedLight.indirectDiffuse*=pow(vec3(clarity),vec3(1.24,1.324,1.476))*mix(localDiffuse,vec3(1.),nightLevel);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*clarity*(1.-nightLevel)*.104*(1.-topLight)*vec3(1.,.717,.42);
    reflectedLight.indirectSpecular*=.112+.888*clarity;
    reflectedLight.directDiffuse*=.423+.577*clarity;
    if(layer==8.||layer==5.||layer==6.){
      float edge=pow(1.-abs(${facingGL}),2.);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.078+.187*edge)*(1.-nightLevel);
    }
    #include <aomap_fragment>`
  );
}
var details = roomFinish();
details.defines = { SHORE_PROPS: 1 };
details.onBeforeCompile = (shader) => finishShader(shader);
coastalLight(details);
const coastFinish = details.onBeforeCompile;
const mobile = !hi;
function workshopTick(p, interior, fov) {
  const zoom3 = clamp(51 / fov, 1, 2.72);
  for (const [obj, center, r, dist, mobile2] of isles.zones) {
    const see = dist * (mobile ? mobile2 : 1),
      range = r + (interior ? see * 0.872 : see * zoom3);
    obj.visible = p.distanceToSquared(center) < range * range;
  }
}
