var empty = new T.DataTexture(new Uint8Array(4), 1, 1);
empty.needsUpdate = true;
const sockets = (r) => assign(r, { field: uniform(empty), intensity: uniform(0) });
function clearField(r) {
  if (!r.field) return;
  r.intensity.value = 0;
  if (r.field.value !== empty) r.field.value.dispose();
  r.field.value = empty;
  r.received = false;
}
// The shell retains its lighting after the room contents have been released.
async function loadField(r, owner, bytes, interior) {
  // Preserve the room's ambient light while loading its directional field.
  const updates = [];
  for (const mesh of [r.geometry, r.contents]) {
    if (!mesh) continue;
    const a = mesh.geometry.attributes,
      base = mesh === r.geometry;
    const source = base ? interior : a;
    if (base && a.surfaceField.array instanceof Uint8Array)
      mesh.geometry.setAttribute("surfaceField", interior.surfaceField.clone());
    for (const name of ["well", "illumination"]) {
      const attr = a[name],
        data = base ? source[name].array : attr.array.slice();
      if (name === "well")
        new Uint16Array(attr.array.buffer, attr.array.byteOffset, attr.count).fill(0x33d4);
      else {
        attr.array.fill(217);
        attr.needsUpdate = true;
      }
      updates.push(() => {
        attr.array.set(data);
        attr.needsUpdate = true;
      });
    }
  }
  const image = new Image();
  image.src = URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
  try {
    await image.decode();
  } finally {
    URL.revokeObjectURL(image.src);
  }
  if (r.detail !== owner || !owner.parent) return;
  for (const update of updates) update();
  r.field.value = atlasTexture(image);
  r.intensity.value = 1;
  r.received = true;
  if (DEV)
    r.baked = [r.geometry, r.contents].every((mesh) => {
      if (!mesh) return true;
      const { position, well, illumination, surfaceField } = mesh.geometry.attributes;
      return (
        [well, illumination, surfaceField].every((a) => a?.count === position.count) &&
        surfaceField.array instanceof Uint16Array
      );
    });
}
function atlasTexture(image) {
  return assign(new T.Texture(image), {
    flipY: false,
    generateMipmaps: false,
    minFilter: T.LinearFilter,
    needsUpdate: true
  });
}
var mixTarget = new T.WebGLRenderTarget(768, 1024, {
  depthBuffer: false,
  ...(floatOK ? { type: T.HalfFloatType } : { colorSpace: T.SRGBColorSpace })
});
var outsideTarget = mixTarget.clone();
outsideTarget.texture.mapping = T.CubeUVReflectionMapping;
scene.environment = outsideTarget.texture;
var sunlight = mixTarget.texture;
sunlight.mapping = T.CubeUVReflectionMapping;
var blend = new T.Vector4(-1, -1, -1, -1),
  view = new T.Camera();
