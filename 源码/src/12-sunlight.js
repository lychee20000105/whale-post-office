import map from "../bake/outdoor/layout.json";
var portalShade = `
  vec3 vis=texture2D(aoMap,vAoMapUv).rgb, transfer=texture2D(outerIndirect,vAoMapUv).rgb;
  float ambient=max(.066,vis.r);
  vec3 occluded=pow(vec3(ambient),vec3(1.35,1.47,1.61));
  float open=smoothstep(.04,.88,vis.g);
  vec3 timeWeights=vec3(cold,max(0.,1.-cold-late),late);
  float bounced=dot(timeWeights,transfer*transfer)*.254;
  vec3 tint=mix(vec3(1.,.72,.48),vec3(1.,.384,.152),late);
  vec3 skylight=mix(vec3(.541,.632,.758),vec3(1.01,.982,.948),open);
  skylight=mix(skylight,vec3(.92,.958,1.),dark);
  reflectedLight.indirectDiffuse*=occluded*skylight;
  reflectedLight.indirectSpecular*=.12+.88*occluded;
  reflectedLight.indirectDiffuse+=material.diffuseColor*tint*(bounced*.926+(.041+.046*vis.b)*ambient)*(1.-dark);
  reflectedLight.directDiffuse*=.414+.586*occluded;
  // CETUS_FINISH_LIGHT
`;
function fitBuildings(atlas4) {
  if (atlas4.hash !== map.hash) {
    if (DEV) console.warn("Facade lightmaps need baking", atlas4.hash, map.hash);
    return;
  }
  for (const material of atlas4.shaders) {
    material.aoMap = isles.skyMap;
    material.defines.CETUS_SITE = 1;
    const base5 = material.onBeforeCompile;
    material.onBeforeCompile = function (shader, r) {
      base5.call(material, shader, r);
      assign(shader.uniforms, isles.wallLighting);
      afterChunk(
        shader,
        "aomap_pars_fragment",
        "uniform sampler2D outerIndirect;uniform float cold,late,dark;"
      );
      replaceChunk(shader, "aomap_fragment", portalShade);
    };
  }
}
function whalePose(u, level = 0) {
  const loop = u - floor(u),
    a = loop * TAU,
    k = sin(a),
    c = cos(a);
  const breach = clamp((loop - 0.066) / 0.372);
  return {
    a,
    k,
    c,
    x: 10.2 * c,
    z: -27.3 - 4.64 * k,
    pitch: -0.571 * sin(TAU * breach),
    y: level - 0.89 + sin(PI * breach) * 3.044 + 0.17 * sin(3 * a)
  };
}
function contactShadow(out, u, age) {
  const { k, c, x, y, z, pitch } = whalePose(u);
  const tilt = sin(pitch);
  let crossing = clamp((-y * tilt) / (0.049 + tilt ** 2), -4.15, 4.41);
  let local3 = y + tilt * crossing;
  let energy = (1 - ease((local3 - 0.51) / 0.635)) * (0.295 + 0.775 * tilt ** 2 * 3.46);
  const r = hypot(k, 0.46 * c);
  out.set(
    x + (k / r) * crossing,
    z + ((0.46 * c) / r) * crossing,
    1.13 + age * 1.71,
    energy * (1 - ease(age / 2.337))
  );
}
function displace(t, whale, level) {
  isles.phase2.value = t;
  isles.px.value = renderer.domElement.height * 0.5;
  isles.spray2.visible = whale.visible;
  const a = t * TAU;
  isles.animal.value.set(
    whale.position.x,
    whale.position.z,
    atan2(0.46 * cos(a), sin(a)),
    whale.position.y - level
  );
  for (let i = 0; i < 8; i++) contactShadow(isles.wavefront.value[i], t - i * 0.018, i * 0.2826);
}
function wish(position) {
  isles.start.copy(position).sub(isles.origin);
  const d = max(0.1, hypot(isles.start.x, isles.start.z));
  isles.finish2.set((1.43 * isles.start.x) / d, 0.436, (1.43 * isles.start.z) / d);
  isles.start.y -= 0.257;
  isles.peak.set(0.4, 0.74, 0);
  isles.target2.value.set(isles.finish2.x, isles.finish2.z);
  isles.splash2.value = time.value + 0.81;
}
function runPool(t, view3) {
  if (abs(view3.x - isles.origin.x) > 99 || abs(view3.z - isles.origin.z) > 92) return;
  const age = (t - isles.splash2.value + 0.81) / 0.81;
  isles.coin.visible = age >= 0 && age < 1.017;
  if (isles.coin.visible) {
    isles.coin.position
      .lerpVectors(isles.start, isles.finish2, age)
      .addScaledVector(isles.peak, 4 * age * (1 - age));
    isles.coin.rotation.set(15 * age, 0.163, 8.32 * age);
  }
  const attr = isles.drop.geometry.attributes.position;
  for (let i = 0; i < isles.particles.length; i++) {
    const [a, delay, u, atom] = isles.particles[i],
      f = (delay + t * (atom ? 3.43 : 1.72)) % 1;
    if (atom) {
      const k = 0.526 + 0.474 * f,
        r3 = 0.188 + 1.285 * k + 0.041 * u * f;
      const dir2 = a + 0.043 * f * sin(i * 21.3),
        y = 2.422 + 0.787 * k - 2.812 * k * k + u * 0.053 * f;
      attr.setXYZ(i, r3 * cos(dir2), y, r3 * sin(dir2));
      continue;
    }
    const r = 1.47 + f * (0.156 + 0.18 * sin(i * 12.345));
    let angle2 = a + 0.154 * f * u * 0.5;
    const h2 = 0.446 + (0.49 + 0.25 * sin(i * 23.45)) * 4 * f * (1 - f);
    attr.setXYZ(i, r * cos(angle2), h2, r * sin(angle2));
  }
  attr.needsUpdate = true;
}
import lighting from "../bake/maps/lights.json";
import layout3 from "../bake/maps/layout.json";
var sideWindow = new T.RectAreaLight(16773848, 3.6, 4.86, 3.48);
sideWindow.position.set(-5.19, 3.32, 3.22);
sideWindow.lookAt(1, 2.8, 2.34);
scene.add(sideWindow);
var transfer = uniform(new T.Vector3(0, 1, 0));
var practical =
  `
#ifdef USE_AOMAP
  vec3 aperture=texture2D(visibilityMap,vAoMapUv).rgb;
#endif
` +
  T.ShaderChunk.lights_fragment_begin.replace(
    "getPointLightInfo( pointLight, geometryPosition, directLight );",
    `getPointLightInfo( pointLight, geometryPosition, directLight );
  #ifdef USE_AOMAP
     directLight.color *= .145+.855*aperture[UNROLLED_LOOP_INDEX+1];
  #endif`
  );
