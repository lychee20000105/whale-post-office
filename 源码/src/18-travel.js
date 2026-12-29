// A vehicle view contains either camera anchors inside, or a mount for the courier.
const currentSeat = () => isles.seats?.[riding]?.[cabin];
function cabinView({ mount, eye, target }) {
  mount.updateMatrixWorld();
  return [eye, target].map((v) => v.clone().applyMatrix4(mount.matrixWorld));
}
function changeSeat() {
  const seats = isles.seats?.[riding];
  if (!seats) return;
  cabin = (cabin + 1) % seats.length;
  assign(P, { yaw: 0, pitch: 0, zoom: 1 });
  fade.value = 0.245;
}
function stopRide() {
  if (riding === "launch") {
    cabin = 0;
    riding = "";
    const pose = disembark();
    warp(...pose);
    P.zoom = 1;
    return;
  }
  if (returnPose) {
    const { p, ...pose } = returnPose;
    P.p.copy(p);
    assign(P, pose);
    P.v.set(0, 0, 0);
    camera.position.copy(p);
    camera.rotation.set(P.pitch, P.yaw, 0, "YXZ");
    fade.value = 0.18;
    riding = "";
    returnPose = null;
    document.body.classList.remove("looking");
    return;
  }
  if (cabin) P.p.y += riding === "air" ? 1.551 : 2.296;
  cabin = 0;
  if (riding) {
    let e = viewAngles();
    assign(P, { yaw: e.y, pitch: e.x });
    P.v.set(0, 0, 0);
    P.fly = true;
  }
  riding = "";
}
function clearHint() {
  closest = null;
  $("#hint").hidden = true;
}
function floorStep(step) {
  if (riding || !modal.hidden || P.fly || busy()) return;
  if (startLadder(P, P.room, step)) {
    chime(step > 0 ? [57, 61, 64] : [64, 61, 57], 0.073);
    clearHint();
  }
}
function entryHint() {
  if (riding || busy() || courier?.atDesk()) return;
  const door = pickPort(P),
    task = findTask(P);
  const distance = door ? door.port.world.distanceTo(P.p) : Infinity;
  if (task && task.dist < distance + 0.188) return task;
  const stair = !P.fly && nearestLadder(P, P.room);
  return stair && distance > 1.338 ? stair : door || stair;
}
function startRide(mode, fadeIn, zoom = P.zoom) {
  riding = mode;
  rideStart = elapsed;
  assign(P, { fly: true, yaw: 0, pitch: 0, zoom });
  P.v.set(0, 0, 0);
  fade.value = fadeIn;
}
function use() {
  if (busy()) return;
  if (riding) return stopRide();
  const nearby = entryHint();
  if (nearby?.task) return respond(nearby.task);
  if (nearby?.step) return floorStep(nearby.step);
  if (nearby?.port) {
    if (cross(P, nearby)) clearHint();
    return;
  }
  if (!closest?.i) return;
  const i = closest.i;
  if (i === 15) {
    if (!nearLaunch(P.p) && !landingStage(P.p)) return;
    release();
    boardBoat(P.p);
    startRide("launch", 0.257, 1);
    assign(P, { inside: false, home: false, ground: false, wet: false });
    cabin = courier?.third ? 1 : 0;
    msg(
      touchScreen.matches
        ? "摇杆掌舵和前进后退，按住「停」减速。"
        : "W / S 进退　A / D 掌舵　空格刹停　C 换视角",
      3.1
    );
    chime([52, 60, 64], 0.043);
    return;
  }
  if (i === 12) return action("post" + closest.box[2]);
  if (i === 13 || i === 14) {
    const scope = i === 13;
    returnPose = { p: P.p.clone(), pitch: P.pitch, yaw: P.yaw, zoom: P.zoom, fly: P.fly };
    startRide(scope ? "scope" : "whale", 0.253, scope ? 0.296 : 0.593);
    document.body.classList.toggle("looking", scope);
    if (!scope) {
      callWhale(elapsed);
      chime([41, 48, 52, 59], 0.072);
    }
    return;
  }
  const site = isles.islands[i];
  if (site.view) warp(...site.view);
  else if (site.vehicle) startRide(site.vehicle, 0.38);
  else if (i === 5) {
    setLight(3);
    startRide("stars", 0.48);
    msg("星鲸醒了。按方向键或推动摇杆，就能独自飞行。", 2.4);
  } else if (i === 2) {
    wish(P.p);
    chime([72, 76, 79, 84]);
    msg("喷泉里落下一枚硬币。你的愿望只有大海知道。");
  } else if (isles.bells.has(i)) {
    peal(i);
    chime([57, 64, 76], 0.23);
    setLight(2);
    msg("晚钟响了。");
  } else if (i === 8) {
    setLight(3);
    chime([40, 47, 52, 59]);
  } else if (i === 10) {
    setLight(0);
    bird(1080);
  }
}
function ride(dt) {
  const ferryView = navigate(elapsed, dt);
  if (ferryView) return pMove(...ferryView);
  if (!riding) return;
  if (keys.size || abs(stick.y) + abs(stick.x) > 0.2) return stopRide();
  if (riding === "scope") pMove(V(-0.895, 1.636, 21.954), V(10, 4.792, 63.1));
  else if (riding === "whale") {
    const a = ((elapsed - rideStart - 1.1) * TAU) / 15.7,
      k = clamp((a / TAU - 0.066) / 0.372);
    pMove(V(-9.56, -1.324, -11.776), V(10.2 * cos(a), -2.636 + sin(PI * k) * 1.797, -27.3 - 4.64 * sin(a)));
  } else if (riding === "stars") {
    let a = elapsed * 0.102,
      v = starPose(elapsed),
      u = V(-sin(a), 0, -cos(a));
    pMove(
      v
        .clone()
        .addScaledVector(u, 37)
        .add(V(10 * cos(a), 4.8 + sin(elapsed * 0.31) * 5, -10 * sin(a))),
      v.clone().add(V(0, -1.6, 0))
    );
  } else if (riding === "train") {
    let a = elapsed * 0.255;
    if (cabin) pMove(...cabinView(currentSeat()));
    else pMove(rail(a - 0.469).add(V(0, 6.75, 0)), rail(a + 0.066).add(V(0, 2.24, 0)));
  } else {
    let a = (elapsed - rideStart) * 0.12;
    let v = V(116 - 39 * sin(a), 5 + 26 * ease(a * 1.2) + sin(a * 4.9) * 0.5, -72 + 36 * (1 - cos(a)));
    isles.moored.position.copy(v);
    let dir2 = V(sin(a * 0.65 + 0.37), 0, -cos(a * 0.65 + 0.37));
    if (cabin) {
      const { eye, target } = currentSeat();
      pMove(v.clone().add(eye), v.clone().add(target));
    } else
      pMove(
        v
          .clone()
          .addScaledVector(dir2, 14)
          .add(V(0, 7, 0)),
        v.clone().add(V(0, 4, 0))
      );
  }
  function pMove(v, q) {
    camera.position.copy(v);
    P.p.copy(v);
    camera.up.set(0, 1, 0);
    camera.lookAt(q);
    camera.rotateY(P.yaw);
    camera.rotateX(P.pitch);
    camera.updateMatrixWorld();
  }
}
function announcePlace(title, seconds) {
  if (mask) return;
  assign($("#visit"), { textContent: title, hidden: false });
  visitUntil = elapsed + seconds;
}