var quad = new T.Mesh(
  new T.PlaneGeometry(2, 2),
  screenMaterial(
    `
    varying vec2 v;
    uniform sampler2D roomDay,roomDawn,roomDusk,roomNight;
    uniform vec4 intensity;
    void main(){
     vec3 c=texture2D(roomDay,v).rgb*intensity.x+texture2D(roomDawn,v).rgb*intensity.y;
     c+=texture2D(roomDusk,v).rgb*intensity.z+texture2D(roomNight,v).rgb*intensity.w;
     gl_FragColor=vec4(c,1.);
    }`,
    { intensity: uniform(blend) }
  )
);
quad.frustumCulled = false;
function updateReflections() {
  const m = morning.value,
    e = sunset.value,
    n = night.value;
  if (max(abs(m - blend.y), abs(e - blend.z), abs(n - blend.w)) < 68e-5) return;
  blend.set(max(0, 1 - m - e - n), m, e, n);
  const last6 = renderer.getRenderTarget();
  for (let i = 0; i < 2; i++) {
    assign(quad.material.uniforms, i ? isles.bayMaps : isles.cabinMaps);
    quad.material.uniformsNeedUpdate = true;
    drawTo(i ? outsideTarget : mixTarget, quad, view);
  }
  renderer.setRenderTarget(last6);
}
var local =
  `
#if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
vec4 reflectedRoom(sampler2D dayCube,vec3 direction,float rough){
  // Project a ray from this surface onto the room envelope instead of
  // treating nearby windows as if they were infinitely far away.
  if(rough<.615){
    vec3 pos=${worldPointGL}, size=vec3(5.24,2.74,5.67);
    vec3 p=clamp(pos-vec3(0.,2.74,4.29),-size+.003,size-.003);
    vec3 hit=(size-sign(direction)*p)/max(abs(direction),vec3(.00001));
    vec3 aperture=p+direction*min(hit.x,min(hit.y,hit.z))+vec3(-.07,.2,2.3);
    direction=normalize(mix(direction,normalize(aperture),.83*(1.-smoothstep(.14,.615,rough))));
  }
  return textureCubeUV(dayCube,direction,rough);
}
#endif
` +
  T.ShaderChunk.envmap_physical_pars_fragment.replaceAll("textureCubeUV( envMap", "reflectedRoom( envMap");
