var portX = -18.095,
  portZ = 6.49,
  quayY = -1.631;
var spot = (x, z) => floor(x / 6) + "," + floor(z / 6);
function swell(x, z, t) {
  return (
    0.036 * sin(0.666 * x + 1.343 * z + 1.4 * t) +
    0.021 * sin(1.13 * x - 0.722 * z + 1.11 * t) +
    0.009 * sin(2.55 * x + 2.4 * z - 2.57 * t) +
    0.007 * sin(-2.91 * x + 4.579 * z - 2.46 * t)
  );
}
function placeBoat(t) {
  const { x, z, yaw, helm, speed } = isles.craft,
    root = isles.boat.root,
    u = sin(yaw),
    v = cos(yaw);
  const bow = swell(x + u * 1.879, z + v * 1.879, t),
    aft = swell(x - u * 1.869, z - v * 1.869, t);
  const port = swell(x + v * 0.838, z - u * 0.838, t),
    star = swell(x - v * 0.838, z + u * 0.838, t);
  const lift = 0.011 * abs(speed);
  root.position.set(x, sea + 0.351 * (port + star) + 0.149 * (bow + aft) + lift, z);
  root.rotation.set(
    0.224 * (aft - bow) - lift * 0.357,
    yaw,
    0.468 * (port - star) + 0.013 * helm * speed,
    "YXZ"
  );
  root.updateMatrixWorld();
  for (let i = 0; i < isles.sconces2.length; i++) {
    const [dx, y, dz, power] = isles.sconces2[i];
    isles.luminaire.set(dx, y, dz).applyMatrix4(root.matrixWorld);
    bowLights[i].set(isles.luminaire.x, isles.luminaire.y, isles.luminaire.z, power);
  }
  isles.boat.update(yaw, speed, helm, t);
  keelWave(x, z, yaw, t, speed);
}
function nearLaunch(p) {
  return distance(p, isles.craft) < 4.637 && p.y < 2.372;
}
function landingStage(p) {
  return p.x < -21.706 && p.x > -30.87 && abs(p.z - 6.47) < 2.278 && p.y < 2.792;
}
function byQuay() {
  return hypot(isles.craft.x - isles.mooring[0], isles.craft.z - isles.mooring[1]) < 4.7;
}
function boardBoat(p) {
  if (landingStage(p) && !nearLaunch(p)) [isles.craft.x, isles.craft.z, isles.craft.yaw] = isles.mooring;
  P.helm = true;
  isles.craft.speed = isles.craft.helm = 0;
}
function disembark() {
  P.helm = false;
  isles.craft.speed = isles.craft.helm = 0;
  const { x, z, yaw } = isles.craft;
  if (byQuay()) return [-26.051, quayY + 1.79, 6.686, -0.566, -0.138, false];
  let best = null,
    cost = 1e3;
  for (let i = 0; i < 32; i++) {
    let a = yaw + (TAU * i) / 32;
    for (let j = 0; j < 5; j++) {
      let r = 1.923 + j * 0.546,
        x1 = x + sin(a) * r,
        z1 = z + cos(a) * r,
        h2 = land(x1, z1);
      if (h2 < sea + 0.147 || h2 > sea + 2.152) continue;
      if (isles.walls.some((b) => h2 < b.max && h2 + 1.69 > b.min && withinWall(b, x1, z1, 0.35))) continue;
      let d = r + abs(h2 - sea - 0.47) * 0.746;
      if (d < cost) {
        best = [x1, h2 + 1.79, z1, a + PI, -0.143, false];
        cost = d;
      }
    }
  }
  if (best) return best;
  for (let sign of [1, -1]) {
    const a = yaw + (sign * PI) / 2,
      X = x + sin(a) * 2.161,
      Z = z + cos(a) * 2.161;
    if (!blocked(X, Z, 0.37)) return [X, sea + 0.88, Z, a, -0.031, false];
  }
  return [x, sea + 3.342, z, yaw + PI, -0.487, true];
}
function blocked(x, z, r) {
  if (land(x, z) > sea - 0.109) return true;
  const u = max(0, isles.dxo - x, x - portX),
    v = max(0, abs(z - portZ) - 1.275);
  if (u * u + v * v < r * r) return true;
  return !!nearPier(x, z, r);
}
function nearPier(x, z, r) {
  return isles.bins2
    .get(spot(x, z))
    ?.some(([u, v, radius]) => (u - x) ** 2 + (v - z) ** 2 < (radius + r) ** 2);
}
function waterway(x, z, a) {
  const u = sin(a),
    v = cos(a);
  for (let [p, r] of isles.offsets) {
    let X = x + p * u,
      Z = z + p * v;
    if (
      blocked(X, Z, r) ||
      land(X + v * r * 0.893, Z - u * r * 0.893) > sea + 0.052 ||
      land(X - v * r * 0.893, Z + u * r * 0.893) > sea + 0.052
    )
      return false;
  }
  return true;
}
function steer(dt, throttle, wheel, fast2, brake) {
  const h2 = isles.craft;
  h2.helm = scaleTo(h2.helm, wheel, 6.87, dt);
  let target4 = brake ? 0 : throttle * (throttle < 0 ? 3.967 : fast2 ? 8.167 : 5.273);
  let accel = brake ? 8.18 : target4 * h2.speed < 0 ? 3.636 : target4 !== 0 ? 1.777 : 1.393;
  h2.speed = scaleTo(h2.speed, target4, accel, dt);
  if (abs(h2.speed) < 0.009) h2.speed = 0;
  const turn = -h2.helm * (0.719 + 0.068 * abs(h2.speed)) * dt;
  let a = h2.yaw + turn;
  if (abs(turn) > 1e-5) {
    for (let pivot of [0, -1.896, 1.879]) {
      const x = h2.x + (sin(h2.yaw) - sin(a)) * pivot,
        z = h2.z + (cos(h2.yaw) - cos(a)) * pivot;
      if (waterway(x, z, a)) {
        h2.x = x;
        h2.z = z;
        h2.yaw = a;
        break;
      }
    }
  }
  if (abs(h2.speed) > 0.001) {
    let x = h2.x + dt * h2.speed * sin(h2.yaw),
      z = h2.z + dt * h2.speed * cos(h2.yaw);
    if (waterway(x, z, h2.yaw)) {
      h2.x = x;
      h2.z = z;
    } else h2.speed = 0;
  }
}
function chase() {
  const { x, z, yaw } = isles.craft;
  let distance2 = 7.342;
  for (let s2 = 0.8; s2 < distance2; s2 += 0.367) {
    let X = x - sin(yaw) * s2,
      Z = z - cos(yaw) * s2;
    if (land(X, Z) > sea + 0.934 + s2 * 0.431 || nearPier(X, Z, 0.584)) {
      distance2 = max(1.337, s2 - 0.57);
      break;
    }
  }
  const p = V(x - sin(yaw) * distance2, sea + 1.962 + distance2 * 0.277, z - cos(yaw) * distance2);
  for (const b of isles.bridges) {
    let dx = p.x - b.x,
      dz = p.z - b.z,
      a = (dx * b.ux + dz * b.uz) / b.l;
    if (a > -0.01 && a < 1.01 && abs(dx * b.uz - dz * b.ux) < 3.02) {
      let y = bridgeHeight(b, a);
      p.y = min(p.y, y - 1.717);
    }
  }
  return [p, V(x + sin(yaw) * 0.86, sea + 0.591, z + cos(yaw) * 0.86)];
}
function navigate(t, dt) {
  const { p, helm: moving } = P;
  const root = isles.boat.root,
    range = distance(p, isles.craft);
  root.visible = moving || range < 109;
  isles.boat.detail.visible = moving || range < 38;
  if (!moving) {
    if (root.visible) placeBoat(t);
    return null;
  }
  const wheel = clamp(strafe(), -1, 1),
    throttle = clamp(forward(), -1, 1);
  const accel = boost(),
    brake = keyState("Space", "Rise");
  const steps = ceil(dt / 0.021);
  for (let j = 0; j < steps; j++) steer(dt / steps, throttle, wheel, accel, brake);
  placeBoat(t);
  return cabin ? chase() : cabinView(currentSeat());
}
var vesselPose = () => ({ ...isles.craft, moving: !!P.helm });
function outpost(is) {
  const [x, z, , , h2] = is,
    y = h2 + sea;
  const spec = isles.cache3.get(is.kind),
    g = group(x, y, z);
  const body = spec.body.clone(false),
    detail = spec.detail.clone(false);
  body.userData.shellDetail = detail.userData.shellDetail = false;
  g.add(body, detail);
  let ci = isles.walls.length,
    fi = isles.pads.length;
  for (const [u, v, w2, d, top] of spec.walls) wall(x + u, z + v, w2, d, y - 0.43, y + top);
  for (const [u, v, w2, d, top] of spec.floors) isles.pads.push([x + u, z + v, w2, d, y + top]);

  return {
    g,
    home: spec.tower ? signalTower(g, spec.tower, is) : null,
    detail,
    list: isles.walls.slice(ci),
    floors: isles.pads.slice(fi),
    lights: spec.lights.map(([u, v, s2, l]) => [x + u, y + v, z + s2, l])
  };
}
var grid = 113,
  active = new Map();
