function dockMotion(o, t) {
  const { x, z } = o.position;
  let u = 0.426 * o.scale.x,
    dx = u * cos(o.rotation.y),
    dz = -u * sin(o.rotation.y);
  let a = swell(x + dx, z + dz, t),
    b = swell(x - dx, z - dz, t);
  let c = swell(x + dz, z - dx, t),
    d = swell(x - dz, z + dx, t);
  o.rotation.order = "YXZ";
  o.rotation.z = (0.94 * (a - b)) / (2 * u);
  o.rotation.x = (0.73 * (c - d)) / (2 * u);
  return 0.048 * o.scale.x + (a + b + c + d) * 0.203 + 0.188 * swell(x, z, t);
}
var mirror = camera.clone(),
  pixelLimit = innerWidth > 800 ? 963 : 623;
var waterRT = new T.WebGLRenderTarget(pixelLimit, round(pixelLimit * 0.625), {
  type: target.texture.type
});
var reflectedView = uniform(new T.Matrix4());
var berth = vectors(4, 0, 1);
var strength = uniform(0);
function seaMotion(t) {
  isles.sky2.position.copy(camera.position);
  updateChart(camera.position);
  isles.sea2.position.x = round(camera.position.x * 3) / 3;
  isles.sea2.position.z = round(camera.position.z * 3) / 3;
  isles.pane.emissiveIntensity = 0.021 + night.value * 1.791 + sunset.value * 0.27;
  isles.boats.forEach(([o, x], i) => {
    o.position.x = x + sin(t * 0.067 + i) * 2.8;
    o.position.y = sea + dockMotion(o, t);
    berth[i].set(o.position.x, o.position.z, cos(o.rotation.y) / o.scale.x, -sin(o.rotation.y) / o.scale.x);
  });
  isles.flight(t);
}
var previousStamp = -1,
  lastFov = 0,
  lastAspect = 0;
function seaReflection(active2, quality, prime) {
  let p = camera.position;
  strength.value = active2 ? 1 : 0;
  if (!active2) return;
  let d = camera.getWorldDirection(V()),
    u = V(0, 1, 0).applyQuaternion(camera.quaternion);
  if (d.y > 0.84) {
    strength.value = 0;
    return;
  }
  const dt = time.value - previousStamp,
    interval = quality < 0.79 ? 0.095 : quality < 0.91 ? 0.063 : 0.041;
  const delta = p.distanceToSquared(isles.oldPosition);
  if (
    dt < interval &&
    delta < 0.071 &&
    d.dot(isles.oldDirection) > 0.99986 &&
    lastFov === camera.fov &&
    lastAspect === camera.aspect
  )
    return;
  const width = round(pixelLimit * min(1, camera.aspect) * max(0.69, quality));
  const height = round(width / min(2.25, camera.aspect));
  if (waterRT.width !== width || waterRT.height !== height) waterRT.setSize(width, height);
  mirror.position.set(p.x, 2 * sea - p.y, p.z);
  mirror.up.set(-u.x, u.y, -u.z);
  mirror.lookAt(mirror.position.clone().add(V(d.x, -d.y, d.z)));
  mirror.updateMatrixWorld();
  mirror.projectionMatrix.copy(camera.projectionMatrix);
  isles.planeClip.set(V(0, 1, 0), -sea).applyMatrix4(mirror.matrixWorldInverse);
  isles.cp.set(...isles.planeClip.normal.toArray(), isles.planeClip.constant);
  isles.q
    .set(Math.sign(isles.cp.x), Math.sign(isles.cp.y), 1, 1)
    .applyMatrix4(camera.projectionMatrixInverse);
  let f = isles.cp.dot(isles.q);
  if (f < 0.02) {
    strength.value = 0;
    return;
  }
  isles.cp.multiplyScalar(2 / f);
  let m = mirror.projectionMatrix.elements;
  m[2] = isles.cp.x;
  m[6] = isles.cp.y;
  m[10] = isles.cp.z + 1;
  m[14] = isles.cp.w;
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
  reflectedView.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
  previousStamp = time.value;
  isles.oldPosition.copy(p);
  isles.oldDirection.copy(d);
  lastFov = camera.fov;
  lastAspect = camera.aspect;
  isles.sea2.visible = false;
  isles.sky2.position.copy(mirror.position);
  renderer.shadowMap.autoUpdate = false;
  if (prime) {
    // Warm a full-size reflection target with one discarded fragment.
    waterRT.scissorTest = true;
    waterRT.scissor.set(0, 0, 1, 1);
  }
  drawTo(waterRT, scene, mirror);
  if (prime) {
    waterRT.scissorTest = false;
    waterRT.scissor.set(0, 0, waterRT.width, waterRT.height);
  }
  isles.sea2.visible = true;
  isles.sky2.position.copy(p);
  renderer.shadowMap.autoUpdate = true;
  renderer.setRenderTarget(null);
}
var stamped = -99,
  sip = -99,
  spin = 0;
