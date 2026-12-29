let regionReady = false;
let later, firstFrame;
const shown = new Promise((resolve) => {
  firstFrame = resolve;
});
async function installRegions() {
  const [horizon, rooms] = distant;
  const [_, ...groups] = await Promise.all([
    load(routes, !location.hash && presswork.threaded && !fixedStep),
    ...horizon.map((id, i) => presswork.scene(packet(id), i))
  ]);
  for (const [key, id] of Object.entries(rooms)) packages[key] = value(id);
  groups.forEach((bytes) => model(bytes));
  presswork.close();
  if (DEV)
    for (const [id, g] of Object.entries(buffers))
      if (!g.attributes.position) throw Error("Unresolved geometry: " + id);
  regionReady = true;
}
async function loadIsland() {
  stage(0.32, "正在准备纸张和木纹");
  let done = 0;
  const [main, ...rest] = presswork.jobs.splice(0);
  const [world, postOffice, traveller] = await Promise.all([
    main,
    presswork.take(packages.post),
    presswork.take(packages.traveller)
  ]);
  assign(packages, { post: postOffice, traveller });
  isles = model(world);
  assign(T.UniformsLib, isles.ltc);
  for (const h of isles.homes) byName.set(h.id, h);
  scene.add(...isles.nodes);
  for (const hair of isles.coats) hair.raycast = () => {};
  placeBoat(0);
  for (const q of isles.hot) {
    q.button = hotspot(() => action(q.name));
    labelHotspot(q.button, q.label);
  }
  fitBuildings(isles.exteriorAtlas);
  softShadows();
  lightPost(isles.atlas3);
  bindHillShadow(isles);
  isles.shoreMaterials.forEach(coastalLight);
  camera.position.copy(P.p);
  courier = makeCourier();
  build(byName.get("post"));
  const sheets = Promise.all(
    images.map((p) => p.then(() => stage(0.32 + (0.23 * ++done) / images.length)))
  );
  if (!fixedStep) {
    stage(0.62, "正在点亮邮局");
    walk(0, 0.001);
    courier.tick(0, 0.001);
    regionVisibility(P.p.x, P.p.z);
    if (programs && !location.hash) {
      updateChart(camera.position);
      grassland(P.p, camera.fov);
      fieldVisibility(P.p, camera.fov);
    }
  }
  const batches = await Promise.all(rest);
  batches.forEach((bytes) => model(bytes));
  await sheets;
  images.length = 0;
  presswork.close();
  stage(0.81, "正在铺开窗外的海面");
  if (inspecting) {
    window.__ground = isles.pavingUniforms.walkways.value.image.width;
    const pixels = isles.quayLights.image.data;
    let peak = 0;
    for (let i = 0; i < pixels.length; i += 24 * 4) peak = max(peak, pixels[i]);
    window.__lighting = [isles.table.length, peak];
  }
}
var startup = loadIsland().then(async () => {
  if (inspecting)
    window.debug = {
      T,
      courier,
      background: () => later,
      regionReady: () => regionReady,
      ready: () => startup,
      snap(t, fov) {
        fade.value = 0;
        elapsed = t;
        P.zoom = fov / 73;
        camera.fov = fov;
      },
      goRoom,
      destination,
      stream,
      climb,
      blocked: blockedAt,
      houseBarrier,
      levelsUnder,
      stick,
      local: houseLocal,
      landing,
      findTask,
      nearestLadder,
      surface,
      bridgeAt,
      walls: isles.walls,
      movingSashes,
      renderer,
      stock: fitRoom,
      releaseRooms,
      homes: isles.homes,
      camera,
      scene,
      walk,
      flightTime,
      ui,
      hop,
      fly,
      keys,
      floorStep,
      offsetPort,
      inLevel,
      trackHomes,
      busy,
      pickPort,
      cross,
      entryHint,
      setTime: setPeriod,
      lampSetup: () => isles.lampPositions,
      vesselPose,
      atlas: isles.atlas3,
      exteriorAtlas: isles.exteriorAtlas,
      player: P,
      arrive,
      warp,
      depart,
      go,
      light: setLight,
      action,
      clock: () => elapsed,
      perf: () => [ticks, resolutionScale, activeCells(), renderer.info.memory.geometries],
      use
    };
  const all = !!location.hash || (fixedStep && !window.__stream) || !presswork.threaded;
  later = all || fixedStep ? installRegions() : shown.then(installRegions);
  if (all) await later;
  else
    later.then(
      () => {
        requestAnimationFrame(fillTown);
        pendingVisit?.();
      },
      (e) => {
        console.error(e);
        routeError = e.asset ? missingFiles : "未能准备远岛，请重新打开游戏。";
        pendingVisit = null;
        msg(routeError, 12);
      }
    );
  settle(all);
  stage(0.92, "邮差准备出发");
  setup();
  if (!fixedStep) {
    enterView();
    window.addEventListener("hashchange", enterView);
  }
  lastFrame = performance.now();
  requestAnimationFrame(draw);
});
startup.catch(failure);
if (inspecting) window.debug = { ready: () => startup };
