function uploadRange(attr, n) {
  attr.clearUpdateRanges();
  if (n) attr.addUpdateRange(0, n);
  attr.needsUpdate = !!n;
}
// Both the shore and the garden reuse instance buffers. Visit nearby islands in draw order.
function updateInstances(meshes, p, reach, margin, place) {
  for (const mesh of meshes) mesh.count = 0;
  isles.islands.forEach((is, i) => {
    if (abs(is[0] - p.x) <= reach + margin * is[2] && abs(is[1] - p.z) <= reach + margin * is[3])
      place(is, i);
  });
  for (const mesh of meshes) {
    const n = mesh.count;
    mesh.visible = n > 0;
    if (n) {
      uploadRange(mesh.instanceMatrix, n * 16);
      if (mesh.instanceColor) uploadRange(mesh.instanceColor, n * 3);
    }
  }
}
function perches(bank, p) {
  for (let spot2 of bank) {
    const d = spot2.center.distanceToSquared(p);
    if (d > 23 * 23) continue;
    spot2.d = d;
    isles.sites.push(spot2);
  }
}
function collectPerches() {
  isles.sites.sort((a, b) => a.d - b.d);
  isles.sites.length = min(48, isles.sites.length);
  const { position, pulse } = isles.sparks.geometry.attributes;
  for (let j = 0; j < isles.sites.length; j++) {
    const { center, seed } = isles.sites[j];
    for (let i = 0; i < 3; i++) {
      const u = seed + 2.262 * i;
      position.setXYZ(
        3 * j + i,
        center.x + 0.876 * cos(u),
        center.y + 0.43 + 0.194 * sin(u * 0.72),
        center.z + 0.866 * sin(u)
      );
      pulse.setX(3 * j + i, u);
    }
    for (let o of isles.wings) o.setColorAt(j, C(isles.pigments[floor(seed * 5) % isles.pigments.length]));
  }
  for (let o of isles.wings) o.instanceColor.needsUpdate = true;
  position.needsUpdate = pulse.needsUpdate = true;
  isles.sparks.geometry.setDrawRange(0, isles.sites.length * 3);
}
function pollinate(p, t, dt) {
  const dusk = night.value + 0.321 * sunset.value;
  isles.sparks.visible = dusk > 0.022 && isles.sites.length > 0;
  const visible = isles.sites.length > 0 && night.value < 0.789;
  isles.bodies.visible = visible;
  for (let o of isles.wings) o.visible = visible;
  if (!visible) return;
  for (let j = 0; j < isles.sites.length; j++) {
    const s2 = isles.sites[j],
      { center: c, seed, is } = s2;
    let d = c.distanceTo(p),
      a = t * (1.156 + 0.236 * cos(seed)) + seed;
    s2.alert = max(ease((1.539 - d) * 1.81), s2.alert - dt * 0.54);
    const flying = max(s2.alert, ease((0.412 + sin(a * 0.587)) * 0.937));
    const r = flying * (0.645 + 0.251 * sin(a * 1.627));
    const x = c.x + r * cos(a * 1.821),
      z = c.z + r * sin(a * 1.366);
    const y =
      max(c.y, triangle(is, x, z) + 0.246) +
      flying * (0.446 + 0.212 * cos(a * 2.63) + 0.136 * sin(5.24 * a)) +
      0.016;
    const size =
      (1 - ease((d - 11.43) / 7.11)) *
      (1 - ease((night.value - 0.212) * 1.746)) *
      (0.732 + 0.179 * sin(seed));
    isles.pose.position.set(x, y, z);
    isles.pose.rotation.set(
      0.252 * sin(a * 4.276) * flying,
      seed + flying * sin(a * 1.713) * 1.81,
      0.394 * sin(a * 3.736) * flying,
      "YXZ"
    );
    isles.pose.scale.setScalar(max(1e-5, size));
    isles.pose.updateMatrix();
    isles.bodies.setMatrixAt(j, isles.pose.matrix);
    const flap =
      1.011 - 0.516 * flying + (0.229 + 0.617 * flying) * sin(t * (26.72 + 4.83 * cos(seed)) + seed);
    for (let k = 0; k < 2; k++) {
      isles.flutter.makeRotationZ(k ? flap : -flap);
      isles.flutter.premultiply(isles.pose.matrix);
      isles.wings[k].setMatrixAt(j, isles.flutter);
    }
  }
  for (let mesh of [isles.bodies, ...isles.wings]) {
    mesh.count = isles.sites.length;
    mesh.instanceMatrix.needsUpdate = true;
  }
}
var rootDeclarations = `
 attribute vec4 anchor,shade;
 uniform float windTime;
`;
var gustShader = `
  vec3 loc=(modelMatrix*vec4(anchor.xyz,1.)).xyz;
  vec2 turn=vec2(cos(shade.w),sin(shade.w));
  vec3 transformed=position;
  transformed.xz=mat2(turn.x,-turn.y,turn.y,turn.x)*position.xz;
  float gust=.415*sin(loc.x*.742+loc.z*.418+windTime*1.32)+.334*sin(2.01*loc.z-.364*loc.x+2.746*windTime);
  float strength=pow(clamp(position.y,0.,1.),2.);
  transformed.xz+=vec2(.498,.123)*strength*(gust+.224);
`;
// Fixed planting cells already exclude the 28 house footprints.
function fieldVisibility(p, fov) {
  const quality = clamp(52 / fov, 1, 1.47);
  if (abs(isles.falloff.value - quality) < 0.071 && isles.lastViewer.distanceToSquared(p) < 3.8) return;
  isles.lastViewer.copy(p);
  isles.falloff.value = quality;
  for (let { obj, a, b, list, center, flowers } of isles.fields) {
    if (center) {
      obj.visible = p.distanceToSquared(center) < (68 * quality + 8.38) ** 2;
      continue;
    }
    let dirty = false,
      visible = 0;
    for (let c of list) {
      const dist = sqrt((p.x - c.x) ** 2 + (p.z - c.z) ** 2) / quality;
      const t = dist > 74 ? 0 : 1 - 0.754 * ease((dist - (flowers ? 46 : 29)) / 32);
      const n = ceil(t * c.a.length * 0.25);
      if (c.end !== n) dirty = true;
      c.end = n;
      visible += n;
    }
    obj.visible = visible > 0;
    if (!dirty) continue;
    let next = 0;
    for (let c of list)
      if (c.end) {
        a.array.set(c.a.subarray(0, 4 * c.end), next);
        b.array.set(c.b.subarray(0, 4 * c.end), next);
        next += 4 * c.end;
      }
    for (const key of [a, b]) uploadRange(key, next);
    obj.geometry.instanceCount = visible;
  }
}
var span = 5,
  currentX = null,
  currentZ = null;
