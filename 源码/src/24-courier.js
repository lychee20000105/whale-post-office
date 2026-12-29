// Keep the original joints and paper cuts.
function makeCourier() {
  const hero = model(resource("traveller"));
  const {
    root,
    torso,
    hood,
    eyes,
    wings,
    ribbon,
    legs,
    arms,
    hip,
    letter,
    plane,
    papers,
    styles,
    outfits
  } = hero;
  const settingsKey = "whale-isles:paper-v1";
  let wear = [1, 1, 1, 1],
    third = true;
  const saved = recall(settingsKey, {});
  if (
    Array.isArray(saved.wear) &&
    saved.wear.length === 4 &&
    saved.wear.every((i) => Number.isInteger(i) && outfits[i])
  )
    wear = saved.wear;
  third = saved.third !== false && !location.hash.startsWith("#look-");
  const save = () => remember(settingsKey, { wear, third });
  const state = {
    seat: 0,
    style: 0,
    display: false,
    clip: -1,
    begin: -5,
    reach: -5,
    reset: true,
    heading: 0,
    pace: 0,
    flap: 0,
    weight: 0,
    lift: 0,
    carryX: 0,
    carryZ: 0,
    swim: 0,
    fall: 0,
    heel: 0,
    step: 0,
    last: V(),
    focus: V(),
    clearance: 0.57,
    bank: 0,
    size: 1,
    profile: 0,
    dist: 4,
    wall: 0,
    shelter: 0
  };
  const mirror = $("#view"),
    wardrobe = $("#closet"),
    box = $("#paperBox");
  const soft = (k, to, rate, dt) => (state[k] = scaleTo(state[k], to, rate, dt));
  const isOpen = () => !box.hidden;
  scene.add(root);
  const nightFill = uniform(0),
    softFill = uniform(0);
  for (const m of papers) {
    m.onBeforeCompile = (shader) => {
      assign(shader.uniforms, { nightFill, softFill });
      afterChunk(shader, "begin_vertex", "edgeDist=fold;", "attribute vec3 fold; varying vec3 edgeDist;\n");
      afterChunk(
        shader,
        "map_fragment",
        `
        #ifdef USE_BUMPMAP
          vec3 toothColor=texture2D(map,vMapUv*.537).rgb;
          float fibre=clamp(toothColor.g-.983,-.15,.03);
          diffuseColor.rgb*=1.+fibre*.944;
        #endif
        float dist=min(edgeDist.x,min(edgeDist.y,edgeDist.z)), footprint=max(fwidth(dist),.00017);
        float amount=1.-smoothstep(0.,.0023+footprint*.6,dist), tooth=amount*min(.006/footprint,1.);
        diffuseColor.rgb*=1.-vec3(.164,.221,.252)*tooth;
        diffuseColor.rgb+=vec3(.159,.107,.05)*tooth*(.62+.38*(gl_FrontFacing?1.:0.));`,
        "varying vec3 edgeDist; uniform float nightFill,softFill;\n"
      );
      replaceChunk(
        shader,
        "opaque_fragment",
        `
        float rim=pow(1.-max(0.,${facingGL}),3.);
        vec3 edgeLight=mix(vec3(.164,.106,.055),vec3(.088,.147,.224),nightFill);
        outgoingLight+=diffuseColor.rgb*(softFill*vec3(1.,.79,.57)+nightFill*vec3(.156,.204,.252));
        outgoingLight+=edgeLight*rim*(.94+nightFill);
        #include <opaque_fragment>`
      );
    };
    m.customProgramCacheKey = () => "paper-fibre";
  }
  function wearSuit() {
    styles.forEach((list, i) => {
      for (let [obj, prop, choices2] of list) obj[prop] = choices2[wear[i]];
    });
  }
  wearSuit();
  const shade = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      opacity: 0.53,
      map: (() => {
        const el = element("canvas");
        el.width = el.height = 128;
        const c = el.getContext("2d"),
          grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        for (let [r, a] of [
          [0, 1],
          [0.24, 0.78],
          [0.56, 0.3],
          [1, 0]
        ])
          grad.addColorStop(r, "rgba(43,22,13," + a + ")");
        c.fillStyle = grad;
        c.fillRect(0, 0, 128, 128);
        return new T.CanvasTexture(el);
      })(),
      color: 5253140
    })
  );
  shade.rotation.x = -PI / 2;
  shade.renderOrder = 1;
  scene.add(shade);
  const feet = [-1, 1].map(() => {
    const o = shade.clone();
    o.material = shade.material.clone();
    scene.add(o);
    return o;
  });
  function turn(on = !third, remember2 = true) {
    third = on;
    homePose();
    if (!third) closeBox();
    P.zoom = 1;
    updateView();
    if (remember2) save();
  }
  function updateView() {
    document.body.classList.toggle("roaming", third);
    mirror.title = third ? "切到第一人称 · V" : "切到第三人称 · V";
    mirror.setAttribute("aria-label", mirror.title);
    mirror.setAttribute("aria-pressed", third);
    mirror.dataset.mode = third ? "third" : "first";
    mirror.querySelector("span").textContent = third ? "第三人称" : "第一人称";
  }
  updateView();
  const actionsList = ["挥手", "行礼", "转圈", "读信", "放纸飞机", "坐下", "伸懒腰", "折成信"];
  const length = [2.25, 1.93, 2.47, 3.64, 3.74, Infinity, 2.92, 2.91];
  function play(id) {
    if (riding || busy()) return;
    if (!third) turn(true);
    if (state.clip === id && id === 5) id = -1;
    if (id >= 0 && (P.fly || P.wet) && id !== 0) {
      msg("落地后再试这个动作吧", 1.6);
      return;
    }
    assign(state, { clip: id, begin: elapsed });
    if (id >= 0) chime(id === 4 ? [72, 79, 86] : [69, 76], 0.042);
    refresh();
  }
  function event() {
    state.reach = elapsed;
  }
  const takeoffCurve = (a) => ease((a.age - a.run) / (a.first - a.run));
  const jumpCurve = (a) =>
    a?.jump ? takeoffCurve(a) * ease((a.duration - a.age) / (a.duration - a.first - a.second)) : 0;
  function animate(t, dt, velocity) {
    const { pace, flap, weight, swim, heel, fall, step: q } = state,
      active = state.clip,
      age = t - state.begin;
    if (
      active >= 0 &&
      (age >= length[active] ||
        busy() ||
        riding ||
        (active !== 0 && (velocity > 0.34 || !P.ground || P.wet || P.fly)))
    ) {
      state.clip = -1;
      refresh();
    }
    const weightNow = state.clip < 0 ? 0 : ease(age / 0.409) * ease((length[state.clip] - age) / 0.454);
    const pose = (id) => (state.clip === id ? weightNow : 0);
    const greet = pose(0),
      bow = pose(1),
      twirl = pose(2),
      read = pose(3),
      send = pose(4),
      sit = soft("seat", pose(5), 16, dt),
      stretch = pose(6),
      fold = pose(7);
    const hold = send * ease((1.367 - age) * 5),
      seal = state.clip === 7 ? ease((age - 0.36) / 0.43) * ease((length[7] - age - 0.38) / 0.43) : 0;
    const pulse = sin(t * 2.61),
      moving = pace * (1 - flap) * (1 - swim);
    const sitDown = sit + heel * 0.306,
      hop = twirl * max(0, sin((age - 0.391) * 5.22)),
      a = passage;
    const ladder = a?.grip || 0;
    // One contact per rung. Reverse the poses on descent.
    const rung = ladder ? (a.height * a.rungs - 0.759) * PI : 0;
    const vault = jumpCurve(a);
    const lung = 1 - abs(2 * ease((t - state.reach) / 0.892) - 1),
      run = clamp((velocity - 3.1) * 0.235);
    const phase = sin(q),
      stride = 0.49 + 0.33 * run;
    const breath = 0.012 * pulse,
      pitch =
        flap * 0.96 +
        swim * 1.075 +
        0.198 * moving +
        0.184 * run * moving +
        0.802 * bow +
        0.119 * read +
        0.234 * lung +
        0.23 * heel +
        0.94 * vault;
    hip.position.set(
      0.024 * moving * phase,
      0.368 +
        0.026 * moving * abs(cos(q)) +
        0.039 * flap * pulse -
        0.289 * sitDown -
        0.044 * heel +
        0.298 * hop -
        0.282 * fold +
        0.033 * swim * sin(t * 4),
      0
    );
    hip.scale.y = (1 + breath - 0.458 * fold - 0.082 * heel + 0.073 * stretch) * (1 - 0.999 * seal);
    hip.scale.x = hip.scale.z = 1 - 0.521 * seal;
    hip.position.y *= 1 - 0.944 * seal;
    hip.visible = seal < 0.99;
    hip.rotation.set(0, twirl ? TAU * ease((age - 0.381) / 1.794) : 0, 0);
    torso.rotation.set(
      pitch + 0.019 * pulse + 0.64 * fold - 0.111 * stretch,
      0.093 * moving * phase + 0.03 * sin(t * 1.73) - 0.216 * hold,
      0.036 * moving * phase +
        0.033 * greet +
        0.141 * twirl * sin(age * 5.7) +
        swim * 0.171 * sin(t * 6.1) -
        state.bank
    );
    hood.rotation.set(
      -0.056 +
        0.043 * sin(t * 2.31) -
        pitch * 0.689 +
        0.438 * bow +
        0.39 * read +
        0.212 * fold -
        0.11 * stretch +
        0.041 * sit -
        (a?.step || 0) * ladder * 0.198,
      0.125 * sin(t * 1.86) + greet * 0.08 + 0.163 * send,
      0.032 * cos(t * 1.83) + 0.15 * greet + 0.109 * read - 0.137 * stretch - 0.05 * moving * phase
    );
    const blink = 1 - ease(abs(((t * 1.132 + 0.523) % 4.74) - 0.13) / 0.08);
    for (let i = 0; i < 2; i++) {
      const d = i * 2 - 1,
        l = legs[i],
        arm = arms[i],
        swing = d * phase,
        climb = d * cos(rung),
        pull = d * sin(rung);
      eyes[i].scale.y = 1 - 0.927 * max(blink, clamp(bow * 1.72 - 0.513), stretch * 0.94, sit * 0.76);
      const strideX = -swing * stride * moving,
        kick = d * 0.38 * weight + 0.244 * flap - 0.184 * fall + swim * (0.428 + 0.231 * d * sin(t * 9));
      l.rotation.x =
        strideX +
        kick -
        ladder * (0.998 + 0.338 * climb) -
        sit * 1.47 -
        d * vault * 0.76 +
        fold * 1.262 +
        heel * 0.298;
      l.rotation.z =
        d * (0.026 + 0.069 * moving + 0.129 * weight + 0.14 * twirl + 0.05 * sit + 0.064 * flap);
      l.position.y =
        0.071 +
        0.068 * clamp(d * cos(q)) * moving -
        0.314 * (1 - cos(strideX)) -
        0.031 * moving * abs(cos(q)) +
        ladder * (0.154 + 0.139 * climb + 0.197 * pull * max(0, -climb)) +
        0.073 * heel;
      l.children[0].rotation.x =
        -l.rotation.x * (0.87 - 0.58 * weight - 0.411 * flap - 0.52 * swim + 0.13 * ladder) +
        0.157 * run * moving;
      const raised = i === 1 ? greet + stretch : stretch;
      arm.position.x = d * (0.191 + 0.074 * raised);
      arm.scale.y = 1 + 0.164 * raised + 0.161 * ladder;
      arm.position.z = ladder * (0.032 + 0.032 * climb);
      arm.rotation.x =
        -0.076 +
        swing * stride * 0.84 * moving -
        flap * 0.237 +
        swim * (0.68 + 1.1 * sin(t * 6.1 + i * PI)) -
        0.24 * weight -
        0.33 * sit -
        0.38 * bow +
        0.294 * vault;
      arm.rotation.z =
        d *
        (0.19 +
          0.029 * pulse +
          flap * 1.019 +
          0.731 * weight +
          twirl * 1.31 +
          stretch * 1.849 +
          0.237 * sit +
          ladder * 0.13 +
          swim * 1.07 +
          0.541 * vault);
      if (i === 1) {
        arm.rotation.z += greet * (1.881 + 0.275 * sin(t * 11.73));
        arm.rotation.x -= greet * 0.311;
        arm.rotation.x -=
          lung * 1.39 + send * (0.557 + 1.56 * ease((age - 0.44) * 1.69) - 1.31 * ease((age - 1.17) * 3.4));
      }
      arm.rotation.x -= read * 1.422 + ladder * (1.473 - 0.709 * pull - 0.051 * climb);
      arm.rotation.z -= d * 0.43 * read;
      const wing = wings[i],
        spread = max(state.display ? 1 : 0, flap);
      wing.visible = spread > 0.025;
      wing.rotation.set(
        -0.898 * flap + 0.219 * (state.display ? 1 : 0),
        d * 0.023,
        d * (0.127 + 0.088 * sin(t * 3.6) + 0.85 * (1 - spread))
      );
      wing.scale.setScalar(max(0.018, spread));
    }
    for (let [n, i, f] of ribbon) {
      n.rotation.y = i === 0 ? 0.31 + flap * 0.968 + moving * 0.614 + f * 0.133 : 0.113 * sin(t * 3 - i);
      n.rotation.z =
        (i === 0 ? 0.223 - f * 0.335 : 0) +
        0.153 * sin(t * 4.67 - i * 0.75 + f) +
        flap * 0.084 +
        0.083 * moving * sin(q - i);
      n.rotation.x = 0.236 * sin(t * 4.1 - i) + f * 0.311 - state.bank * 0.36;
    }
    letter.visible = read > 0.01 || seal > 0.01;
    letter.position.set(0, 0.766 + 0.047 * read + 0.019 * sin(t * 5), 0.41 * read);
    letter.rotation.set(-0.318, 0.108 * sin(t * 3.88), -0.041);
    letter.scale.setScalar(read + 1.824 * seal);
    if (seal) {
      letter.position.set(0, 0.112 - 0.092 * seal, 0);
      letter.rotation.set(-PI * 0.5, 0, 0.194 * seal);
    }
    const glide = clamp((age - 1.173) / 2.52),
      arc = PI * glide;
    plane.visible = send > 0.01;
    plane.position.set(
      0.33 + 0.645 * sin(arc * 1.21) - 1.24 * glide * glide,
      0.58 + 0.469 * ease(age / 0.984) + 0.972 * sin(arc * 0.919) + 0.113 * glide,
      0.293 + 0.614 * sin(2 * arc) - 0.358 * glide
    );
    plane.rotation.set(-0.357 + 0.691 * glide, 0.713 + arc * 1.779, -0.484 * sin(arc * 2.16));
    plane.scale.setScalar(send * (1 - 0.321 * glide));
  }
  function homePose() {
    if (P.home) {
      P.p.z = third ? 5.31 : 7.3;
      P.p.y = third ? 2.47 : 3.06;
      P.support = 0;
      P.eye = P.p.y;
    }
    assign(state, { reset: true, leap: null, clip: -1, route: null, gliding: false });
  }
  homePose();
  function atDesk() {
    const p = P.p;
    return (
      third &&
      !P.fly &&
      P.ground &&
      !busy() &&
      P.inside &&
      p.z > 3.64 &&
      p.z < 5.93 &&
      p.x > -4.18 &&
      p.x < 2.81 &&
      cos(P.yaw) > 0.55 &&
      p.y < 2.96
    );
  }
  function mount() {
    state.leap = { z: P.p.z, t: 0 };
    P.home = P.ground = false;
    P.v.set(0, 7.78, 0);
  }
  function leap(dt) {
    const run = state.leap;
    if (!run) return;
    if (!third || P.fly || busy() || run.t >= 0.59) return (state.leap = null);
    run.t += dt;
    const clear = P.p.y - 2.47 >= 1.31;
    const z = max(clear ? 3.176 : 3.712, lerp(run.z, 3.176, ease(run.t / 0.57)));
    P.v.z = clamp((z - P.p.z) / dt, -5.62, 1.7);
  }
  const parts = ["整套", "头饰", "外衣", "围巾", "纸翼"],
    colors = ["#eee1be", "#29736e", "#db8074", "#384e83", "#3c8196", "#163852"];
  const actions = $("#motions"),
    stylesBox = $("#patterns"),
    tabs = $("#parts");
  const motionButtons = choices(actions, actionsList, play);
  const tabsList = choices(tabs, parts, (i) => {
    state.style = i;
    state.display = i === 4;
    refresh();
  });
  const rack = choices(
    stylesBox,
    outfits.map((x) => x[0]),
    (i) => {
      if (state.style) wear[state.style - 1] = i;
      else wear.fill(i);
      wearSuit();
      save();
      refresh();
      chime([83, 88], 0.036);
    }
  );
  for (let [i, b] of rack.entries()) b.style.setProperty("--swatch", colors[i]);
  for (let [i, b] of motionButtons.entries()) b.title = "按 " + (i + 1) + " · " + actionsList[i];
  function refresh() {
    motionButtons.forEach((b, i) => b.setAttribute("aria-pressed", state.clip === i));
    motionButtons[5].textContent = state.clip === 5 ? "站起" : "坐下";
    tabsList.forEach((b, i) => b.setAttribute("aria-pressed", i === state.style));
    rack.forEach((b, i) => {
      b.textContent = outfits[i][state.style];
      b.setAttribute(
        "aria-pressed",
        state.style ? wear[state.style - 1] === i : wear.every((s) => s === i)
      );
    });
    wardrobe.setAttribute("aria-expanded", isOpen());
    $("#suitName").textContent = wear.every((i) => i === wear[0]) ? outfits[wear[0]][0] : "自由搭配";
  }
  function closeBox() {
    if (!isOpen()) return;
    box.hidden = true;
    state.display = false;
    document.body.classList.remove("dressing");
    wardrobe.setAttribute("aria-expanded", false);
  }
  function openBox() {
    if (isOpen()) return closeBox();
    if (riding || busy()) return msg("回到地面后再打开行囊", 1.7);
    if (!third) turn(true);
    if (mask) toggleHud();
    state.back = false;
    $("#showBack").textContent = "看背面";
    state.display = state.style === 4;
    box.hidden = false;
    times.hidden = true;
    document.body.classList.add("dressing");
    refresh();
  }
  mirror.onclick = () => turn();
  wardrobe.onclick = openBox;
  $("#backToSea").onclick = closeBox;
  $("#showBack").onclick = () => {
    state.back = !state.back;
    $("#showBack").textContent = state.back ? "看正面" : "看背面";
  };
  function shortcut(code) {
    if (code === "KeyV") turn();
    else if (code === "KeyX") openBox();
    else if (/^Digit[1-8]$/.test(code)) play(+code[5] - 1);
    else if (code === "Escape" && isOpen()) closeBox();
    else return false;
    return true;
  }
  const along = V(),
    goal = V(),
    toe = V(),
    cast = V(),
    test = V();
  // Keep ordinary depth occlusion. The camera crosses walls only at openings.
  function atOpening(r, point) {
    for (const f of r.ports) {
      if (f.open < 0.52 || P.p.y < f.low - 0.08 || P.p.y > f.high + 0.08) continue;
      const { u, v } = portSpace(f, point.x, point.z);
      if (abs(v) <= 0.98 && abs(u) < f.width * 0.5 + 0.08) return true;
    }
    return false;
  }
  function roomLimit(r, distance, size) {
    if (!r || passage?.f) return distance;
    const h = r.h;
    for (let d = 0.3 * size; d < distance; d += 0.064) {
      const { x, y, z } = cast.copy(state.focus).addScaledVector(along, d);
      const q = houseLocal(h, x, y, z, test);
      if (q.y > r.ceiling - 0.16 || q.y < r.floor + 0.08) return d;
      if (wallDistance(r, q.x, q.y, q.z) < r.thick + 0.11) {
        if (P.fly && atOpening(r, cast)) return distance;
        return d;
      }
    }
    return distance;
  }
  function follow(size, y, dt, snap, dx, dz) {
    const portrait = innerHeight > innerWidth,
      r = P.room,
      a = passage,
      profile = soft("profile", isOpen() ? 1 : 0, 8, dt);
    const small = r && !P.inside,
      inside = soft("inside", small ? 1 : 0, 6, dt),
      home = soft("home", P.inside ? 1 : 0, 6, dt);
    const range = P.fly ? 10.73 : 9.52;
    const distance = lerp(
      (range - 0.959 * inside - 0.21 * home) * clamp(P.zoom, 0.544, 1.46),
      portrait ? (state.display ? 6.34 : 4.41) : state.display ? 4.16 : 3.15,
      profile
    );
    let reach = size * distance,
      byLadder = 0,
      highView = 0;
    if (r?.lift && !P.fly && profile < 0.01) {
      const [x, z, b] = r.lift,
        h = r.h;
      const q = houseLocal(h, P.p.x, y, P.p.z, test),
        d = hypot(q.x - x, q.z - z);
      const facing = ease((cos(P.yaw - b - h.a - PI) - 0.45) / 0.45);
      byLadder = ease((1.615 - d) / 0.93) * facing;
      reach = lerp(reach, min(reach, max(0.66, 1.036 - d * 0.66) * h.scale), byLadder);
      // Look down the gap at a blocked ladder.
      if (
        byLadder &&
        h.solids.some(
          (o) =>
            o.max > r.floor + 0.35 &&
            o.min < r.floor + 0.93 &&
            covers(o, x - 1.31 * sin(b), z - 1.31 * cos(b), 0.08)
        )
      )
        highView = byLadder;
    }
    const dist = soft("dist", reach, snap ? 1e5 : 6.7, dt),
      aimDown = 0.202 - 0.096 * home + 0.059 * inside;
    // Keep the desk and legs solid in front of the lens.
    const low = P.footRoom && !a && P.overhead - y < 4.85 * size;
    const shelter = soft("shelter", Number(!!low), snap ? 1e5 : low ? 16 : 7, dt);
    const through =
      P.fly && P.p.z < 4.8 && P.p.z > -12 && P.p.y < 6
        ? ease((4.8 - P.p.z) / 5.8) *
          ease((P.p.z + 12) / 6.7) *
          ease((1.84 - abs(P.p.x)) / 0.65) *
          ease((cos(P.yaw) - 0.4) / 0.48) *
          ease((6 - P.p.y) / 0.86)
        : 0;
    let pitch = a && !a.f ? -0.249 : clamp(P.pitch * 0.84 - aimDown, -1.21, 0.566);
    pitch = lerp(pitch, max(-0.192, pitch), through);
    pitch += 0.147 * shelter;
    // Check terrain along the camera arm.
    let limit = 0.57;
    if (!a && !P.fly && !r && !P.wet) {
      for (let i = 1; i <= 7; i++) {
        const d = (dist * i) / 7;
        const ground = max(sea, surface(P.p.x + d * sin(P.yaw), P.p.z + d * cos(P.yaw)));
        limit = min(limit, Math.atan((y - ground + 0.121 * size) / d + (1.54 * size) / dist));
      }
      limit = max(-0.897, limit);
    }
    const cap = soft("clearance", limit, snap ? 1e5 : limit < state.clearance ? 9 : 4.6, dt);
    const tilt = lerp(min(pitch, cap, lerp(0.57, -1.037, highView)), -0.062, profile);
    if (snap) {
      state.yaw = P.yaw;
      state.pitch = tilt;
    }
    state.yaw = angle(state.yaw, P.yaw, factor(dt, a ? 4.6 : 18));
    const rx = soft("pitch", tilt, a ? 5 : 16, dt),
      ry = state.yaw;
    along.set(sin(ry) * cos(rx), -sin(rx), cos(ry) * cos(rx));
    const fov = portrait ? 64 : 55,
      tableHeight = clamp(y / 1.31);
    const aim = lerp(
      (portrait ? 1.78 : 2.03) + (P.fly ? 0.16 : 0) + home * (portrait ? 0.446 : 0.9 - 0.556 * tableHeight),
      0.911,
      profile
    );
    // Center the folded body near walls.
    const close = state.aloft ? ease((8.1 - (dist - state.wall) / size) / 6.1) : 0;
    const heightAim = lerp(lerp(lerp(aim, 1.84, through), 1.59, shelter), 0.97, close);
    goal.set(P.p.x, y + lerp(heightAim, 1.055, byLadder) * size, P.p.z);
    const panel = profile > 3e-4 ? box.getBoundingClientRect() : {};
    const px = portrait ? 0 : profile * ((panel.width || 348) + innerWidth * 0.044) * 0.5;
    const py = portrait ? profile * ((panel.height || 315) + 10 - innerHeight * 0.11) * 0.5 : 0,
      focus = state.focus;
    if (snap) {
      state.lift = state.carryX = state.carryZ = 0;
      focus.copy(goal);
    } else {
      // Track sustained climbs and filter grade changes separately.
      const manual = state.aloft && !flight2;
      const budget = abs(P.v.y) * dt;
      const climb = manual ? clamp(state.travelY, -budget, budget) : 0;
      const terrain = manual ? (state.travelY - climb) / dt : 0;
      // An uphill correction is a change of grade, not a new thrust input.
      const lift = soft("lift", clamp(terrain, -38, 38), 19, dt);
      const rise = manual ? 0.97 * (climb + lift * dt) : 0;
      // Carry measured displacement through boost and soften braking.
      const track = manual ? 1 : 0,
        follow2 = portrait ? 0.919 : 0.827;
      focus.x += soft("carryX", (dx / dt) * track, 31, dt) * dt * follow2;
      focus.z += soft("carryZ", (dz / dt) * track, 31, dt) * dt * follow2;
      const height = scaleTo(focus.y + rise, goal.y, P.ground || a ? 8.4 : 6.82, dt);
      focus.lerp(goal, factor(dt, 16));
      focus.y = height;
    }
    let roomDist = roomLimit(r, dist, size);
    if (
      !P.fly &&
      !P.inside &&
      P.p.z < -1.71 &&
      P.p.z > -9 &&
      abs(P.p.x) < 6.1 &&
      along.z > 0.02 &&
      focus.y < 5.4
    ) {
      const margin = clamp((-P.p.z - 2) / 2) * ease((5.05 - focus.y) / 1.44);
      const porch = max(4.18 * size, (-2.64 - P.p.z) / along.z);
      roomDist = min(roomDist, lerp(dist, porch, margin));
    }
    const gap = roomDist >= dist ? 0 : dist - roomDist;
    const rate = gap > state.wall ? 32 : 6;
    const change = P.fly && !snap ? clamp(gap - state.wall, -0.53, 0.53) : gap - state.wall;
    const blocked = soft("wall", state.wall + change, snap ? 1e5 : P.fly ? 9 : rate, dt);
    camera.position
      .copy(focus)
      .addScaledVector(along, max(1.65 * size, dist - (P.fly ? blocked : max(gap, blocked))));
    let pitchView = rx,
      yawView = ry;
    if (a && !a.f) {
      // Follow the feet and pull in above the shoulders at floor openings.
      const blend = ease(1 + (a.age - a.first) / min(0.54, a.first)) * ease((a.duration - a.age) / 0.351);
      const h = a.from.h,
        scale = h.scale,
        gap2 = (h.y + a.lid.floor * scale - y) / scale;
      const ceiling = gap2 - (a.lid.floor - h.levels[a.lid.index - 1].ceiling);
      const narrow = ease((2.075 - ceiling) / 1.015) * ease((gap2 + 0.15) / 0.61);
      const radius = lerp(0.948, 0.204, narrow) * scale;
      const up = lerp(0.679, 1.008, narrow) * scale;
      const view = angle(a.goalYaw, ry, 1) - a.goalYaw;
      const side = clamp(view, -0.74, 0.74) * (1 - 0.86 * narrow);
      yawView = angle(ry, a.goalYaw + side, blend);
      pitchView = lerp(rx, -atan2(up - 0.93 * size, radius + (0.039 + 0.052 * a.height) * scale), blend);
      const cx = P.p.x - sin(a.bearing) * (0.039 + 0.052 * a.height) * a.grip * scale;
      const cz = P.p.z - cos(a.bearing) * (0.039 + 0.052 * a.height) * a.grip * scale;
      camera.position.lerp(cast.set(cx + sin(yawView) * radius, y + up, cz + cos(yawView) * radius), blend);
    }
    camera.rotation.set(pitchView, yawView, 0, "YXZ");
    if (profile > 3e-4) camera.setViewOffset(innerWidth, innerHeight, px, py, innerWidth, innerHeight);
    else if (camera.view?.enabled) camera.clearViewOffset();
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  const pin = V();
  function keepClear(projected) {
    if (!root.visible || riding || isOpen()) return;
    const depth = pin.copy(root.position).applyMatrix4(camera.matrixWorldInverse).z;
    const scale = (state.size * camera.projectionMatrix.elements[5]) / max(0.1, -depth);
    pin.y += state.size * 0.922;
    pin.applyMatrix4(camera.projectionMatrix);
    const gap = (0.711 * scale * innerHeight) / innerWidth + 25 / innerWidth,
      dx = projected.x - pin.x;
    if (abs(dx) < gap && abs(projected.y - pin.y) < 1.052 * scale + 26 / innerHeight)
      projected.x = pin.x + (dx < 0 ? -gap : gap);
  }
  function tick(t, dt) {
    const { p, v, room, fly, wet, ground, inside } = P,
      a = passage,
      snap = state.reset || (!state.aloft && p.distanceToSquared(state.last) > 10);
    state.reset = false;
    const velocity = snap ? 0 : distance(p, state.last) / dt;
    const dx = p.x - state.last.x,
      dz = p.z - state.last.z;
    state.aloft = fly || (!snap && state.aloft && !ground && !wet && !a);
    state.last.copy(p);
    if (isOpen() && (velocity > 0.3 || busy() || riding || (fly && !state.wasFlying))) closeBox();
    state.wasFlying = fly;
    root.visible = third && !riding;
    shade.visible = feet[0].visible = feet[1].visible = false;
    if (!root.visible) {
      const seat = currentSeat();
      if (third && seat?.offset) {
        const { mount, offset, scale } = seat;
        mount.updateMatrixWorld();
        root.visible = true;
        root.position.copy(offset).applyMatrix4(mount.matrixWorld);
        mount.getWorldQuaternion(root.quaternion);
        root.scale.setScalar(scale);
        state.flap = state.pace = state.weight = state.swim = state.heel = state.bank = 0;
        animate(t, dt, 0);
        if (riding === "launch")
          arms.forEach((o, i) => o.rotation.set(-1.41, 0.07 * (1 - 2 * i), 0.264 * (2 * i - 1)));
      }
      if (camera.view?.enabled) camera.clearViewOffset();
      state.reset = true;
      return;
    }
    if (snap) {
      assign(state, {
        seat: 0,
        inside: Number(!!room && !inside),
        home: Number(inside),
        flap: Number(fly)
      });
      state.rise = state.heel = state.weight = state.swim = state.bank = state.pace = 0;
      state.heading = P.yaw + (P.home || isOpen() ? -0.22 : PI);
    }
    const targetSize = inside ? paperScale : roomSize(room?.h?.scale);
    const size = soft("size", targetSize, snap ? 1e5 : 6.9, dt),
      airborne = !(ground || fly || wet || a),
      climbing = a && !a.f;
    const f = a?.f,
      mid = jumpCurve(a);
    const flat = mid * clamp((1.92 * size - (f ? f.high - f.low : 0)) / size, 0.029, 0.456),
      body = size * (1 - flat);
    const eye = P.eye || 1.79,
      h = P.support,
      gliding = fly || wet;
    let y = ground ? h : max(h, p.y - eye);
    if (fly) {
      const height = max(sea - 0.21, h, p.y - 0.92 * size);
      if (!state.gliding && !snap) state.rise = state.y - height;
      y = height + soft("rise", 0, flight2 ? 3.4 : 5.2, dt);
    } else if (wet) y = clamp(p.y - 1.31 * size, sea - 0.575 * size, sea + 0.18);
    else if (a) {
      if (state.route !== a) {
        a.feet = state.y ?? p.y - eye;
        const endEye = a.to ? insideHeight(a.to) : a.side > 0 ? 1.79 : insideHeight(f.level);
        a.targetHeight = a.end.y - endEye;
      }
      if (a.jump) {
        const lift = takeoffCurve(a),
          drop = ease((a.age - a.first - a.second) / (a.duration - a.first - a.second));
        const vault = clamp(a.near.y - 0.74 * size, f.low + 0.042, f.high - 1.68 * size);
        const height = lerp(a.feet, vault, lift) + (0.213 + (a.desk ? 0.398 : 0)) * sin(PI * lift);
        y = lerp(height, a.targetHeight, drop) + 0.081 * sin(PI * drop);
      } else if (a.f) y = lerp(a.feet, a.targetHeight, ease(a.age / a.duration));
      else y = p.y - lerp(insideHeight(a.from), insideHeight(a.to), a.step > 0 ? a.height : 1 - a.height);
    } else if (!snap) {
      if (state.route) y = state.route.targetHeight;
      else if (airborne && !state.gliding) y = max(h, min(y, state.y + dt * max(0, v.y + 0.22)));
    }
    if (!snap && !gliding && !a && !state.route && ground && !P.footRoom && abs(y - state.y) > 0.038)
      y = scaleTo(state.y, y, 23, dt);
    state.route = a;
    state.gliding = gliding;
    state.travelY = !snap && state.aloft ? y - state.y : 0;
    state.y = y;
    const walking = velocity > 0.122;
    let heading = state.heading;
    if (!climbing && (isOpen() || (state.clip >= 0 && !walking) || P.home))
      heading = P.yaw + (isOpen() && state.back ? PI : 0) - 0.19;
    else if (climbing) {
      const go = walking ? atan2(dx, dz) : state.heading;
      const lock = ease((a.age - a.first + 0.33) / 0.25) * ease((a.duration - a.age) / 0.21);
      heading = angle(go, a.bearing, lock);
    } else if (walking) heading = atan2(dx, dz);
    else if (fly) heading = P.yaw + PI;
    const spin = angle(state.heading, heading, 1) - state.heading;
    state.heading += spin * factor(dt, climbing ? 19 : walking ? 13 : 8.21);
    soft("bank", clamp(spin * 0.17, -0.28, 0.28) * (fly || (walking && !climbing) ? 1 : 0), 8, dt);
    if (state.air && !airborne && ground) state.heel = 1;
    state.air = airborne;
    soft("heel", 0, 9, dt);
    soft(
      "pace",
      clamp(velocity / 1.58) * (climbing ? 1 - a.grip : (ground && !a?.jump) || (f && !a.jump) ? 1 : 0),
      12.65,
      dt
    );
    state.step += dt * min(16.8, (velocity * 2.37) / size);
    soft("weight", Number(airborne), 11, dt);
    soft("fall", airborne ? clamp(-v.y / 5, -1, 1) : 0, 8, dt);
    soft("swim", wet ? 1 : 0, 8, dt);
    soft("flap", Number(fly), 8, dt);
    nightFill.value = night.value;
    softFill.value = inside ? 0.163 : room ? 0.228 : 0.071;
    root.position.set(p.x, y + 0.002, p.z);
    root.rotation.set(0, state.heading, 0);
    root.scale.setScalar(body);
    animate(t, dt, velocity);
    if (!wet && !a && abs(y - h) < 3.43 && y > h - 0.06) {
      const rise = clamp((y - h) / size / 3.43);
      shade.visible = true;
      shade.position.set(p.x, h + 0.004, p.z);
      shade.scale.set(1.12 * size, size * 0.833, 1);
      shade.material.opacity = 0.604 * (1 - rise);
      for (let i = 0; i < 2; i++) {
        const s = feet[i];
        legs[i].children[0].getWorldPosition(toe);
        s.position.set(toe.x, h + 0.007, toe.z);
        s.material.opacity = 0.58 * clamp(1 - (toe.y - h - 0.103 * size) / (0.373 * size));
        s.visible = s.material.opacity > 0.02;
        s.rotation.order = "YXZ";
        s.rotation.y = state.heading;
        s.scale.set(0.344 * size, 0.417 * size, 1);
      }
    }
    follow(size, y, dt, snap, dx, dz);
  }
  return {
    keepClear,
    homePose,
    atDesk,
    mount,
    leap,
    tick,
    shortcut,
    closeBox,
    event,
    turn,
    get third() {
      return third;
    },
    get footY() {
      return state.reset ? void 0 : state.y;
    },
    ...(DEV ? { state, hero, wear, feet, shade } : null)
  };
}