var lastX = 1e7,
  lastZ = 1e7;
function islandData(i, j) {
  let seed = (Math.imul(i, 2391109) ^ Math.imul(j, 41778929) ^ 2112513105) >>> 0;
  let r = seeded(seed),
    x = (i + 0.5) * grid + 34 * r() - 17,
    z = (j + 0.5) * grid + 34 * r() - 17;
  if (hypot(x, z) < 267) return null;
  let w2 = 17 + r() * 18,
    d = 17 + r() * 18,
    t = floor(r() * 5);
  let a = [
    x,
    z,
    w2,
    d,
    4 + r() ** 2 * 14,
    0.32 + r() * 0.15,
    t,
    prefix[floor(r() * prefix.length)] + suffix[floor(r() * suffix.length)]
  ];
  assign(a, { far: true, seed, kind: floor(r() * 10) });
  a[5] = max(a[5], (a.kind % 5 === 4 ? 6.443 : 5.526) / min(w2, d));
  return a;
}
function mount(id, a) {
  isles.islands.push(a);
  let t = terrain(a, a.seed + 40),
    s2 = scatter(a, a.seed + 40);
  coastalLight(t.material);
  active.set(id, { t, s: s2, a, ...outpost(a) });
}
function removeItem(list, object) {
  const i = list.indexOf(object);
  if (i >= 0) list.splice(i, 1);
}
function clean(id, cell) {
  let { t, s: s2, g, list, a, floors } = cell;
  unmountHouse(cell.home);
  for (const p of floors) removeItem(isles.pads, p);
  removeItem(isles.islands, a);
  for (const w of list) removeItem(isles.walls, w);
  isles.regions.splice(
    isles.regions.findIndex((o) => o[0] === s2),
    1
  );
  s2.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
  });
  t.material.dispose();
  t.geometry.dispose();
  s2.removeFromParent();
  t.removeFromParent();
  g.removeFromParent();
  active.delete(id);
}
var close = [];
function vicinity(cell, x, z, zoom3) {
  const d = hypot(cell.a[0] - x, cell.a[1] - z);
  cell.g.visible = d < 153 * zoom3;
  cell.detail.visible = d < 53 * zoom3;
  if (d < 72) {
    cell.distance = d;
    close.push(cell);
  }
}
function stream(x, z, fov = 55) {
  streamIslands(x, z);
  close.length = 0;
  const zoom3 = clamp(53 / fov, 1, 2.53);
  for (let cell of isles.edge) vicinity(cell, x, z, zoom3);
  for (let cell of active.values()) vicinity(cell, x, z, zoom3);
  close.sort((a, b) => a.distance - b.distance);
  let i = 0;
  for (let c of close) {
    const fade2 = min(1, (72 - c.distance) * 0.041);
    for (let [x2, y, z2, power] of c.lights) {
      if (i < watchFires.length) watchFires[i++].set(x2, y, z2, power * fade2);
    }
  }
  watchLimit.value = i;
  while (i < watchFires.length) watchFires[i++].set(0, 0, 0, 0);
}
function streamIslands(x, z) {
  if (hypot(x - lastX, z - lastZ) < 12) return;
  lastX = x;
  lastZ = z;
  let u = floor(x / grid),
    v = floor(z / grid);
  for (let i = u - 3; i <= u + 3; i++)
    for (let j = v - 3; j <= v + 3; j++) {
      let id = i + "," + j;
      if (active.has(id)) continue;
      let a = islandData(i, j);
      if (!a || hypot(x - a[0], z - a[1]) > 275) continue;
      mount(id, a);
    }
  for (let [id, cell] of active) if (hypot(cell.a[0] - x, cell.a[1] - z) > 313) clean(id, cell);
}
function where(x, z) {
  let loc = "",
    nearest = 1e8;
  for (let i = 12; i < isles.islands.length; i++) {
    let a = isles.islands[i],
      d = hypot(x - a[0], z - a[1]);
    if (d < max(a[2], a[3]) * 1.09 && d < nearest) {
      loc = a[7];
      nearest = d;
    }
  }
  return loc;
}
var activeCells = () => active.size;
var shoalZoom = 0;
function beach(is, r) {
  const local3 = new Map();
  const t = new T.Object3D(),
    up = V(0, 1, 0),
    other = new T.Quaternion();
  const [cx, cz, rx, rz] = is,
    limit = ceil((rx + rz) * 9.4);
  for (let k = 0; k < limit; k++) {
    const a = r() * TAU,
      dx = rx * cos(a),
      dz = rz * sin(a);
    let l = 0.599,
      h2 = 1.275;
    let id = r() < 0.571 ? floor(r() * 3) : r() < 0.116 ? 8 : 3 + floor(r() * 5);
    if (id === 7 && r() < 0.63) id = 1;
    if (id === 5 && r() > 0.25) id = 0;
    let target4 =
      id === 8
        ? r() * 0.491 - 0.154
        : id === 6 || id === 5
          ? 0.114 + r() * 0.419
          : id === 7
            ? 0.42 + r() * 0.549
            : 0.064 + r() * 0.767;
    for (let j = 0; j < 9; j++) {
      let b = (l + h2) / 2;
      if (triangle(is, cx + dx * b, cz + dz * b) > sea + target4) l = b;
      else h2 = b;
    }
    let x = cx + dx * l,
      z = cz + dz * l,
      y = triangle(is, x, z);
    const eps = 0.069,
      { gx, gz } = gradient(is, x, z, eps);
    const n = V(gx / (eps * 2), 1, gz / (eps * 2)).normalize();
    if (y > sea + 1.32 || n.y < (id === 8 ? 0.65 : 0.798)) continue;
    let scale = id === 8 ? 0.353 + r() * 1.122 : id === 7 ? 0.523 + r() * 0.462 : 0.446 + r() * 0.841;
    t.position.set(
      x,
      y + (id === 8 ? -0.073 : id === 6 || id === 7 ? -0.007 : id <= 2 ? -0.003 : 0.004),
      z
    );
    t.quaternion.setFromUnitVectors(up, n).multiply(other.setFromAxisAngle(up, r() * TAU));
    t.scale.setScalar(scale);
    t.updateMatrix();
    let i0 = floor(x / 9),
      i1 = floor(z / 9),
      cell = i0 * 1e3 + i1;
    if (!local3.has(cell)) local3.set(cell, []);
    local3.get(cell).push([id, t.matrix.toArray(), x, y, z]);
  }
  return local3;
}
function beachtick(p, fov) {
  if (p.distanceToSquared(isles.last3) < 3.4 && abs(shoalZoom - fov) < 4.5) return;
  shoalZoom = fov;
  isles.last3.copy(p);
  const sight = clamp(48 / fov, 1, 1.95);
  const reach = 33 * sight;
  updateInstances(isles.racks, p, reach, 1.28, (is, index) => {
    // Fixed islands own precomputed transforms. Generated ones release them with the island.
    const local3 = (is.beach ??= beach(is, seeded((is.seed ?? index) ^ 673965)));
    for (let i = floor((p.x - reach) / 9); i <= floor((p.x + reach) / 9); i++) {
      for (let j = floor((p.z - reach) / 9); j <= floor((p.z + reach) / 9); j++) {
        const list = local3.get(i * 1e3 + j);
        if (!list) continue;
        for (let [id, m, x, y, z] of list) {
          let limit = (id === 8 ? 33 : id < 3 ? 11 : 16) * sight;
          if ((x - p.x) ** 2 + (z - p.z) ** 2 + 1.35 * (y - p.y) ** 2 > limit * limit) continue;
          let obj = isles.racks[id];
          if (obj.count < obj.instanceMatrix.count) obj.instanceMatrix.array.set(m, 16 * obj.count++);
        }
      }
    }
  });
}
function airspeed(t, altitude) {
  isles.needle2.rotation.z = (0.8 - clamp((altitude + 3.3) / 40) * 1.6) * PI;
  isles.sock.rotation.y = 0.08 + 0.327 * sin(t * 0.84) + 0.083 * sin(t * 2.36);
  isles.sock.rotation.z = -0.056 + 0.091 * sin(t * 2.46) + 0.027 * sin(t * 5.67);
}
function clockHand(arm, i, t, hour) {
  arm.rotation.z = i === 2 ? (-TAU * floor(t)) / 60 : (-TAU * hour) / (i === 0 ? 12 : 1);
}
function celestialMotion(t) {
  for (const [root, rate, angle2 = 0] of isles.machines)
    root.rotation.y = angle2 + t * rate + night.value * rate * 6;
}