// Each fixed island carries its own local planting exclusions.
function freeGround(x, z, is, i, shrub = false) {
  if (underRoof(x, z, 0.255) || onTrail(x, z, shrub ? 0.217 : 0.072)) return false;
  const dx = x - is[0],
    dz = z - is[1],
    u = abs(dx),
    v = abs(dz);
  if (is.clear) {
    if (dx * dx + dz * dz < is.plaza) return false;
    for (const [left, right, start, end, shrubs] of is.clear) {
      if ((!shrubs || shrub) && dx > left && dx < right && dz > start && dz < end) return false;
    }
    return i !== 6 || railGap(x, z) >= (shrub ? 2.461 : 1.791);
  }
  if (is.kind != null) {
    const {
      clearing: [w, d, r],
      tower
    } = isles.cache3.get(is.kind);
    return !((u < w && v < d && (!tower || dz > 0)) || (r && hypot(dx, dz) < r));
  }
  return true;
}
function slopeSquared(is, x, y, z, step) {
  const dx = triangle(is, x + step, z) - y,
    dz = triangle(is, x, z + step) - y;
  return dx * dx + dz * dz;
}
function spread(tx, tz) {
  const out = [[], [], []],
    x0 = tx * span,
    z0 = tz * span;
  const candidates = isles.islands.filter(
    (a) => a.soil && abs(a[0] - x0 - 2.5) < a[2] * 1.13 + 2.5 && abs(a[1] - z0 - 2.5) < a[3] * 1.13 + 2.5
  );
  if (!candidates.length) return out;
  const solids = isles.walls.filter(
    (w2) => abs(w2.x - x0 - 2.5) < w2.dx + 2.63 && abs(w2.z - z0 - 2.5) < w2.dz + 2.63
  );
  const random3 = seeded((Math.imul(tx, 73856093) ^ Math.imul(tz, 19349663)) + 197363);
  const tint = C(0),
    bud = C(0);
  for (let is of candidates) {
    let i = isles.islands.indexOf(is),
      style = is[6],
      meadow = C(isles.pigments2[style][0]),
      sun2 = C(isles.pigments2[style][1]);
    const n = style === 4 ? 471 : 803;
    for (let k = 0; k < n; k++) {
      let x = x0 + random3() * span,
        z = z0 + random3() * span,
        y = triangle(is, x, z);
      if (y < sea + 1.017 || (style === 4 && y > sea + 9.12) || !freeGround(x, z, is, i)) continue;
      if (solids.some((w2) => y < w2.max + 0.2 && y > w2.min - 0.23 && withinWall(w2, x, z, 0.14)))
        continue;
      if (bridgeAt(x, z) > -12) continue;
      if (slopeSquared(is, x, y, z, 0.161) > 0.0138) continue;
      const radius = field(0.752 * x, 0.782 * z),
        s2 = field(1.936 * x, 2.107 * z);
      if (random3() > 0.826 + 0.37 * s2 + 0.26 * radius) continue;
      let scale = (0.056 + 0.085 * random3()) * (1.07 + 0.529 * radius + 0.139 * s2);
      const bloom = random3();
      let kind = bloom < 0.12 ? 1 : 0;
      tint
        .copy(meadow)
        .lerp(sun2, clamp(0.37 + 0.43 * radius + 0.184 * s2 + 0.312 * random3()))
        .multiplyScalar(0.528 + 0.466 * random3());
      if (kind === 1) {
        scale *= 1.479;
        tint.lerp(bud.set(5871155), 0.48);
      } else if ((bloom > 0.991 && s2 > -0.13) || (radius > 0.634 && s2 > 0.2 && bloom > 0.927)) {
        kind = 2;
        scale = scale * 1.02 + 0.107;
        tint.set(style === 3 ? 16758984 : style === 2 ? 16760389 : s2 > 0.26 ? 16776415 : 16764744);
      }
      out[kind].push(
        x,
        y - (kind === 1 ? 0.004 : 0.009),
        z,
        scale,
        tint.r,
        tint.g,
        tint.b,
        random3() * TAU
      );
    }
  }
  return out.map((a) => new Float32Array(a));
}
function lowMeadow(p, interior) {
  if (interior || p.y > (hypot(p.x, p.z) > 164 ? 49 : 28)) {
    if (currentX !== null) {
      currentX = currentZ = null;
      for (let slot2 of isles.swaths) slot2.reset();
    }
    return;
  }
  const k = floor(p.x / span),
    l = floor(p.z / span);
  if (k === currentX && l === currentZ) return;
  currentX = k;
  currentZ = l;
  const ids = new Set(),
    cache = isles.patches2;
  for (let slot2 of isles.swaths) slot2.reset();
  // Keep a tile margin for the next step.
  for (let x = k - 4; x <= k + 4; x++)
    for (let z = l - 4; z <= l + 4; z++) {
      const id = x + "," + z;
      ids.add(id);
      if (abs(x - k) > 3 || abs(z - l) > 3) continue;
      if (!cache.has(id)) cache.set(id, spread(x, z));
      const arrays = cache.get(id);
      for (let i = 0; i < 3; i++) isles.swaths[i].append(arrays[i]);
    }
  for (const id of cache.keys()) if (!ids.has(id)) cache.delete(id);
  for (let slot2 of isles.swaths) slot2.upload();
}
function bend(s2, lit) {
  assign(s2.uniforms, { vergeTime: time, vergeEye: isles.eye2, vergeReach: isles.reach });
  replaceChunk(
    s2,
    "begin_vertex",
    `
    vec3 root=instanceMatrix[3].xyz;
    float gap=length(root-vergeEye)/vergeReach, growth=1.-smoothstep(24.,36.,gap);
    float gust=.415*sin(root.x*.742+root.z*.418+vergeTime*1.32)+.334*sin(2.01*root.z-.364*root.x+2.746*vergeTime);
    vec3 transformed=position;
    vec2 wind=vec2(.134,.039)*max(0.,position.y)*position.y*(gust+.232);
    transformed.xz+=transpose(mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))*wind;
    transformed*=growth;`,
    `
  uniform float vergeTime,vergeReach;
  uniform vec3 vergeEye;
  attribute float blossom;
  `
  );
  if (lit) {
    s2.uniforms.vergeDark = night;
    replaceChunk(s2, "color_vertex", `vColor=color*mix(vec3(1.),instanceColor,blossom);`);
    replaceChunk(s2, "normal_fragment_begin", leafNormal, "uniform float vergeDark;\n");
    afterChunk(
      s2,
      "aomap_fragment",
      `reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.122,.131,.058)*(1.-vergeDark);`
    );
  }
}
var zoom = 0;
function populate(is, i) {
  const [cx, cz, rx, rz, h2, , biome] = is;
  const bushes = [],
    shade = [],
    anchors = [],
    blooms = [];
  const random3 = seeded((is.seed ?? i + 259) * 57317 + 421);
  const paving = isles.pads.filter(
    ([x, z, w2, d]) => abs(x - cx) < rx + w2 * 0.5 + 2 && abs(z - cz) < rz + d * 0.5 + 2
  );
  const near2 = isles.walls.filter((b) => abs(b.x - cx) < rx + b.dx + 2 && abs(b.z - cz) < rz + b.dz + 2);
  function ground2(x, z) {
    if (!freeGround(x, z, is, i, true) || bridgeAt(x, z, 0.382) > -99) return;
    if (paving.some(([u, v, w2, d]) => abs(x - u) < w2 * 0.5 + 0.179 && abs(z - v) < d * 0.5 + 0.179))
      return;
    const y = triangle(is, x, z);
    if (y < sea + 1.218 || (biome === 4 && y > sea + h2 * 0.421)) return;
    if (near2.some((b) => withinWall(b, x, z, 0.241) && b.min < y + 1.2 && b.max > y)) return;
    if (slopeSquared(is, x, y, z, 0.267) > 0.041) return;
    return y;
  }
  function patch(x, z, kind, planted = false) {
    let y = ground2(x, z);
    if (y === void 0 || (!planted && anchors.some((a) => (x - a[0]) ** 2 + (z - a[1]) ** 2 < 5.63))) return;
    const choice = floor(random3() * 4),
      warm = biome === 2;
    const count = kind === 0 ? 5 : kind === 3 ? 11 : 14;
    let radius = planted ? 0.699 : 0.642 + 0.486 * random3();
    let scale = planted ? 0.857 : 0.79 + 0.381 * random3();
    const start = bushes.length,
      angle2 = TAU * random3();
    for (let j = 0; j < count; j++) {
      const t = sqrt(j / count),
        a = j * 2.397 + angle2;
      const u = x + radius * t * cos(a),
        v = z + radius * t * sin(a);
      y = ground2(u, v);
      if (y === void 0) continue;
      const s2 = scale * (1.233 - 0.316 * t) * (0.773 + random3() * 0.377);
      const variety = j > count * 0.579 && random3() < 0.217 ? (warm ? 3 : 0) : kind;
      const tone =
        variety === 0
          ? 16777215
          : isles.colors[variety - 1][random3() < 0.174 ? floor(4 * random3()) : choice];
      const matrix = instanceMatrix(
        V(u, y - 0.014, v),
        V(s2, s2, s2),
        0,
        random3() * TAU,
        (random3() - 0.5) * 0.495,
        "YXZ"
      );
      const tint = C(tone).multiplyScalar(0.875 + 0.316 * random3());
      bushes.push([variety, matrix, tint, u, y, v]);
    }
    if (bushes.length > start) {
      if ((kind === 1 || kind === 2) && bushes.length - start >= 3) {
        const center = kind === 1 ? V(0.102, 0.727, 0) : V(0.076, 0.418, 0.024);
        center.applyMatrix4(bushes[start][1]);
        blooms.push({ center, is, alert: 0, seed: 48.917 + 34.743 * cos(x * 0.763 + z * 0.917) });
      }
      anchors.push([x, z]);
      shade.push([x, z, radius * 1.394, 0.268 + (0.18 * (bushes.length - start)) / count]);
    }
  }
  for (let [u, v, k] of isles.garden[i] || []) patch(cx + u, cz + v, k, true);
  for (let k = 0; k < ceil(rx * rz * 0.097); k++) {
    const r = 0.972 * sqrt(random3()),
      a = TAU * random3();
    let x = cx + cos(a) * rx * r,
      z = cz + sin(a) * rz * r;
    const u = random3() + 0.152 * field(x, z);
    const kind = biome === 2 ? (u < 0.55 ? 3 : 2) : u < 0.373 ? 0 : u < 0.671 ? 1 : u < 0.891 ? 2 : 3;
    patch(x, z, kind);
  }
  if (shade.length) groundShadow(is, shade);
  return { bushes, blooms };
}
function grassland(p, fov) {
  isles.eye2.value.copy(p);
  const scale = clamp(45 / fov, 1, 1.42);
  isles.reach.value = scale;
  if (isles.last2.distanceToSquared(p) < 6.24 && abs(scale - zoom) < 0.096) return;
  isles.last2.copy(p);
  zoom = scale;
  const limit = 36 * scale + 6.32;
  isles.sites.length = 0;
  updateInstances(isles.pools, p, limit, 1, (is, i) => {
    const { bushes: bush, blooms } = (is.grove ??= populate(is, i));
    perches(blooms, p);
    for (let [kind, m, c, x, y, z] of bush) {
      if ((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 > limit * limit) continue;
      const o = isles.pools[kind];
      if (o.count >= o.instanceMatrix.count) continue;
      o.setMatrixAt(o.count, m);
      o.setColorAt(o.count++, c);
    }
  });
  collectPerches();
}
