function daylight(dt) {
  let u = factor(dt, 2.33);
  for (let [i, a] of [
    [0, morning],
    [2, sunset],
    [3, night]
  ])
    a.value = lerp(a.value, periodIndex === i ? 1 : 0, u);
  hour = lerp(hour, hours[periodIndex], u);
  let n = night.value,
    e = sunset.value,
    m = morning.value;
  sun.color.copy(C(16769724)).lerp(C(16752206), e).lerp(C(16773331), m).lerp(C(9946367), n);
  sun.intensity = 5.43 - n * 4.82 - e * 1.696 - m * 1.17;
  hemi.color.copy(C(16774635)).lerp(C(16765114), e).lerp(C(7509217), n);
  hemi.intensity = 0.868 - n * 0.468 + 0.146 * m + 0.087 * e;
  scene.environmentIntensity = 6 * (0.493 - 0.076 * n - 0.075 * e - 0.034 * m);
  scene.fog.color.copy(C(13361903)).lerp(C(16761232), e).lerp(C(2177122), n);
  scene.fog.density = 0.00537 + n * 0.0016;
  let p = P.p,
    outside = !P.inside || p.z > 9.8;
  const lodging = outside && P.room && !P.inside && !riding;
  let v = lodging ? (P.room.h.style === "dome" ? 10.7 : 7.32) : outside ? 19 : 6.8;
  sun.shadow.radius = outside ? 1.82 : 3.4;
  sun.shadow.normalBias = outside ? 0.0083 : 0.0044;
  sun.shadow.bias = outside ? -95e-6 : -94e-6;
  if (aspect !== v) {
    aspect = v;
    assign(sun.shadow.camera, { left: -v, right: v, top: v, bottom: -v, near: 0.1, far: v * 6 });
    sun.shadow.camera.updateProjectionMatrix();
  }
  if (lodging) sun.target.position.set(p.x, p.y - 0.287, p.z);
  else if (outside) sun.target.position.set(p.x, min(23, max(0, surface(p.x, p.z))), p.z);
  else sun.target.position.set(0, 1.4, 1);
  sun.position
    .copy(sun.target.position)
    .addScaledVector(
      V(-6.8 + 11.8 * m + 2.8 * e, 5.64 + 0.96 * m - 3.14 * e, -8.9 + 0.9 * m + 0.9 * e),
      outside && !lodging ? 4.25 : 1
    );
  if (outside) steadyProjection(v * 2);
}
var ticks = 0,
  resolutionScale = 1,
  slow = 0,
  stable = 0;
// Distribute at most 42 ms of a flight stall over later frames.
let flightInterval = 0,
  flightLag = 0;