var indirect = `
  vec3 roomN=inverseTransformDirection(normal,viewMatrix);
  vec3 roomP=${worldPointGL}, toWest=vec3(-5.24,3.24,2.03)-roomP;
  float sideCos=max(0.,dot(roomN,normalize(toWest))), sideLight=sideCos*24./(21.+dot(toWest,toWest));
  float day=1.-roomNight;
  vec3 bounceHue=mix(vec3(1.,.68,.382),vec3(1.,.41,.155),roomSuns.z);
  vec3 skyHue=mix(vec3(.72,.838,1.),vec3(1.,.685,.43),roomSuns.z);
  float visibility=.94, windowLight=.18, sunBounce=.058, honey=.26;
  #ifdef USE_AOMAP
    vec3 diffuseTransfer=texture2D(aoMap,vAoMapUv).rgb, solar=texture2D(roomBounce,vAoMapUv).rgb;
    visibility=max(.04,diffuseTransfer.r);
    windowLight=diffuseTransfer.g*.5;
    sunBounce=dot(roomSuns,solar*solar)*.254;
    honey=diffuseTransfer.b;
  #endif
  vec3 softAO=pow(vec3(visibility),vec3(1.52,1.62,1.76)), shading=vec3(.436,.46,.512)*softAO;
  shading*=mix(vec3(1.),vec3(1.13,.997,.906),honey);
  shading+=vec3(.097,.103,.11)*visibility;
  shading=mix(shading,softAO*.92,roomNight);
  reflectedLight.indirectDiffuse*=shading;
  reflectedLight.indirectSpecular*=mix(.12,1.,pow(visibility,1.61));
  vec3 diffuseFill=skyHue*(.442*windowLight+.28*sideLight*visibility*.65)+bounceHue*(sunBounce*1.456+.027*honey*visibility);
  #ifdef USE_AOMAP
    // Reconstruct the window intersection from position in the room. Low frequency
    // shimmer is fixed in world space; the visibility map includes the actual mullions.
    float marine=max(0.,dot(roomN,normalize(vec3(-1.,-.082,.488))));
    vec2 pane=roomP.zy+(roomP.x+5.14)*vec2(.488,-.082);
    float swell=sin(dot(pane,vec2(4.21,11.77))+sin(pane.y*9.21+roomTime*.45)+roomTime*.72);
    float shimmer=sin(pane.y*16.24+sin(pane.x*5.91-roomTime*.83)*1.9+roomTime*.32);
    float streaks=.84+.105*swell+.131*shimmer, west=marine*aperture.r*(.55+.45*visibility)*streaks;
    vec3 glint=mix(vec3(1.12,.923,.642),vec3(1.,.435,.16),roomSuns.z);
    diffuseFill+=glint*west*(.953-.675*roomSuns.x-.36*roomSuns.z);
  #endif
  reflectedLight.indirectDiffuse+=material.diffuseColor*diffuseFill*day;
  reflectedLight.directDiffuse*=mix(vec3(.5)+.5*softAO,vec3(.31)+.69*softAO,roomNight);
  #ifdef VEIN
    float sunlight=abs(dot(roomN,${roomSun}));
    float glaze=pow(1.-abs(${facingGL}),3.);
    reflectedLight.indirectDiffuse+=material.diffuseColor*((.051+.365*sunlight)*mix(vec3(1.16,1.,.438),vec3(.891,.438,.141),roomSuns.z)*day+roomNight*.05)*(.75+.25*visibility);
    reflectedLight.indirectSpecular+=vec3(.049,.063,.032)*glaze*day;
  #endif
  #ifdef COAT
   float softRim=pow(1.-clamp(abs(${facingGL}),0.,1.),2.3);
   vec3 transmission=mix(vec3(1.,.71,.39),vec3(.2,.29,.48),roomNight);
   float sunward=clamp(dot(roomN,normalize(vec3(-.74,.51,-.89)))*.67+.39,0.,1.);
   reflectedLight.indirectSpecular+=softRim*transmission*(.079+.744*sunward)*(material.diffuseColor+.15);
   reflectedLight.indirectDiffuse*=.78+.213*roomN.y;
  #endif
  #ifdef VEIL
   float weave=pow(abs(dot(normalize(vViewPosition),normal)),.78);
   vec3 sunView=${roomSun};
   float passing=.27+.52*abs(dot(sunView,roomN)), wrinkles=.24+.7*weave;
   reflectedLight.indirectDiffuse+=material.diffuseColor*((.23+passing*wrinkles)*mix(vec3(1.19,1.18,1.12),vec3(1.6,.78,.42),roomSuns.z)*day+vec3(.07,.143,.29)*roomNight);
   diffuseColor.a=clamp(diffuseColor.a*(1.18-.25*weave),.0,1.);
  #endif
`;
function lightPost({ hash, shaders, plain }) {
  if (hash === layout3.hash && hash === lighting.hash) {
    for (const material of shaders) material.aoMap = isles.ambientMap;
  } else if (DEV) console.warn("Lighting atlas needs baking", hash, layout3.hash);
  for (const m of [...shaders, ...plain]) {
    m.defines.CETUS_ROOM = 1;
    let before = m.onBeforeCompile;
    m.onBeforeCompile = function (program, r) {
      before.call(m, program, r);
      replaceChunk(program, "envmap_physical_pars_fragment", local);
      assign(program.uniforms, isles.roomLighting);
      program.uniforms.roomSuns = transfer;
      afterChunk(
        program,
        "aomap_pars_fragment",
        "uniform sampler2D roomBounce,visibilityMap;uniform float roomNight,roomTime;uniform vec3 roomSuns;"
      );
      replaceChunk(program, "lights_fragment_begin", practical);
      replaceChunk(program, "aomap_fragment", indirect);
    };
    m.envMap = sunlight;
    m.envMapIntensity *= 6 * 0.86;
  }
}
function roomLight() {
  updateReflections();
  let n = night.value,
    a = morning.value,
    b = sunset.value;
  sideWindow.intensity = (3.16 + 1.08 * a - 0.54 * b) * (1 - n);
  sideWindow.color.set(16774627).lerp(C(16760981), b).lerp(C(14807807), a);
  transfer.value.set(a, max(0, 1 - a - b), b);
}
function softShadows() {
  let source2 = T.ShaderChunk.shadowmap_pars_fragment;
  const start = source2.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )");
  const end = source2.indexOf("#elif defined( SHADOWMAP_TYPE_VSM )", start);
  if (start < 0 || end < 0) return;
  T.ShaderChunk.shadowmap_pars_fragment =
    source2.slice(0, start) +
    `
  #elif defined( SHADOWMAP_TYPE_PCF_SOFT )
    vec2 tex=1./shadowMapSize.xy, uv=shadowCoord.xy;
    float randAngle=6.283185*${noiseGL()};
    vec2 sw=vec2(cos(randAngle),sin(randAngle));
    mat2 golden=mat2(-.737369,.67549,-.67549,-.737369);
    if(shadowRadius<2.){
      // Blocker distance in light space keeps the shadows on joins sharp.
      float gap=0.,hits=0.,nearby=0.;
      for(int j=0;j<6;j++){
        vec2 offset=sw*tex*(.42+float(j)*1.44);
        float delta=shadowCoord.z-unpackRGBAToDepth(texture2D(shadowMap,uv+offset));
        float blocker=step(.000362+length(offset)*.34,delta);
        gap+=delta*blocker;
        hits+=blocker;
        nearby+=step(-.00016,delta);
        sw=golden*sw;
      }
      if(nearby<.5)shadow=texture2DCompare(shadowMap,uv,shadowCoord.z);
      else if(hits>5.5 && gap<.193)shadow=0.;
      else{
        float width=clamp(.044*gap/max(hits,1.),tex.x*1.08,tex.x*8.8), shade=0.;
        for(int j=0;j<14;j++){
          vec2 q=sw*width*sqrt((float(j)+.27)/14.);
          shade+=texture2DCompare(shadowMap,uv+q,shadowCoord.z-.144*length(q));
          sw=golden*sw;
        }
        shadow=shade/14.;
      }
    }else{
    float blocker=0.,count=0.,nearHits=0., margin=shadowRadius*.0014;
    for(int j=0;j<9;j++){
      vec2 q=sw*(float(j)/8.)*margin;
      float hit=unpackRGBAToDepth(texture2D(shadowMap,uv+q)), dist=shadowCoord.z-hit;
      float obj=step(.00048+length(q)*.44,dist);
      blocker+=dist*obj;count+=obj;nearHits+=step(-.000097,dist);sw=golden*sw;
    }
    // Empty windows in the search disk do not need a nineteen-tap filter.
    if(nearHits<.5)shadow=texture2DCompare(shadowMap,uv,shadowCoord.z);
    else if(count>8.5&&blocker<.918)shadow=0.;
    else{
    float penumbra=clamp(.031*blocker/max(1.,count),tex.x*.93,margin*1.5), vis=0.;
    for(int j=0;j<19;j++){
      vec2 q=sw*sqrt((float(j)+.5)/19.)*penumbra;
      float z=shadowCoord.z-length(q)*.129;
      vis+=texture2DCompare(shadowMap,uv+q,z);
      sw=golden*sw;
    }
    shadow=vis/19.;
    }
    }
  ` +
    source2.slice(end);
}
function detailTick(t) {
  isles.petals3.material.color.setScalar(1.23 - night.value * 0.873);
  let p = isles.petalsGeo.attributes.position;
  for (let j = 0; j < isles.particles2.length; j++) {
    let [x, z, y, k] = isles.particles2[j];
    const px = x + sin(t * 0.94 + j) * 1.56,
      pz = z + sin(t * 0.62 - j) * 0.74;
    const sheltered =
      (abs(px - 10) < 2.54 && abs(pz - 63) < 2.54) || (abs(px - 102) < 2.54 && abs(pz - 112) < 2.54);
    p.setXYZ(j, px, sheltered ? -7 : y + 8 - ((k + t * 0.74) % 8), pz);
  }
  p.needsUpdate = true;
  isles.lamplight.intensity = night.value * 11.3;
  isles.postlight.intensity = night.value * 3.4;
}