function roomFinish() {
  return new T.MeshStandardMaterial({
    roughness: 0.76,
    vertexColors: true,
    side: T.DoubleSide,
    shadowSide: T.FrontSide
  });
}
var doorway = roomFinish();
doorway.defines = { SHORE_PROPS: 1 };
doorway.onBeforeCompile = (shader) => finishShader(shader, true);
doorway.customProgramCacheKey = () => "ornamentalDoors";
coastalLight(doorway);
var roomShaders = `
  uniform vec4 luminaire[4],skyWindow[4];
  uniform vec3 flame[4];
  uniform float skyEast;
  uniform vec3 roomMid,roomSize;
  uniform vec2 roomCS;
  uniform sampler2D fineField;
  uniform float fieldGain;
  varying vec2 surfaceTile;
  varying vec4 wellOfLight;
`;
var room = `
  vec3 P=${worldPointGL};
  vec3 N=${worldNormalGL}, V=normalize(cameraPosition-P);
  float detail=surfaceTile.x>0.?fieldGain:0.;
  vec3 field=texture2D(fineField,surfaceTile).rgb;
  float sky=mix(transferLevel.g,field.r*.6,detail*.84), openness=mix(transferLevel.x,field.g,detail);
  // Contact darkens the cooler skylight first. Timber and ceramic keep
  // a warmer reflection on the underside instead of going neutral grey.
  float ao=.164+.836*openness*(.72+.28*openness);
  vec3 occlusionTint=vec3(1.052,.899,.755)+vec3(-.052,.101,.245)*ao;
  if(layer==11.)ao=.352+.648*ao;
  float day=1.-nightLevel, glow=max(.0,1.-abs(dot(N,V)));
  vec3 sunTint=mix(vec3(1.,.751,.481),vec3(1.23,.489,.185),orangeSky);
  vec3 skyTint=mix(vec3(.814,.917,1.144),vec3(1.021,.877,.654),orangeSky);
  vec3 indirect=mix(vec3(.036,.063,.115),mix(vec3(.33,.23,.148),vec3(.454,.382,.304),skyEast),day);
  vec3 bounce=(skyTint*(.367+.985*day)*sky+sunTint*(.067+.056*ao)*day)*ao;
  reflectedLight.indirectDiffuse*=indirect*occlusionTint*ao*(.531+.951*sky);
  reflectedLight.indirectDiffuse+=material.diffuseColor*(bounce*occlusionTint + ao*ao*mix(vec3(.021,.034,.065),vec3(.084,.045,.017),day));
  reflectedLight.indirectSpecular*=.233+1.071*ao;
  if(material.roughness<.69){
    vec3 R=reflect(-V,N), glint=vec3(0.);
    for(int j=0;j<4;j++){
       vec4 windowPoint=skyWindow[j];
       if(windowPoint.w<.001)continue;
       vec3 ray=windowPoint.xyz-P;
       float dist=max(.01,length(ray)), viewDot=clamp(dot(ray,R)/dist,0.,1.);
       float cone=clamp(.33*windowPoint.w/dist,.049,.45)+material.roughness*material.roughness*.74;
       float highlight=smoothstep(1.-cone*cone,1.-.029*cone*cone,viewDot);
       float weight=mix(.103,.859,sky)*ao*highlight;
       glint+=skyTint*material.specularColor*weight*(1.85+3.07*day)*(1.1-material.roughness);
    }
    reflectedLight.indirectSpecular+=glint;
  }
  reflectedLight.directDiffuse*=.257+.743*ao;
  reflectedLight.directSpecular*=.273+.727*ao;
  if(layer==8.||layer==5.||layer==6.){
    reflectedLight.indirectDiffuse+=material.diffuseColor*((.031+.179*glow*glow)*day+.013)*ao;
  }
  float lit=.374+.25*orangeSky+.626*nightLevel;
  vec3 pool=vec3(0.), shine=vec3(0.);
  for(int i=0;i<4;i++){
    vec4 lamp=luminaire[i];
    if(lamp.w==0.)continue;
    float energy=abs(lamp.w);
    vec3 delta=lamp.xyz-P;
    float r2=max(.00004,dot(delta,delta));
    vec3 L=delta*inversesqrt(r2);
    float occ=mix(wellOfLight[i],field.b,detail*.865);
    float a=clamp(material.roughness*material.roughness+.086*inversesqrt(.079+r2),.078,1.);
    float NoL=max(0.,dot(N,L));
    vec3 H=normalize(V+L);
    float NoH=max(0.,dot(N,H)), bend=NoH*NoH*(a*a-1.)+1.;
    vec3 tone=flame[i], radiance=tone*(energy/(r2+.123))*(lamp.w<0.?(.826+.174*lit):lit);
    pool+=radiance*(ao*.07+.034+.819*occ*NoL);
    shine+=radiance*a*a*NoL*occ*material.specularColor/max(.005,bend*bend*10.36);
  }
  reflectedLight.indirectDiffuse+=material.diffuseColor*pool*(.391+.609*ao);
  reflectedLight.indirectSpecular+=shine*(.377+.623*ao);
  if(layer==12.)totalEmissiveRadiance=surfaceCode.a*diffuseColor.rgb*(.672+.613*nightLevel);
  #include <aomap_fragment>
`;
var reflection =
  `
#if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
vec4 parallaxRoom(sampler2D dayCube,vec3 dir,float roughness) {
 if(roughness<.67){
  vec3 world=${worldPointGL};
  mat2 toLocal=mat2(roomCS.x,roomCS.y,-roomCS.y,roomCS.x);
  vec3 boxPos=world-roomMid;
  boxPos.xz=toLocal*boxPos.xz;
  boxPos=clamp(boxPos,-roomSize+.001,roomSize-.001);
  dir.xz=toLocal*dir.xz;
  vec3 hit=(roomSize-sign(dir)*boxPos)/max(vec3(1e-5),abs(dir));
  vec3 lookup=boxPos+dir*min(hit.x,min(hit.y,hit.z));
  dir=normalize(mix(dir,normalize(lookup),.831*(1.-smoothstep(.12,.668,roughness))));
  dir.xz=dir.xz*toLocal;
 }
 return textureCubeUV(dayCube,dir,roughness);
}
#endif
` + T.ShaderChunk.envmap_physical_pars_fragment.replaceAll("textureCubeUV( envMap", "parallaxRoom( envMap");
function interiorPaint(r) {
  const m = roomFinish(),
    h2 = r.h;
  assign(m, { envMap: sunlight, envMapIntensity: 1.187, defines: { CETUS_ROOM: 1, ENCLOSED: 1 } });
  const mid = h2.here(0, (r.floor + r.ceiling) / 2, 0);
  const size = V(r.w * 0.5, (r.ceiling - r.floor) * 0.5, r.d * 0.5).multiplyScalar(h2.scale);
  sockets(r);
  r.lamps = vectors(4);
  r.glass = Array.from({ length: 4 }, () => V(1, 0.527, 0.223));
  const windows = r.ports.filter((port) => port.kind === "window");
  const openings = Array.from({ length: 4 }, (_, i) => {
    const f = windows[i];
    return f
      ? new T.Vector4(f.world.x, f.world.y, f.world.z, min(1.823, f.width))
      : new T.Vector4(0, 0, 0, 0);
  });
  m.customProgramCacheKey = () => "residential";
  m.onBeforeCompile = (s2) => {
    finishShader(s2, true, true);
    replaceChunk(s2, "envmap_physical_pars_fragment", reflection, roomShaders);
    assign(s2.uniforms, {
      fineField: r.field,
      fieldGain: r.intensity,
      skyEast: morning,
      luminaire: uniform(r.lamps),
      skyWindow: uniform(openings),
      flame: uniform(r.glass),
      roomCS: uniform(new T.Vector2(h2.cos, h2.sin)),
      roomMid: uniform(mid),
      roomSize: uniform(size)
    });
  };
  return m;
}
function addLamps(r, lights, index = 0) {
  if (index + lights.length > 4) throw Error("Too many practical lights in " + r.h.id);
  const h = r.h;
  for (const [[x, y, z], power, tint = [1, 0.511, 0.199]] of lights) {
    const v = h.here(x, y + r.floor, z);
    r.lamps[index].set(v.x, v.y, v.z, power * h.scale * h.scale);
    r.glass[index++].fromArray(tint);
  }
}
function taskValue(task, key) {
  const value = task[key];
  return typeof value === "function" ? value(task) : value;
}
function respond(task) {
  if (!task) return;
  task.count++;
  courier?.event();
  assign(task, { since: 0, active: !task.active });
  const sound = taskValue(task, "notes");
  if (sound?.length) chime(sound, task.volume || 0.073, task.interval, task.voice, task.delay);
  const text = taskValue(task, "reply");
  if (text) msg(text);
}
function runRoom(r, t, dt) {
  for (const task of r.tasks) {
    task.since += dt;
    task.value = clamp(task.value + (task.active ? 1 : -1) * dt * (task.rate || 1.91));
    task.progress = ease(task.value);
  }
  for (const cb of r.motions) cb(t, dt);
}
function findTask(P2, ray2) {
  let r = P2.room,
    score = Infinity,
    best = null;
  if (!r) return;
  for (let task of r.tasks) {
    const v = task.point.clone().sub(P2.p);
    const d = v.length();
    if (d > (ray2 ? 5.2 : 2.362) * r.h.scale) continue;
    const x = -sin(P2.yaw),
      z = -cos(P2.yaw);
    let cost;
    if (ray2) {
      const sep = ray2.distanceSqToPoint(task.point);
      if (sep > task.radius ** 2) continue;
      cost = sep + 0.009 * d;
    } else {
      const lateral = abs(v.x * z - v.z * x),
        ahead = x * v.x + z * v.z;
      const slope = cos(P2.pitch) * ahead + sin(P2.pitch) * v.y;
      if (ahead < 0.075 || slope < d * 0.464 || lateral > task.radius + 0.316 * ahead) continue;
      cost = d + 0.493 * lateral - 0.269 * slope;
    }
    if (cost < score) {
      best = { task, label: taskValue(task, "label"), dist: d };
      score = cost;
    }
  }
  return best;
}