function deskMotion(t, dt) {
  spin = lerp(spin, playing ? 2.62 : 0, min(1, dt * 3));
  isles.disc.rotation.y -= dt * spin;
  isles.arm.rotation.y = -0.83 + spin * 0.32;
  isles.lid.rotation.x = lerp(isles.lid.rotation.x, flightAt >= 0 ? 1.23 : 0, min(1, dt * 5));
  let u = (t - stamped) / 1.69;
  if (u >= 0 && u <= 1) {
    const f = ease(min(u, 1 - u) * 2.64);
    isles.stamp3.position.set(
      lerp(0.87, -0.003, f),
      deskY + f * 0.134 + abs(sin(f * PI)) * 0.6,
      lerp(1.456, 2.509, f)
    );
    if (u > 0.39) isles.stampInk.visible = true;
  } else {
    isles.stamp3.position.set(0.87, deskY, 1.456);
    if (stamped > 0) isles.stampInk.visible = true;
  }
  let h2 = clamp((t - sip) / 2.1),
    a = sin(h2 * PI) ** 2;
  isles.tea2.position.y = deskY + a * 0.354;
  isles.tea2.rotation.z = a * 0.19;
  isles.teaShadow.material.opacity = 0.96 - 0.86 * a;
  isles.steep(t, a);
}
function engine(t) {
  isles.headlamp.emissiveIntensity = 0.477 + 2.85 * night.value;
  isles.signal3.emissiveIntensity = 0.31 + 0.99 * night.value;
  for (let [i, o] of isles.flames.entries()) {
    o.scale.x = o.scale.z = 0.846 + 0.168 * sin(18 * t + i) + 0.088 * sin(23 * t + i);
    o.rotation.z = 0.068 * sin(t * 7.7 + i);
  }
  isles.flame2.color
    .set(16772559)
    .multiplyScalar(2.1 + night.value * 2.31 + 0.633 * sin(23 * t) * sin(t * 7.8));
}
function townMotion(t) {
  engine(t);
  lampGlow(night.value);
  isles.dial4.emissiveIntensity = 0.08 + 2.1 * night.value;
  runPool(t, camera.position);
  isles.amber3.emissiveIntensity = 0.123 + night.value * 2.31;
  isles.frost.emissiveIntensity = 0.132 + night.value * 3.346;
  isles.glass3.emissiveIntensity = night.value * 1.35;
  isles.shafts.forEach((o, i) => (o.rotation.z = t * (0.361 + i * 0.068)));
  isles.cars.forEach((o, i) => {
    let a = t * 0.255 - i * 0.216;
    o.position.copy(rail(a));
    o.lookAt(rail(a + 0.001));
  });
  isles.balloons.forEach(([o, x, y, z], i) => {
    o.position.set(x + (i ? sin(t * 0.05 + i) * 11 : 0), y + sin(t * 0.52 + i) * (i ? 0.46 : 0.32), z);
    o.rotation.z = 0.025 * sin(t * 0.69 + i);
  });
}
