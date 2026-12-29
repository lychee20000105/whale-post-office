const { play } = require("../browser.cjs");
const [, , file, ...only] = process.argv;
const expected = {
  houses: 28,
  levels: 48,
  doors: 37,
  windows: 278,
  stairs: 40,
  reverse: 176,
  upper: 102,
  tasks: 59,
  landings: 278,
  fields: 47,
  baked: 47,
  walks: 278
};

async function exercise({ paths, only, expected, first }) {
  await debug.ready();
  const {
    homes,
    player: P,
    stick,
    walk,
    warp,
    hop,
    keys,
    blocked,
    local,
    pickPort,
    offsetPort,
    courier
  } = debug;
  const counts = Object.fromEntries(Object.keys(expected).map((k) => [k, 0]));
  let name = "",
    time = 0;
  const tick = (n, dt = 0.018) => {
    for (let i = 0; i < n; i++) walk((time += dt), dt);
  };
  function step(n = 1, dt = 0.018) {
    for (let i = 0; i < n; i++) {
      tick(1, dt);
      courier.tick(time, dt);
    }
  }
  const pos = (p) =>
    p
      .toArray()
      .map((x) => x.toFixed(3))
      .join(",");
  function check(ok, label) {
    if (!ok) throw Error(name + " " + label + " at " + pos(P.p) + " (room " + P.room?.h.id + ")");
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function aim(q) {
    P.yaw = Math.atan2(P.p.x - q.x, P.p.z - q.z);
    P.pitch = Math.atan2(q.y - P.p.y, dist(P.p, q));
  }
  function stand(xyz, target = P.p) {
    warp(...xyz, 0, 0, false);
    aim(target);
    tick(30);
  }
  function landing(room2) {
    check(room2 ? P.room === room2 : !P.room, "wrong level");
    const r = debug.inLevel(P.p);
    check(!blocked(...P.p.toArray(), (r ? r.eye * r.h.scale : 1.79) - 0.4), "obstructed landing");
  }
  function follow(r, path) {
    const ok = (p) => P.room === r && P.p.distanceTo(p) < 0.136;
    stand(path[0]);
    check(ok(P.p.clone().fromArray(path[0])), "start");
    for (const point of path.slice(1)) {
      const dest = P.p.clone().fromArray(point);
      let d = dist(P.p, dest),
        budget = Math.floor(240 + d * 140);
      while (d > 0.002 && budget--) {
        aim(dest);
        stick.y = -Math.min(0.96, d * 1.49);
        tick(1, 0.009);
        d = dist(P.p, dest);
      }
      stick.y = 0;
      tick(2, 0.014);
      if (d > 0.039 && d < 0.223) {
        P.v.set(0, 0, 0);
        aim(dest);
        stick.y = -0.12;
        tick(Math.round(d * 286), 0.01);
        stick.y = 0;
        tick(19, 0.012);
      }
      check(ok(dest), "walk to " + pos(dest));
    }
    tick(13);
  }
  function door(f, r) {
    for (const s of [-1, 1]) {
      const p = offsetPort(f, s * (s < 0 ? 1.03 : 0.556), 0, r.h.y + (r.floor + r.eye) * r.h.scale);
      warp(...p.toArray(), Math.atan2(-s * f.sin, -s * f.cos), -0.04, false);
      tick(6, 0.029);
      check(s > 0 ? P.room === r : !P.room, "door start");
      keys.add("KeyW");
      const crossed = () => (s > 0 ? !P.room : P.room === r);
      for (let i = 0; i < 60 && !crossed(); i++) tick(1, 0.029);
      keys.clear();
      tick(12, 0.029);
      check(crossed(), "walk through door");
    }
    counts.doors++;
  }
  function vault(r, f, path) {
    follow(r, path);
    counts.walks++;
    aim(f.world);
    check(pickPort(P, true)?.port === f, "aim outward");
    hop();
    check(debug.busy(), "start jump");
    let crossed = false;
    for (let i = 0; i < 212; i++) {
      tick(1);
      const x = P.p.x - f.world.x,
        z = P.p.z - f.world.z;
      if (Math.abs(x * f.sin + z * f.cos) >= 0.085) continue;
      check(P.p.y >= f.low + 0.03 && P.p.y <= f.high - 0.03, "vertical clearance");
      check(Math.abs(x * f.cos - z * f.sin) <= f.width * 0.5 - 0.023 && f.open >= 0.91, "open aperture");
      crossed = true;
    }
    check(crossed && P.ground, "missed landing");
    landing(null);
    counts.landings++;
    if (r.index) {
      warp(...offsetPort(f, -0.41).toArray(), 0, 0, true);
      tick(4);
      aim(f.world);
      check(debug.entryHint()?.port === f, "aim from flight");
      debug.use();
      counts.upper++;
    } else {
      aim(f.world);
      check(pickPort(P, true)?.port === f, "aim from landing");
      hop();
      counts.reverse++;
    }
    tick(175);
    check(P.ground, "return");
    landing(r);
    counts.windows++;
  }
  function room(r) {
    const id = (name = r.h.id + "-" + r.index),
      plan = paths[id],
      dest = debug.destination("#room-" + id);
    check(dest?.room === r, "address");
    debug.goRoom(dest);
    tick(18);
    check(P.ground && !P.fly, "arrival");
    landing(r);
    counts.levels++;
    if (r.lift) {
      const target = r.h.here(r.lift[0], r.floor + r.eye, r.lift[1]);
      follow(r, plan.ladder);
      aim(target);
      check(debug.nearestLadder(P, r), "ladder unreachable");
      for (const side of [-1, 1])
        if (r.h.levels[r.index + side]) {
          stand(plan.ladder[0], target);
          debug.floorStep(side);
          const [firstStep, duration] = debug.climb(),
            bearing = r.h.a + r.lift[2];
          let height,
            foot,
            hand,
            steps = 0,
            grips = 0;
          for (let k = 1; k <= 246; k++) {
            step();
            const progress = (k * 0.018 - firstStep) / duration;
            if (progress < 0.02 || progress > 0.98) continue;
            if (first) {
              if (progress > 0.23 && progress < 0.82)
                check(Math.cos(P.yaw - bearing) < -0.98, "camera facing away from ladder");
              continue;
            }
            const { root, arms, legs } = courier.hero;
            check(Math.cos(root.rotation.y - bearing) > 0.98, "courier facing away from ladder");
            if (height != null) check((root.position.y - height) * side > 0, "reversed climb");
            height = root.position.y;
            const leg = legs[0].rotation.x > legs[1].rotation.x,
              arm = arms[0].rotation.x > arms[1].rotation.x;
            if (foot !== void 0 && leg !== foot) steps++;
            if (hand !== void 0 && arm !== hand) grips++;
            foot = leg;
            hand = arm;
          }
          if (!first) check(steps >= 5 && grips >= 5, "missing climbing motion");
          landing(r.h.levels[r.index + side]);
          counts.stairs++;
        }
    }
    r.tasks.forEach((task, i) => {
      follow(r, plan.tasks[i]);
      aim(task.point);
      check(debug.entryHint()?.task === task, "unreachable task " + i);
      counts.tasks++;
    });
    for (const f of r.ports) {
      name = id + "#" + f.i;
      if (f.kind === "door") door(f, r);
      else vault(r, f, plan.windows[f.i]);
    }
  }
  if (!first) {
    function flight(label, hz, seconds, start, drive, limit, climbing = false) {
      name = "flight " + label + " at " + hz;
      const dt = 1 / hz,
        prev = debug.camera.position.clone(),
        point = P.p.clone();
      start();
      prev.copy(debug.camera.position);
      for (let i = 0; i < seconds * hz; i++) {
        drive(i * dt);
        step(1, dt);
        check(prev.distanceTo(debug.camera.position) < limit * dt, "camera jump");
        prev.copy(debug.camera.position);
        if (climbing) {
          point.set(P.p.x, courier.state.y + 0.94 * courier.state.size, P.p.z).project(debug.camera);
          check(Math.abs(point.y) < 0.6 && Math.abs(point.x) < 0.65 && point.z < 1, "courier left frame");
        }
      }
      keys.clear();
    }
    name = "post-table";
    courier.turn(true, false);
    debug.go(0);
    step(8);
    check(courier.atDesk() && courier.hero.root.visible, "start at desk");
    check(!debug.renderer.localClippingEnabled && debug.camera.near === 0.04, "furniture clipping");
    check(Math.abs(courier.state.size / 1.31 - 0.167 / 0.774) < 1e-4, "home scale");
    hop();
    step(66);
    check(P.ground && P.inside && P.support >= 1.31 && P.p.z < 3.6, "jump onto desk");
    check(pickPort(P, true)?.port.type === "ocean", "window facing desk");
    hop();
    step(185);
    check(P.ground && !P.inside && P.p.z < -3, "jump out after landing on desk");
    if (window.__stream) {
      check(!debug.regionReady() && homes.some((h) => !h.shell), "background must still be pending");
      check(window.resumeIslands() > 0, "no district scripts were delayed");
      await debug.background();
      check(debug.regionReady(), "background did not finish");
    }
    // Test the lid and both luggage tiers.
    name = "luggage";
    const place = (x, z, y = 2.47, yaw = 0, fly = false, pitch = -0.12) => {
      warp(x, y, z, yaw, pitch, fly);
      step(42);
    };
    const move = (key, n) => {
      keys.add(key);
      step(n);
      keys.delete(key);
      step(60);
    };
    const onTop = (h) =>
      P.ground && Math.abs(P.support - h) < 0.003 && Math.abs(courier.state.y - h) < 0.003;
    place(4.52, 2.92);
    hop();
    move("KeyW", 23);
    check(onTop(0.605), "jump onto trunk");
    move("KeyS", 20);
    check(onTop(0), "walk off trunk");
    for (const [x, z, h] of [
      [4.496, 1.26, 0.605],
      [4.59, 8.9, 0.62],
      [4.67, 7.869, 1.17],
      [0, 3.5, 1.309],
      [0, 3.176, 1.409]
    ]) {
      place(x, z, 4.87);
      check(onTop(h), "land at " + h);
    }
    name = "under-table";
    place(0, 4.05);
    move("KeyW", 33);
    check(P.p.z > 1.8 && P.p.z < 2.3 && onTop(0), "enter from front");
    hop();
    let high = 0;
    for (let i = 0; i < 76; i++) {
      step(1);
      high = Math.max(high, courier.state.y);
    }
    check(high > 0.44 && high < 0.6 && onTop(0) && !debug.busy(), "underside stops jump");
    move("KeyW", 41);
    check(P.p.z < 0.1 && onTop(0), "walk through");
    for (const x of [-3.91, 2.505]) {
      place(x, 4.05);
      move("KeyW", 32);
      check(P.p.z > 3.58 && P.p.z < 3.68 && onTop(0), "solid leg");
    }
    name = "flight landing";
    for (const [x, z, y, support] of [
      [4.59, 8.9, 2.8, 0.62],
      [0, 3.5, 3.21, 1.309],
      [4.496, 1.26, 3.3, 0.605]
    ]) {
      place(x, z, y, 0, true);
      const feet = courier.state.y;
      debug.fly();
      step(1);
      check(Math.abs(courier.state.y - feet) < 0.03, "no height reset");
      step(60);
      check(onTop(support), "land on furniture");
    }
    place(0, 3.1);
    debug.fly();
    step(65);
    check(P.fly && courier.state.y > 0.1 && courier.state.y < 0.6, "fly under tabletop");
    debug.fly();
    step(61);
    check(onTop(0), "land under table");
    // Check real camera motion across openings and fast climbs.
    name = "uneven flight frames";
    for (const hz of [30, 60, 120]) {
      place(-32, -46, 47, 0.22, true, 0.04);
      let raw = 0,
        moved = 0;
      const frame = 1 / hz;
      keys.add("KeyW");
      keys.add("ShiftLeft");
      for (let i = 0; i < 86; i++) {
        const span = i === 40 ? 0.06 : frame;
        const dt = debug.flightTime(span);
        raw += span;
        moved += dt;
        const prev = debug.camera.position.clone();
        step(1, dt);
        if (i >= 40)
          check(
            prev.distanceTo(debug.camera.position) < 36 * (frame + (0.06 - frame) * 0.27) + 0.012,
            "catch-up jump"
          );
        check(raw >= moved - 1e-5 && raw - moved < 0.04201, "unbounded drift");
      }
      check(Math.abs(raw - moved) < 1e-4, "flight speed");
      keys.clear();
    }
    const forward = () => keys.add("KeyW");
    for (const hz of [17, 30, 60]) {
      const launch = () => {
        debug.go(0);
        step(10);
        debug.depart();
      };
      flight("departure", hz, 3.1, launch, () => {}, 11);
      check(P.p.z < -11.9, "automatic route");
      flight(
        "take over",
        hz,
        2.1,
        launch,
        (t) => {
          if (t > 1.28) forward();
        },
        16
      );
      check(P.p.z < -7, "continued after input");
      flight("ocean return", hz, 1.85, () => place(-0.57, -13, 3.14, Math.PI, true, 0), forward, 18);
      check(P.inside, "return to post");
      flight("rear window", hz, 1.85, () => place(3.18, 7.2, 3.1, Math.PI, true, 0), forward, 18);
      check(P.p.z > 13, "rear exit");
      flight(
        "boost climb",
        hz,
        1.35,
        () => place(-7, -21, 6, 0, true, 1),
        () => {
          forward();
          keys.add("Space");
          keys.add("ShiftLeft");
        },
        70,
        true
      );
      check(P.p.y > 72, "climb speed");
      const accelerate = () => {
        forward();
        keys.add("ShiftLeft");
      };
      flight("hill", hz, 3.5, () => place(-0.57, -12, 5, 0, true, 0), accelerate, 54, true);
      check(P.p.y > 14, "climbed the ridge");
      let under = false;
      flight(
        "low bridge",
        hz,
        1.9,
        () => place(-0.57, -12, 5, 0, true, -0.12),
        () => {
          accelerate();
          keys.add("KeyL");
          const { x, y, z } = P.p;
          if (debug.bridgeAt(x, z) > y + 2 && P.support < y) under = true;
        },
        48,
        true
      );
      check(under, "passed underneath");
      flight("chimney", hz, 1.21, () => place(3.18, 19, 6.3, 0, true, 0), accelerate, 49, true);
      check(P.p.y > 9, "cleared chimney");
      flight(
        "cliff",
        hz,
        1.44,
        () => place(-208.74, 16.46, 1.11, 2.386, true, -0.075),
        accelerate,
        52,
        true
      );
      check(P.p.y > 18, "climbed cliff");
      flight("pier", hz, 1, () => place(-0.258, 25.32, -2.15, -0.011, true, -0.083), forward, 27, true);
      check(P.p.z < 19 && P.p.y > 0.25, "cleared pier");
      flight(
        "strafe",
        hz,
        1.6,
        () => {
          place(-32, -46, 47, 0.22, true, 0.04);
          P.zoom = 0.32;
        },
        (time2) => {
          keys.add("ShiftLeft");
          keys.add(time2 < 0.72 ? "KeyD" : "KeyS");
        },
        46,
        true
      );
      // Keep eye height when crossing the shoreline in flight.
      flight(
        "coast across water",
        hz,
        1.24,
        () => place(-32, -46, 47, 0.22, true, 0.04),
        (t) => {
          if (t > 0.63 && P.fly) debug.fly();
          keys.add("KeyW");
          keys.add("KeyD");
          keys.add("Space");
          keys.add("ShiftLeft");
          check(!P.wet, "premature swimming");
        },
        58,
        true
      );
      check(!P.fly && !P.wet && P.p.y > 41, "gravity resumes");
      P.zoom = 1;
    }
    debug.go(0);
    step(10);
    for (let i = 1; i <= 8; i++) {
      courier.shortcut("Digit" + i);
      check(courier.state.clip === i - 1, "action " + i);
    }
  }
  courier.turn(!first, false);
  for (const house of homes) {
    if (house.remote || (only.length && !only.includes(house.id))) continue;
    counts.houses++;
    if (house.style !== "post")
      for (const level of house.levels) {
        await debug.stock(level);
        check(level.baked && level.received, house.id + " lighting");
        counts.baked++;
        counts.fields++;
      }
    house.levels.forEach(room);
    if (house.style !== "post") debug.releaseRooms(house);
  }
  return counts;
}
// Use live time and physical controls in release mode.
async function playRelease({ page, open, press, status, outside, through }) {
  await open();
  await page.locator("#boot").waitFor({ state: "hidden" });
  if (await page.evaluate(() => !!window.debug)) throw Error("Use the release build");
  const feet = () => page.waitForFunction(() => document.getElementById("minus").hidden);
  await status("上桌");
  await press("f");
  await status("↑");
  await page.locator("#fly").click();
  await feet();
  await status("上桌");
  await page.locator("#takeoff").click();
  await outside();
  const accelerate = ["Shift", "w", "Space"];
  for (const key of accelerate) await page.keyboard.down(key);
  await page.waitForTimeout(450);
  for (const key of accelerate) await page.keyboard.up(key);
  await press("f");
  await feet();
  await press("f");
  await status("↑");
  await press("r");
  await status("上桌");
  await through();
}
async function checkWorld({ page, open }) {
  await page.addInitScript(
    (stream) => {
      window.__test = window.__fixed = true;
      window.requestAnimationFrame = () => 0;
      if (!stream) return;
      // Hold remote chunks until after landing.
      window.__stream = true;
      const append = Element.prototype.append,
        pending = [];
      Element.prototype.append = function (...args) {
        if (/\/routes-\d+\.js$/.test(args[0]?.src)) pending.push(() => append.apply(this, args));
        else append.apply(this, args);
      };
      window.resumeIslands = () => {
        Element.prototype.append = append;
        pending.forEach((run2) => run2());
        return pending.length;
      };
    },
    process.env.STREAM === "1" && process.env.FIRST !== "1"
  );
  await open();
  await page.waitForFunction(() => window.debug?.ready, null, { polling: 25, timeout: 9e4 });
  const paths = require("../../data/routes.json"),
    first = process.env.FIRST === "1";
  const result = await page.evaluate(exercise, { paths, only, expected, first });
  console.table(result);
  if (!result.houses) throw Error("No houses selected");
  if (!only.length) require("node:assert/strict").deepEqual(result, expected);
}
const release = process.env.RELEASE === "1";
play(file, release ? playRelease : checkWorld).then(() => {
  if (release) console.log("Release flight, landing and window controls passed");
});
