function gradient(is, x, z, step) {
  const gx = triangle(is, x - step, z) - triangle(is, x + step, z);
  const gz = triangle(is, x, z - step) - triangle(is, x, z + step);
  return { gx, gz, grade: hypot(gx, gz) };
}
function outcrops(g, is, shade, r) {
  const [cx, cz, rx, rz, h2, flat, style] = is;
  const list = [],
    rockColor = isles.stoneColors,
    variation = TAU * r();
  const tally = floor(rx * rz * 0.157);
  for (let i = 0; i < tally; i++) {
    const a = TAU * r(),
      radius = flat + 0.056 + r() * (0.91 - flat);
    const x = cx + rx * radius * sin(a),
      z = cz + rz * radius * cos(a);
    if (hypot(x - cx, z - cz) < 8.28) continue;
    const y = triangle(is, x, z);
    if (y < sea + 0.356 || y > sea + h2 * 0.928) continue;
    const { gx, gz, grade: slope } = gradient(is, x, z, 0.54);
    if (slope < 0.819 || r() > 0.626 + 0.314 * sin(4 * a + variation)) continue;
    const angle2 = atan2(gx, gz) + 0.211 * (r() - 0.5);
    let u = sin(angle2),
      v = cos(angle2);
    const width = (0.687 + 1.395 * r()) * clamp(0.692 + 0.261 * slope, 0.81, 1.436);
    const height = 0.449 + r() * 0.883 + clamp(slope - 0.73) * 0.764,
      faces = 2 + floor(2 * r());
    const color = C(rockColor[floor(r() * rockColor.length)]);
    for (let j = 0; j < faces; j++) {
      const k = j / faces,
        side = j ? width * (r() - 0.5) * 2 : 0,
        lean = 0.208 * width;
      const X = x + side * v - u * lean,
        Z = z - side * u - v * lean,
        top = triangle(is, X, Z);
      if (top < sea + 0.32 || abs(top - y) > height * 2.08) continue;
      const wide = width * (1 - 0.47 * k),
        tall = height * (0.817 + 0.27 * r());
      const base5 = min(y + 0.183, top) - tall * (0.39 + 0.82 * k);
      const deep = wide * (0.381 + 0.137 * r()) + 0.127;
      const m = instanceMatrix(
        V(X + u * deep * (0.022 + 0.434 * k), base5, Z + v * deep * (0.022 + 0.434 * k)),
        V(wide, tall, deep),
        0.225 + 0.271 * r(),
        angle2,
        0.117 - 0.169 * sin(variation + i),
        "YXZ"
      );
      const tone = color.clone().multiplyScalar((1 - 0.283 * k) * (0.799 + 0.204 * r()));
      if (style === 4 && top > sea + h2 * 0.65) tone.lerp(C(14478837), 0.443);
      list.push([m, tone]);
    }
    shade.push([x, z, width * 1.212, 0.438]);
  }
  if (list.length) plant(g, isles.ledge, list);
}
function plant(parent, geometry, list) {
  const mesh = new T.InstancedMesh(geometry, geometry.surface, list.length);
  list.forEach(([matrix, color], i) => {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, color);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}
function onTrail(x, z, padding = 0.04) {
  const list = isles.cells.get(floor(x / 4) * 1e3 + floor(z / 4));
  if (!list) return false;
  for (let [u, v, h2] of list) if ((x - u) ** 2 + (z - v) ** 2 < (h2 + padding) ** 2) return true;
  return false;
}
var stationY = 0.785,
  stationX = -5.18,
  stationEnd = 6.157;
function rail(a) {
  return V(90 + 28 * sin(a), 4.36 + 2.67 * (1 - cos(a)), 15 + 29 * cos(a));
}
function railGap(x, z) {
  return 28 * abs(hypot((x - 90) / 28, (z - 15) / 29) - 1);
}
function railAt(x, y, z) {
  const a = atan2((x - 90) / 28, (z - 15) / 29),
    h2 = 4.554 + 2.67 * (1 - cos(a));
  return railGap(x, z) < 1.624 && y > h2 - 0.4 ? h2 : -100;
}
function platform(x) {
  return -20 + 27.209 * sqrt(1 - ((10 - x) / 26.223) ** 2);
}
function stationFloor(x, z) {
  return x >= stationX && x <= stationEnd && z >= -5.651 && z <= platform(x) ? 4 + stationY : -100;
}
var trail2 = vectors(16, -50, 0);
var splashes = vectors(7, -50, 0);
var wakeUniforms = {
  courier: uniform(new T.Vector4(1e6, 1e6, 0, 0)),
  cruise: uniform(0),
  trail: uniform(trail2),
  footprints: uniform(splashes)
};
var last = -5,
  nextWake = 0,
  ankle = 0;
function keelWave(x, z, yaw, t, speed) {
  const u = sin(yaw),
    v = cos(yaw);
  wakeUniforms.courier.value.set(x, z, u, v);
  wakeUniforms.cruise.value = clamp(abs(speed) * 0.15);
  if (t - last > 0.12 && abs(speed) > 0.5) {
    let sign = speed < 0 ? -1 : 1;
    trail2[nextWake].set(x - u * 2.66 * sign, z - v * 2.66 * sign, t, clamp(abs(speed) * 0.168));
    last = t;
    nextWake = (nextWake + 1) % trail2.length;
  }
}
function splash(x, z, t, power) {
  splashes[ankle].set(x, z, t, power);
  ankle = (ankle + 1) % splashes.length;
}
var marks = vectors(22, 0, -120);
var latest = uniform(-200);
var nextPrint = 0,
  previousX = 0,
  previousZ = 0,
  stride = 0,
  grounded = false,
  phase = 0;
function footsteps(t, p, riding2) {
  const { x, y, z } = p.p;
  const distance2 = hypot(previousX - x, previousZ - z),
    dx = x - previousX,
    dz = z - previousZ;
  previousX = x;
  previousZ = z;
  const walking = !riding2 && !p.fly && !p.inside;
  if (distance2 > 0.91 || !walking) {
    grounded = false;
    stride = 0;
    return;
  }
  const landing3 = !grounded && p.ground;
  grounded = p.ground;
  if (!grounded) return;
  const wet = y < -1.426,
    snow = y > 6.291,
    beach2 = y < -0.049;
  if (!snow && !beach2) return;
  stride += distance2;
  const pitch = 0.566 + 0.271 * clamp(hypot(p.v.x, p.v.z) * 0.131);
  if (!landing3 && stride < pitch) return;
  if (landing3 && distance2 < 0.004 && !p.wet) return;
  stride = 0;
  phase = phase === 1 ? -1 : 1;
  const angle2 = (distance2 > 0.006 ? atan2(dx, dz) : p.yaw + PI) + phase * 0.079;
  if (wet) return splash(x, z, t, landing3 ? 1.146 : p.wet ? 0.629 : 0.846);
  const a = x + phase * cos(angle2) * 0.116,
    b = z - phase * sin(angle2) * 0.116;
  marks[nextPrint].set(a, b, angle2, t);
  latest.value = t;
  nextPrint = (nextPrint + 1) % marks.length;
}
var treadPars = `uniform sampler2D tread; uniform vec4 imprints[22]; uniform float lastStep;
`;
var treadLight = `
  if((frost>.18||shore>.158)&&gritClose>.04&&surfTime-lastStep<67.){
    float life=mix(12.92,66.,frost);
    for(int i=0;i<22;i++){
      vec4 spot=imprints[i];
      vec2 delta=groundP.xz-spot.xy;
      float age=surfTime-spot.w;
      if(age<0.||age>=life||dot(delta,delta)>.057)continue;
      vec2 heading=vec2(sin(spot.z),cos(spot.z)),lateral=vec2(heading.y,-heading.x);
      vec2 p=vec2(dot(lateral,delta),dot(heading,delta))/vec2(.228,.411)+.5;
      if(max(abs(p.x-.5),abs(p.y-.5))>.498)continue;
      vec4 sole=textureLod(tread,p,clamp(log2(max(.01,distance(cameraPosition,groundP)*.69)),0.,3.8));
      float strength=(1.-smoothstep(.47*life,life,age))*gritClose*max(shore,frost);
      strength*=1.-.917*wash;
      vec2 slope=(sole.xy-.5)*strength, relief=lateral*slope.x+heading*slope.y;
      normal=normalize(normal+mat3(viewMatrix)*vec3(relief.x,0.,relief.y)*(.862+.348*frost));
      diffuseColor.rgb*=1.+strength*(.147*sole.a-.415*sole.b);
      roughnessFactor=mix(roughnessFactor,.332,sole.b*strength);
    }
  }
`;
function groundMaterial() {
  let m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  m.defines.TERRAIN = 1;
  m.onBeforeCompile = (s2) => {
    assign(s2.uniforms, isles.terrainMaps, { surfTime: time, imprints: uniform(marks), lastStep: latest });
    const vars3 = "uniform float surfTime;varying vec3 groundP,groundN;\n";
    afterChunk(
      s2,
      "begin_vertex",
      `
      groundP=position;
      groundN=normal;`,
      vars3
    );
    afterChunk(
      s2,
      "color_fragment",
      `
      vec3 n=normalize(groundN);
      vec2 uvA=groundP.xz*.22, uvB=groundP.xz*.325;
      vec3 blend=pow(abs(n),vec3(4.));
      blend/=dot(blend,vec3(1.));
      vec2 uvX=vec2(groundP.z*.138,groundP.y*.21), uvZ=vec2(groundP.x*.157,groundP.y*.21);
      vec3 rockSample=texture2D(cliffAlbedo,uvX).rgb*blend.x+texture2D(cliffAlbedo,uvZ).rgb*blend.z+texture2D(cliffAlbedo,uvA*.67).rgb*blend.y;
      float stoneNoise=energy(rockSample)/.16, shade=energy(texture2D(fieldAlbedo,uvA*.203).rgb)/.235;
      float cliff=1.-smoothstep(.706,.913,n.y+(shade-1.)*.075);
      float shore=1.-smoothstep(-2.58,-1.94,groundP.y+.135*(stoneNoise-1.)), beachLevel=groundP.y+3.3;
      float tideTime=surfTime*1.39+dot(groundP.xz,vec2(.973,.512));
      float runup=.483+.075*sin(tideTime*.31)+.079*(shade-1.)+.043*(stoneNoise-1.);
      float swash=.121+.104*sin(tideTime)+.036*sin(tideTime*2.327+groundP.x*.47);
      float wet=1.-smoothstep(runup-.14,runup+.035,beachLevel);
      float wash=1.-smoothstep(swash-.071,swash+.06,beachLevel);
      float recede=(1.-smoothstep(.002,.044,abs(beachLevel-swash-(stoneNoise-1.)*.068)))*.49;
      float gritClose=1.-smoothstep(4.5,19.,distance(cameraPosition,groundP));
      float frost=smoothstep(.43,.82,diffuseColor.b);
      vec3 grassTex=texture2D(fieldAlbedo,uvA).rgb, grit=texture2D(beachAlbedo,uvB).rgb;
      vec3 blades=mix(vec3(1.),grassTex*vec3(3.09,4.19,8.6),.51);
      blades*=.79+.183*shade;
      vec3 grains=mix(vec3(1.),grit*vec3(4.39,5.69,9.1),.54), fines=texture2D(beachAlbedo,uvB*3.69).rgb;
      float specks=clamp(energy(fines)*2.5,.37,1.51);
      grains*=mix(1.,.411+.781*specks,.686*gritClose);
      grains*=.947+.077*sin(groundP.x*7.34+groundP.z*11.36+stoneNoise*2.79+shade)*gritClose;
      vec3 relief=mix(mix(blades,vec3(.884+.114*stoneNoise+.077*specks),frost),grains,shore);
      vec3 strata=rockSample*vec3(4.24,6.05,9.93)*(.72+.271*shade);
      // The bands also cross the nearby outcrop meshes.
      float seam=groundP.y+.143*groundP.x+.091*groundP.z+.71*rockSample.r+.389*(shade-1.);
      float strataLine=sin(seam*8.75+.072*sin(seam*4.));
      float fineLine=1.-smoothstep(16.,46.,distance(cameraPosition,groundP));
      float vein=.91+.07*cos(1.91*seam+.17*stoneNoise)+fineLine*(strataLine*.053-.194*pow(max(0.,strataLine),19.));
      float moss=smoothstep(.353,.873,n.y)*smoothstep(.908,1.486,shade+.19*stoneNoise);
      strata*=mix(vec3(1.),vec3(.647,.935,.52),moss)*(vein+.052*(stoneNoise-1.));
      relief=mix(relief,clamp(strata,vec3(.38),vec3(2.33)),cliff*(1.-.67*shore)*(1.-.49*frost));
      diffuseColor.rgb*=relief*mix(vec3(1.),vec3(.462,.512,.579),wet);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.844,.901,.878),recede*gritClose*(.35+.43*specks));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.84,1.06,1.09),.67*(1.-shore)*(1.-cliff)*(1.-frost));`,
      vars3 +
        treadPars +
        `
  uniform sampler2D fieldAlbedo,fieldN,beachAlbedo,beachN,cliffAlbedo,cliffN;
  float energy(vec3 light){return dot(light,vec3(.294,.624,.082));}
  `
    );
    replaceChunk(
      s2,
      "normal_fragment_maps",
      `
    #include <normal_fragment_maps>
    vec2 lawn=texture2D(fieldN,uvA).xy*2.-1., gritN=texture2D(beachN,uvB).xy*2.-1.;
    vec2 pebbles=mix(lawn*.51,gritN*.53,shore), rx=texture2D(cliffN,uvX).xy*2.-1.;
    vec2 rz=texture2D(cliffN,uvZ).xy*2.-1.;
    vec3 rockNormal=vec3(0.,rx.y,rx.x)*blend.x+vec3(rz.x,rz.y,0.)*blend.z+vec3(rz.x,0.,rx.y)*blend.y;
    vec3 bumps=mix(vec3(pebbles.x,0.,pebbles.y),rockNormal*1.032,cliff);
        bumps+=vec3(.088,.006,.145)*cos(groundP.x*7.34+groundP.z*11.36+stoneNoise*1.73+shade)*shore*gritClose;
    normal=normalize(normal+mat3(viewMatrix)*bumps*(1.-.54*frost)*(1.-wash*.661));
    roughnessFactor=mix(roughnessFactor,.237+.109*specks,wet);
    roughnessFactor=mix(roughnessFactor,.155,wash);
    roughnessFactor=mix(roughnessFactor,.521+specks*.156,frost);
    ${treadLight}

   `
    );
  };
  return m;
}
var sea = -3.3,
  mainCount = 12;
function field(x, z) {
  return (
    (sin(x * 0.31 + z * 0.17) +
      0.6 * sin(x * 0.8 - z * 0.59) +
      0.29 * sin(x * 1.8 + z * 1.45) +
      0.14 * cos(x * 4.3 + z * 3.4)) *
    0.49
  );
}
function landHeight(is, x, z) {
  let [cx, cz, rx, rz, h2, flat] = is,
    dx = (x - cx) / rx,
    dz = (z - cz) / rz,
    r = hypot(dx, dz);
  if (r > 1.34) return sea - 3;
  if (r < flat) return sea + h2;
  let f = field(x * 0.72, z * 0.72),
    edge = (r - flat) / (1 - flat);
  let k = edge + (0.13 * f + 0.075 * sin(dx * 6 - dz * 4)) * ease(edge * 2);
  if (is.scarp) {
    const t = atan2(dx, dz),
      a = is.scarp;
    const notch = sin(t * 5 + a) * 0.078 + cos(t * 8 - 1.18 * a) * 0.043 + cos(t * 13 + a * 2.431) * 0.031;
    const ridge = field(x * 0.517 + 43, z * 0.488 - 51);
    const attenuation = ease(7 * edge) * ease((1 - edge) * 4.31);
    k += attenuation * (notch + 0.074 * ridge + 0.029 * sin(edge * 28 + ridge * 2.31 + 0.3 * a));
  }
  let y = h2 * (1 - ease(k * 0.91)) - 0.94 * ease((k - 0.84) * 4);
  return sea + y + min(h2 * 0.17, 1.67) * field(x * 0.53 + 29, z * 0.47) * sin(clamp(edge) * PI) * 0.88;
}
function land(x, z) {
  let y = sea - 2;
  for (let is of isles.islands) {
    if (abs(x - is[0]) < is[2] * 1.35 && abs(z - is[1]) < is[3] * 1.35)
      y = max(y, is.scarp && is.soil ? triangle(is, x, z) : landHeight(is, x, z));
  }
  return y;
}
function bridgeHeight(b, u) {
  return lerp(b.y0, b.y1, u) + 0.86 * sin(u * PI);
}
function bridgeAt(x, z, margin2 = 0) {
  for (let b of isles.bridges) {
    let dx = x - b.x,
      dz = z - b.z,
      u = (dx * b.ux + dz * b.uz) / b.l,
      v = dx * b.uz - dz * b.ux;
    if (u >= -margin2 / b.l && u <= 1 + margin2 / b.l && abs(v) < 1.75 + margin2)
      return bridgeHeight(b, u) + 0.105;
  }
  return -99;
}
function surface(x, z, deck = bridgeAt(x, z)) {
  let y = max(land(x, z), deck, stationFloor(x - 80, z - 35));
  if (x > -5.48 && x < 5.48 && z > -1.6 && z < 10.18) y = max(y, 0);
  for (let [a, b, w2, d, h2] of isles.pads)
    if (abs(a - x) < w2 * 0.5 && abs(b - z) < d * 0.5) y = max(h2, y);
  if (hypot(x - 116, z + 72) < 3.491) y = max(y, 4.547);
  return y;
}
function wall(x, z, w2, d, min2, max2) {
  isles.walls.push({ x, z, dx: w2 * 0.5, dz: d * 0.5, min: min2, max: max2 });
}
function terrain(is, index) {
  let [cx, cz, rx, rz, h2, , style] = is,
    local3 = seeded(1471 + index * 17);
  if (h2 > 0.478 * min(rx, rz)) is.scarp = cos(cx + cz * 5.13) * 4.294;
  const n = is.scarp ? 62 : 51;
  // Reuse the two triangulations. Coordinates stay double precision until written to the grid.
  const grid = isles.grids[n],
    stride = n + 1;
  const p = new T.BufferAttribute(new Float32Array(stride * stride * 3), 3);
  for (let i = 0; i < p.count; i++) {
    const x = cx + ((i % stride) / n - 0.5) * rx * 2.66;
    const z = cz - (floor(i / stride) / n - 0.5) * rz * 2.66;
    p.setXYZ(i, x, max(sea - 1.97, landHeight(is, x, z)), z);
  }
  const g = new T.BufferGeometry()
    .setAttribute("position", p)
    .setAttribute("uv", grid.uv.clone())
    .setIndex(grid.faces.clone());
  g.computeVertexNormals();
  const normal3 = g.attributes.normal,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      z = p.getZ(i),
      y = p.getY(i) - sea,
      n2 = normal3.getY(i);
    let f = field(x * 0.37, z * 0.37) * 0.48 + 0.49,
      color = C(isles.greens[style][0]).lerp(C(isles.greens[style][1]), f);
    let cliff = clamp((0.91 - n2) * 4.5);
    color.lerp(C(9996662).lerp(C(12038310), f), cliff);
    if (style === 4) color.lerp(C(15791871), ease((y - h2 * 0.35) / 5) * ease((n2 - 0.32) * 2));
    color.lerp(C(16439194), 1 - ease((y - 0.52 - 0.4 * f) / 0.62));
    color.multiplyScalar(0.88 + 0.16 * local3());
    colors.push(...color.toArray());
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const mesh = (is.soil = new T.Mesh(g, groundMaterial()));
  mesh.receiveShadow = true;
  isles.world.add(mesh);
  return mesh;
}
function triangle(is, x, z) {
  const positions = is.soil.geometry.attributes.position,
    n = round(sqrt(positions.count)) - 1;
  const rx = (0.5 + (x - is[0]) / (is[2] * 2.66)) * n,
    rz = (0.5 - (z - is[1]) / (is[3] * 2.66)) * n;
  const x0 = floor(rx),
    z0 = floor(rz);
  if (x0 < 0 || x0 >= n || z0 < 0 || z0 >= n) return sea - 2;
  const tx = rx - x0,
    tz = rz - z0,
    k = x0 + (n + 1) * z0;
  const tr = positions.getY(k + 1),
    bl = positions.getY(k + n + 1);
  return tx + tz < 1
    ? positions.getY(k) * (1 - tx - tz) + tr * tx + bl * tz
    : positions.getY(k + n + 2) * (tx + tz - 1) + bl * (1 - tx) + tr * (1 - tz);
}
function groundShadow(is, list) {
  const o = is.soil,
    positions = o.geometry.attributes.position,
    values = o.geometry.attributes.color;
  const scale = is[2] * 2.66,
    n = round(sqrt(values.count)) - 1;
  const occlusion = new Float32Array(values.count);
  for (let [cx, cz, r, a] of list) {
    let u = ((cx - is[0]) / scale + 0.5) * n,
      v = (0.5 - (cz - is[1]) / (2.66 * is[3])) * n;
    let delta = ceil((n / (2.66 * min(is[2], is[3]))) * r);
    for (let j = max(0, floor(v - delta)); j <= min(n, v + delta); j++)
      for (let i = max(0, floor(u - delta)); i <= min(n, u + delta); i++) {
        let k = j * (n + 1) + i,
          x = (positions.getX(k) - cx) / r,
          z = (positions.getZ(k) - cz) / r;
        occlusion[k] = max(occlusion[k], a * ease(1 - x * x - z * z));
      }
  }
  for (let k = 0; k < values.count; k++) {
    let f = occlusion[k];
    values.setXYZ(
      k,
      values.getX(k) * (1 - f),
      values.getY(k) * (1 - 0.94 * f),
      values.getZ(k) * (1 - 0.72 * f)
    );
  }
  values.needsUpdate = true;
}
function scatter(is, index) {
  const [cx, cz, rx, rz, , , style] = is,
    local3 = seeded(14279 + index * 7909);
  const g = group(),
    instances = new Map(),
    shade = [];
  let choose = (arr) => arr[floor(local3() * arr.length)];
  const palettes = isles.treeColors,
    palette = palettes[style];
  function add(geo2, c, x, y, z, w2, t, d, rot = 0, heading = local3() * TAU) {
    if (geo2.ambientShadow) {
      const [radius, slope, alpha, below = Infinity] = geo2.ambientShadow;
      if (t < below) shade.push([x, z, max(radius, w2 * slope), alpha]);
    }
    if (!instances.has(geo2)) instances.set(geo2, []);
    instances.get(geo2).push([instanceMatrix(V(x, y, z), V(w2, t, d), 0, heading, rot), C(c)]);
  }
  let num = round(rx * rz * 0.052);
  for (let i = 0; i < num; i++) {
    let a = local3() * TAU,
      r = 0.26 + local3() * 0.87,
      x = cx + rx * r * cos(a),
      z = cz + rz * r * sin(a),
      y = triangle(is, x, z);
    if (y <= sea - 1 || hypot(x - cx, z - cz) < 8) continue;
    if (bridgeAt(x, z) > -10) continue;
    if (y > sea + 0.587) {
      const { grade } = gradient(is, x, z, 0.46);
      if (grade > 0.824) {
        if (grade < 2.843 && local3() < 0.56) {
          const size = 0.469 + 0.494 * local3();
          for (let j = 0; j < 3; j++) {
            const u = x + local3() - 0.5,
              v = z + local3() - 0.5;
            add(
              isles.farCrown,
              choose(palettes[style === 4 ? 4 : 1]),
              u,
              triangle(is, u, v) + 0.096,
              v,
              size,
              0.51 * size,
              0.853 * size
            );
          }
        }
        continue;
      }
      y -= grade * 0.243;
    }
    if (y < sea + 0.63 || local3() < 0.19) {
      let a3 = 0.25 + local3() * 0.9;
      add(
        isles.boulder,
        choose([9009508, 12163966, 10326916]),
        x,
        y - 0.14,
        z,
        a3,
        a3 * 0.83,
        a3 * 0.86,
        0.34 * local3()
      );
      continue;
    }
    let s2 = 0.6 + local3() * 0.68;
    if (local3() < 0.45) {
      for (let j = 0; j < 4; j++)
        add(
          isles.farCrown,
          choose(palette),
          x + local3() * 0.378,
          y + 0.23 * s2 + local3() * 0.177,
          z + local3() * 0.356,
          0.71 * s2,
          0.54 * s2,
          0.7 * s2
        );
      continue;
    }
    let twist = local3() * TAU;
    const isFir = style === 4 || style === 1 || local3() < 0.19;
    add(isFir ? isles.spruce : isles.hardwood, isFir ? 9992036 : 9790788, x, y, z, s2, s2, s2, 0, twist);
    if (isFir) {
      for (let j = 0; j < 4; j++)
        add(
          isles.farPine,
          style === 4 ? isles.frostColors[j] : style === 3 ? palettes[1][j] : palette[j],
          x,
          y + (j * 0.81 + 2.32) * s2,
          z,
          s2 * (1.5 - j * 0.26),
          s2 * (2.87 - j * 0.32),
          s2 * (1.5 - j * 0.26)
        );
    } else {
      for (let j = 0; j < 7; j++) {
        let a3 = (TAU * j) / 6,
          l = (j === 6 ? 0 : 1.11) * s2;
        add(
          isles.farCrown,
          choose(palette),
          x + cos(a3) * l,
          y + (j === 6 ? 4.15 : 3.37 + local3() * 0.5) * s2,
          z + sin(a3) * l,
          1.5 * s2,
          (1.09 + 0.31 * local3()) * s2,
          1.2 * s2,
          local3() * 0.35 - 0.16
        );
      }
    }
  }
  for (const [shape, list] of instances) plant(g, shape, list);
  shade.push([cx, cz, isles.cache3.get(is.kind).footprint, 0.641]);
  outcrops(g, is, shade, seeded(84217 + index * 5793));
  groundShadow(is, shade);
  isles.regions.push([g, cx, cz, rx, true]);
  return g;
}
function regionVisibility(x, z) {
  for (let [o, cx, cz, r, far] of isles.regions) {
    const d = hypot(x - cx, z - cz);
    o.visible = d < (far ? 163 : 141) + r;
    if (!far || !o.visible) continue;
    const close3 = d < r + (o.userData.isNear ? 48 : 42);
    if (!!o.userData.isNear === close3) continue;
    o.userData.isNear = close3;
    for (let m of o.children) {
      const alternate = close3 ? m.geometry.nearer : m.geometry.farther;
      if (alternate) {
        m.geometry = alternate;
        m.boundingSphere = null;
      }
    }
  }
}