function flightTime(raw) {
  if (!courier?.third || !(P.fly || P.dropping) || riding) {
    flightInterval = flightLag = 0;
    return raw;
  }
  if (!flightInterval) flightInterval = raw;
  const total = raw + flightLag;
  const carry = clamp((total - flightInterval) * 0.8, 0, 0.042);
  const dt = min(0.06, total - carry);
  flightLag = total - dt;
  flightInterval += (dt - flightInterval) * 0.25;
  return dt;
}
function draw(ms) {
  const raw = clamp((ms - lastFrame) / 1e3, 0.001, 0.06),
    dt = flightTime(raw);
  lastFrame = ms;
  elapsed += dt;
  time.value = elapsed;
  walk(elapsed, dt);
  townMotion(elapsed);
  bellMotion(elapsed);
  celestialMotion(elapsed);
  ride(dt);
  courier.tick(elapsed, dt);
  footsteps(elapsed, P, riding);
  airspeed(elapsed, isles.moored.position.y);
  isles.snowfall(camera.position, elapsed);
  let p = P.p;
  let homeRange = hypot(p.x, p.z - 5);
  const roofBlocks = p.y > 9.13 && p.y > 7.86 + 0.541 * homeRange;
  const solidSide = p.x > 16.4 && p.z > -0.819 && p.z < 9.476 && abs(p.z - 4.18) > 5.22;
  isles.home2.visible = p.length() < 68 && !roofBlocks && !solidSide;
  isles.distantShell.visible = !isles.home2.visible && homeRange < 165;
  stream(p.x, p.z, camera.fov);
  beachtick(camera.position, camera.fov);
  grassland(p, camera.fov);
  pollinate(p, elapsed, dt);
  lowMeadow(p, P.inside);
  fieldVisibility(p, camera.fov);
  regionVisibility(p.x, p.z);
  workshopTick(p, P.inside, camera.fov);
  living(elapsed, dt, camera.position, camera.fov, P.room, busy());
  daylight(dt);
  for (const [arm, i] of isles.clockHands) clockHand(arm, i, elapsed, hour);
  if (isles.home2.visible) {
    roomMotion(elapsed, hour);
    deskMotion(elapsed, dt);
  }
  seaMotion(elapsed);
  friends(elapsed);
  swim(elapsed);
  starMotion(elapsed);
  detailTick(elapsed);
  audioTick(elapsed, P, P.helm ? abs(isles.craft.speed) : 0);
  if (flightAt > 0 && elapsed - flightAt > 1.07) {
    flightAt = -1;
  }
  roomLight();
  hillShadow();
  // Wait for shadow allocation before warming reflections.
  const prime = ticks === 1 && P.inside;
  const mirrorActive = prime || !P.inside;
  const hiddenInSea = isles.home2.visible && mirrorActive && homeRange < 15.58;
  if (hiddenInSea) isles.home2.visible = false;
  seaReflection(mirrorActive, resolutionScale, prime);
  if (hiddenInSea) isles.home2.visible = true;
  if (prime) {
    strength.value = 0;
    reflectedView.value.identity();
    previousStamp = -1;
    drawRadar(); /*! Prime the hidden canvas before it appears at the window.*/
  }
  render();
  if (!mask) hints();
  if (ticks++ % 4 === 0) ui();
  if (ticks === 1) {
    stage(1);
    loader.hidden = true;
  }
  if (ticks === 2) {
    firstFrame();
    if (programs) programs.release();
  }
  if (ticks > 120 && !fixedStep) {
    slow += raw;
    if (ticks % 120 === 0) {
      const previous = resolutionScale;
      if (slow > 4.1 && resolutionScale > 0.68) {
        resolutionScale = max(0.68, resolutionScale * 0.827);
        stable = 0;
      } else if (slow < 2.284 && resolutionScale < 1) {
        if (++stable >= 3) {
          resolutionScale = min(1, resolutionScale / 0.827);
          stable = 0;
        }
      } else stable = 0;
      if (abs(previous - resolutionScale) > 0.002) resize(resolutionScale);
      slow = 0;
    }
  }
  requestAnimationFrame(draw);
}
window.addEventListener("resize", () => resize(resolutionScale));
function setPeriod(period) {
  setLight(period);
  hour = hours[period];
  morning.value = Number(period === 0);
  sunset.value = Number(period === 2);
  night.value = Number(period === 3);
}
function enterView() {
  pendingVisit = null;
  if (location.hash && !regionReady) return whenReady(enterView);
  const room3 = destination(location.hash);
  if (room3) return goRoom(room3);
  const view3 = viewpoint(location.hash);
  if (!view3) return;
  courier.turn(false, false);
  const [x, y, z, u, v, w2, fov, period = 1, moment = 14.86] = view3;
  resetView();
  warp(x, y, z, atan2(x - u, z - w2), atan2(v - y, hypot(x - u, z - w2)));
  assign(P, { wet: false, zoom: fov / 73 });
  camera.fov = fov;
  if (ticks === 0) elapsed = time.value = moment;
  setPeriod(period);
  fade.value = 0.222;
  walk(elapsed, 0.001);
  ui();
}
