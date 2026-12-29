const P = {
  p: V(0, 3.06, 7.3),
  v: V(),
  yaw: 0,
  pitch: -0.097,
  zoom: 1,
  roll: 0,
  room: null,
  ground: true,
  inside: true,
  home: true,
  fly: false,
  wet: false
};
const dom = renderer.domElement,
  keys = new Set(),
  touches = new Map(),
  stick = { x: 0, y: 0 };
let pinch = 0,
  held = null,
  intro = 1,
  swing = 0,
  bob = 0,
  fast = false,
  flight2 = null;
function gap() {
  const [a, b] = touches.values();
  return max(12, hypot(a.x - b.x, a.y - b.y));
}
function focus(ratio) {
  P.zoom = clamp(P.zoom * ratio, 0.264, 1.46);
}
function roofAt(x, z) {
  if (abs(x) > 5.944 || z < -2.16 || z > 10.57) return -100;
  if (abs(x - 3) < 0.64 && abs(z - 3) < 0.69) return 8.88;
  return 7.84 - 0.309 * abs(x);
}
function release() {
  held = null;
  touches.clear();
  pinch = 0;
  keys.clear();
  stick.x = stick.y = 0;
  P.v.set(0, 0, 0);
}
function setup() {
  // Keyboard and touch share the exact same commands.
  const controls = { Space: hop, KeyB: openDirectory };
  for (const [key, id, action] of [
    ["F", "fly", switchFly],
    ["M", "mapBtn", openMap],
    ["E", "hint", use],
    ["R", "home", () => go(0)],
    ["T", "upstairs", () => floorStep(1)],
    ["G", "downstairs", () => floorStep(-1)],
    ["C", "cabin", changeSeat],
    ["H", "restore", toggleHud]
  ]) {
    controls["Key" + key] = action;
    $("#" + id).onclick = action;
  }
  document.addEventListener("keydown", (e) => {
    const { code } = e;
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (modal.hidden && courier?.shortcut(code)) return;
    if (!modal.hidden) {
      if (["Escape", "KeyM", "KeyB"].includes(code)) closePanel();
      return;
    }
    if (code === "Escape") {
      if (mask) toggleHud();
      else if (riding) use();
      else times.hidden = true;
      return;
    }
    if (/^(Key[WASDIJKLQ]|(Shift|Control)(Left|Right)|Space|Arrow(Up|Down|Left|Right))$/.test(code))
      keys.add(code);
    if (code === "Space" || code === "KeyF" || code.startsWith("Arrow")) e.preventDefault();
    controls[code]?.();
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", release);
  dom.onpointerdown = ({ pointerId: id, pointerType, clientX: x, clientY: y }) => {
    if (!modal.hidden) return;
    dom.setPointerCapture(id);
    if (pointerType === "touch") touches.set(id, { x, y });
    held = touches.size > 1 ? null : { x, y, id, total: 0 };
    if (!held) pinch = gap();
  };
  dom.onpointermove = ({ pointerId: id, clientX: x, clientY: y }) => {
    if (touches.has(id)) {
      touches.set(id, { x, y });
      if (touches.size > 1 && modal.hidden) {
        const d = gap();
        if (pinch) focus(pinch / d);
        pinch = d;
        return;
      }
    }
    hover = [x, y];
    if (held?.id !== id || !modal.hidden) return;
    const dx = x - held.x,
      dy = y - held.y;
    held.x = x;
    held.y = y;
    held.total += hypot(dx, dy);
    if (held.total <= 3) return;
    flight2 = null;
    const sensitivity = clamp(2.9 / innerWidth, 0.002, 0.0064) * min(1, 0.155 + 0.845 * P.zoom);
    P.yaw -= dx * sensitivity;
    P.pitch = clamp(P.pitch - dy * sensitivity, -1.49, 1.44);
  };
  dom.onpointerup = dom.onpointercancel = ({ type, pointerId, clientX, clientY }) => {
    touches.delete(pointerId);
    if (touches.size < 2) pinch = 0;
    if (held?.id !== pointerId) return;
    if (type === "pointerup" && held.total < 6) pickObject(clientX, clientY);
    held = null;
  };
  dom.addEventListener(
    "wheel",
    (e) => {
      if (!modal.hidden) return;
      focus(exp(e.deltaY * (e.ctrlKey ? 0.008 : 0.00114)));
      e.preventDefault();
    },
    { passive: false }
  );
  dom.oncontextmenu = (e) => e.preventDefault();
}
function resetMotion() {
  flightInterval = flightLag = 0;
  passage = null;
  release();
  assign(P, { room: null, footRoom: null, roll: 0, dropping: false });
  flight2 = null;
}
function arrive(i, top = false) {
  resetMotion();
  const a = isles.islands[i],
    x = a[8],
    z = a[9];
  P.p.set(x, i === 0 ? 3.06 : surface(x, z) + 1.79, z);
  assign(P, {
    yaw: a.yaw,
    pitch: a.pitch,
    fly: false,
    wet: false,
    ground: true,
    home: !i,
    inside: !i,
    zoom: 1
  });
  courier?.homePose();
  fade.value = 0.86;
  if (top) {
    P.p.set(a[0], a[4] + 14, a[1] + 12);
    assign(P, { fly: true, pitch: -0.64 });
  }
}
function fly() {
  if (busy()) return;
  if (flight2) {
    flight2 = null;
    P.fly = true;
    return;
  }
  assign(P, { fly: !P.fly, home: false, ground: false, dropping: P.fly && courier?.third });
  P.v.y = 0;
  const r = bodyRoom(),
    footY = courier?.footY;
  if (P.fly) {
    if (P.inside) P.p.y = clamp(P.p.y, 2.5, 4.65);
    if (r && Number.isFinite(footY)) {
      const contact = r.contact(P.p.x, P.p.z, footY);
      P.p.y = min(P.p.y, contact.top + flightHeight(r));
    }
  } else if (courier?.third && Number.isFinite(footY)) {
    // Resume gravity at the visible soles, independent of walking eye height.
    P.footRoom = r;
    if (r) P.eye = P.p.y - footY;
    else P.p.y = footY + (P.inside ? 2.47 : P.room ? insideHeight(P.room) : 1.79);
  }
}
function hop() {
  if (busy() || P.helm || P.fly) return;
  if (courier?.atDesk()) return courier.mount();
  if (!P.wet) {
    trackHomes(P.p);
    if (cross(P, pickPort(P, true))) return;
  }
  if (P.ground || P.wet) {
    P.v.y = 6.85;
    P.ground = false;
  }
}
function depart() {
  resetMotion();
  assign(P, { fly: true, home: false, wet: false });
  flight2 = { age: 0, start: P.p.clone(), yaw: atan2(sin(P.yaw), cos(P.yaw)), pitch: P.pitch };
}
function inPost(x, z) {
  return x > -5.42 && x < 5.45 && z > -1.6 && z < 10.1;
}
function blockedAt(x, y, z, feet) {
  let h2 = P.fly ? 0.24 : feet;
  const r = bodyRoom();
  if (r && r.contact(x, z, soleHeight(r, y)).blocked) return true;
  if (houseBarrier(x, y, z, P.fly, feet)) return true;
  if (y > 5.48 && y < roofAt(x, z) + 0.12 && P.p.y < 5.63) return true;
  for (const b of isles.walls) {
    if (!withinWall(b, x, z, 0.208)) continue;
    if (isPost(r?.h)) {
      if (postProp(b)) continue;
      const foot = soleHeight(r, y);
      if (foot + r.headroom > b.min && foot < b.max - 0.004) return true;
    } else if (y + 0.16 > b.min && y - h2 < b.max) return true;
  }
  return false;
}
function warp(x, y, z, yaw, pitch, fly2 = true) {
  resetMotion();
  courier?.homePose();
  intro = bob = 0;
  assign(P, { fly: fly2, yaw, pitch, inside: inPost(x, z), home: false, ground: false });
  P.p.set(x, y, z);
  fade.value = 0.47;
}
var keyState = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
const strafe = () => keyState("KeyD", "ArrowRight") - keyState("KeyA", "ArrowLeft") + stick.x;
const forward = () => keyState("KeyW", "ArrowUp") - keyState("KeyS", "ArrowDown") - stick.y;
const boost = () => keyState("ShiftLeft", "ShiftRight", "Boost");
// Look ahead along the flight corridor, including bridge clearance. Keep walking support independent.
const scout = V(),
  flightPath = { target: -100, limit: Infinity };
function flightCourse(p, v, dt) {
  flightPath.target = -100;
  flightPath.limit = Infinity;
  const speed = hypot(v.x, v.z);
  if (speed < 1.15 || P.room || P.inside || p.y > 32) return;
  // Check thin walls before reacting to hills behind them.
  const look = speed * 0.74,
    brake = min(look, 6.2, (speed * speed) / 218 + 1);
  for (let d = 0.12; d <= look; d += d < brake ? 0.235 : 0.78) {
    const t = d / speed,
      x = p.x + t * v.x,
      z = p.z + t * v.z;
    const deck = bridgeAt(x, z);
    if (p.y < deck - 0.38) continue;
    let terrain = max(surface(x, z, deck), railAt(x, p.y, z));
    if (p.y > 5.56) terrain = max(terrain, roofAt(x, z));
    if (near.length) terrain = max(terrain, levelsUnder(scout.set(x, p.y, z), true).ground);
    if (d <= brake && blockedAt(x, max(p.y + v.y * t, min(terrain + 0.46, p.y + 26 * t)), z, 0)) {
      flightPath.limit = sqrt(12 + 218 * max(0, d - speed * dt * 0.54 - 0.1));
      break;
    }
    const desired = terrain + 0.46 - max(0, d - 1.15) * (0.284 + 0.23 * t);
    flightPath.target = max(flightPath.target, desired);
  }
}
function touchDown(velocity, wet = false) {
  if (!P.ground && velocity.y < -2.36) tread(clamp(-velocity.y * 0.203, 0.6, 1.63), wet);
  P.ground = true;
  velocity.y = 0;
}
function physics(dt) {
  let { p, v } = P;
  P.inside = inPost(p.x, p.z) && p.y < 5.9;
  const room3 = (P.room = inLevel(p));
  let f = forward(),
    r = strafe();
  let vert = keyState("Space", "Rise") - keyState("KeyQ", "Down", "ControlLeft", "ControlRight");
  let turn = keyState("KeyJ") - keyState("KeyL"),
    tilt = keyState("KeyI") - keyState("KeyK");
  P.yaw += dt * turn * 1.9;
  P.pitch = clamp(P.pitch + dt * tilt * 1.5, -1.49, 1.45);
  if (P.helm) {
    P.v.set(0, 0, 0);
    bob = 0;
    fast = false;
    return;
  }
  let moving2 = hypot(f, r);
  if (moving2 > 0.03 || vert) P.home = false;
  fast = boost();
  let speed;
  if (P.fly) speed = room3 ? (fast ? 6.6 : 3.416) : P.inside ? 5 : fast ? 36 : 13.2;
  else if (P.wet) speed = fast ? 7.5 : 4.1;
  else if (room3 && !P.inside) speed = (fast ? 4.741 : 2.471) * min(1, room3.h.scale);
  else speed = P.inside ? (fast ? 5.5 : 3.3) : fast ? 10.6 : 5.4;
  if (courier?.third && !P.fly && P.inside && P.support >= 1.3) speed = fast ? 3.14 : 1.427;
  let k = factor(dt, P.fly ? 7.7 : 14.2),
    s2 = speed / max(1, moving2),
    q = P.yaw;
  let dir2 = P.fly ? f * cos(P.pitch) : f;
  v.x = lerp(v.x, (r * cos(q) - dir2 * sin(q)) * s2, k);
  v.z = lerp(v.z, (-r * sin(q) - dir2 * cos(q)) * s2, k);
  let height = P.inside ? (P.home && !courier?.third ? 3.06 : 2.47) : room3 ? insideHeight(room3) : 1.79;
  if (P.fly) {
    v.y = lerp(v.y, (vert * 0.82 + f * sin(P.pitch)) * s2, k);
    const speed2 = hypot(v.x, v.z);
    if (speed2 > flightPath.limit) {
      const brake = flightPath.limit / speed2;
      v.x *= brake;
      v.z *= brake;
    }
  } else v.y -= dt * 17.8;
  courier?.leap(dt);
  const room = bodyRoom(),
    sole = room && soleHeight(room, p.y);
  const startX = p.x,
    startZ = p.z,
    support = P.support;
  let x = p.x + v.x * dt,
    z = p.z + v.z * dt;
  if (!blockedAt(x, p.y, p.z, height - 0.4)) p.x = x;
  else v.x = 0;
  if (!blockedAt(p.x, p.y, z, height - 0.4)) p.z = z;
  else v.z = 0;
  const deck = bridgeAt(p.x, p.z);
  const below = P.fly && p.y < deck - 0.38;
  let h2 = max(surface(p.x, p.z, below ? -99 : deck), railAt(p.x, p.y, p.z)),
    top = roofAt(p.x, p.z);
  if (p.y > 5.56 && top > 0) h2 = max(h2, top);
  if (!P.fly) {
    for (let b of isles.walls)
      if (
        (!room || !postProp(b)) &&
        (room ? sole + 0.051 : p.y + 0.02) > b.max &&
        withinWall(b, p.x, p.z, 0.13)
      )
        h2 = max(h2, b.max);
  }
  if (h2 > p.y + 0.6 && !P.fly && land(p.x, p.z) < p.y - 0.31 && top < 0) h2 = land(p.x, p.z);
  const level = levelsUnder(p, P.fly);
  if (level.door && !room3) height = lerp(height, level.door, 0.861);
  h2 = max(h2, level.ground);
  const contact = room && room.contact(p.x, p.z, sole);
  if (room) h2 = max(h2, contact.floor);
  P.footRoom = room;
  if (room) P.overhead = contact.top + room.headroom;
  P.support = h2;
  P.eye = height;
  let wet = h2 < sea - 1.14;
  let goal = P.fly ? max(sea + 0.42, h2 + 0.46) : max(h2 + height, sea + 0.65);
  goal = min(goal, level.top - 0.011);
  // Test water entry at the feet.
  P.wet = !P.fly && wet && p.y <= sea + height + 0.02;
  if (room && !P.fly) {
    // Retain the navigation eye for door and window interactions.
    const ceiling = min(contact.top, room.h.y + room.ceiling * room.h.scale - room.headroom);
    let y = sole + dt * v.y;
    if (y > ceiling) {
      y = ceiling;
      v.y = min(0, v.y);
    }
    if (y <= h2 + 1e-4 && v.y <= 0) {
      touchDown(v);
      y = h2;
    } else P.ground = false;
    p.y = min(y + height, level.top - 0.011, room.h.y + room.ceiling * room.h.scale - 0.14);
    P.eye = p.y - y;
  } else if (P.fly) {
    let ceiling = min(105, level.top);
    if (inPost(p.x, p.z)) {
      if (p.y < 5.56) ceiling = min(ceiling, 5.27);
      else goal = max(goal, top + 0.44);
    }
    if (room) ceiling = min(ceiling, contact.top + flightHeight(room));
    if (below) ceiling = min(ceiling, deck - 0.72);
    // Brake vertically at the flight limits.
    if (v.y) {
      const space = v.y > 0 ? ceiling - p.y : p.y - goal;
      const speed2 = max(0.03, sqrt(248 * max(0, space)));
      v.y = clamp(v.y, -speed2, speed2);
    }
    const ahead = flightPath.target;
    if (!room && !below && ahead > goal)
      goal = max(goal, min(ahead, p.y + dt * min(26, hypot(v.x, v.z) * 0.9, 1.45 + 13 * (ahead - p.y))));
    let ny = clamp(p.y + v.y * dt, goal, ceiling);
    // Hold the last safe footprint at a sudden cliff.
    const allowance = max(26, abs(v.y)) * dt;
    if (abs(ny - p.y) > allowance + 0.001) {
      p.x = startX;
      p.z = startZ;
      P.support = min(support ?? h2, p.y - 0.24);
      ny = p.y + Math.sign(ny - p.y) * allowance;
    }
    if (!blockedAt(p.x, ny, p.z, 0)) p.y = ny;
    else v.y = 0;
    P.ground = false;
  } else {
    if (top > 0 && p.y > 5.56) goal = max(top + height, goal);
    if (P.dropping && v.y < 0) {
      // Brake before landing.
      const distance = max(0, p.y - max(goal, wet ? sea + height : goal));
      v.y = max(v.y, -min(28, sqrt(12 + 80 * distance)));
    }
    let ny = p.y + v.y * dt;
    const ceiling = P.inside && p.y < 5.45 ? min(level.top, 5.11) : level.top;
    if (ny > ceiling) {
      ny = ceiling;
      v.y = 0;
    }
    if (ny <= goal && v.y <= 0) {
      touchDown(v, P.wet);
      p.y = scaleTo(p.y, goal, 30, dt);
    } else {
      p.y = ny;
      P.ground = false;
    }
  }
  if (P.ground || P.wet) P.dropping = false;
  const before = swing;
  swing += dt * hypot(v.x, v.z) * 2.23;
  if (P.ground && room3 && floor(swing / PI) !== floor(before / PI)) tread(0.476);
  bob = scaleTo(bob, P.ground && moving2 > 0.01 ? 1 : 0, 9, dt);
}
function walk(t, dt) {
  fade.value = max(0, fade.value - dt * 2.1);
  if (flight2) {
    let l = flight2;
    if (keys.size || abs(stick.x) + abs(stick.y) > 0.1) flight2 = null;
    else {
      l.age += dt;
      const { x, y, z } = P.p;
      let u = ease(l.age / 2.9),
        v = ease(l.age / 1.04);
      P.p.set(
        lerp(l.start.x, -0.57, v),
        lerp(l.start.y, 3.24, v) + 1.77 * ease((u - 0.59) * 2.5),
        lerp(l.start.z, -12, u)
      );
      P.yaw = lerp(l.yaw, 0, v);
      P.pitch = lerp(l.pitch, -0.18, v);
      P.inside = inPost(P.p.x, P.p.z);
      P.support = surface(P.p.x, P.p.z);
      // Keep the flight tangent during handoff.
      P.v.set(P.p.x - x, P.p.y - y, P.p.z - z).multiplyScalar(1 / dt);
      if (u >= 1) {
        flight2 = null;
        P.v.set(0, 0, 0);
      }
    }
  }
  trackHomes(P.p);
  movingSashes(P.p, dt, P.fly);
  if (!flight2) {
    if (advance(P, dt)) {
      P.footRoom = null;
      P.inside = inPost(P.p.x, P.p.z) && P.p.y < 5.9;
      bob = 0;
      fast = false;
    } else {
      P.roll = 0;
      if (P.fly) flightCourse(P.p, P.v, dt);
      for (let i = 0, n = max(1, ceil(dt / 0.012)); i < n; i++) physics(dt / n);
    }
  }
  P.room = inLevel(P.p);
  camera.position.copy(P.p);
  if (innerWidth < innerHeight) {
    camera.position.x -= 0.42 * intro;
    camera.position.z += 0.61 * intro;
  }
  camera.position.y += bob * 0.039 * sin(swing) + (P.wet ? 0.072 * sin(t * 2.45) : 0);
  camera.rotation.set(
    P.pitch - (innerWidth < innerHeight ? 0.084 * intro : 0) + sin(swing * 0.53) * 0.0018 * bob,
    P.yaw,
    P.roll + bob * cos(swing * 0.53) * 0.008 - P.v.x * 43e-5,
    "YXZ"
  );
  let aspect2 = innerWidth / innerHeight;
  intro = scaleTo(intro, P.home ? 1 : 0, 5.3, dt);
  const baseFov = P.home
    ? min(71, max(42, (2 * Math.atan(0.479 / aspect2) * 180) / PI))
    : P.fly
      ? 73
      : P.inside
        ? 60
        : P.room
          ? innerWidth < innerHeight
            ? 83
            : 74
          : 68;
  const targetView = clamp(baseFov * P.zoom + (fast && P.fly ? 7 : 0), 13, 99);
  if (t < 0.09) camera.fov = targetView;
  camera.fov = scaleTo(camera.fov, targetView, 3.8, dt);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
var resolution = hi ? 3328 : 1792,
  shadowReach = 187;
var shadowView = new T.OrthographicCamera(-shadowReach, shadowReach, shadowReach, -shadowReach, 1, 581);
var shadowCasters = new T.Scene(),
  comparison = new T.DepthTexture(resolution, resolution, T.UnsignedIntType);
comparison.minFilter = comparison.magFilter = T.LinearFilter;
comparison.compareFunction = T.LessEqualCompare;
var depthMap = new T.WebGLRenderTarget(resolution, resolution, {
  format: T.RedFormat,
  type: T.UnsignedByteType,
  depthTexture: comparison,
  stencilBuffer: false
});
var geo = new T.Matrix4();
var bias = new T.Matrix4().makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5);
var farParams = {
  hillDepth: uniform(comparison),
  hillProjection: uniform(geo),
  hillTexel: uniform(1 / resolution)
};
var declarations = `
uniform highp sampler2DShadow hillDepth;
uniform mat4 hillProjection;
uniform float hillTexel;
`;
// Keep the four offsets and accumulation order identical on all GPUs.
const hillTaps = [".62,.29", "-.29,.62", "-.62,-.29", ".29,-.62"]
  .map((offset) => `vis+=texture(hillDepth,vec3(q.xy+hillTexel*vec2(${offset}),q.z));`)
  .join("\n       ");
var apply = `
 #include <lights_fragment_end>
 #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
   vec3 localDepth=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
   vec2 edgeDistance=abs(localDepth.xy-.5);
   float coverage=smoothstep(.455,.501,max(max(edgeDistance.x,edgeDistance.y),abs(localDepth.z-.5)));
   if(coverage>.001){
     vec3 absolutePos=${worldPointGL};
     vec3 receiverNormal=${worldNormalGL};
     vec3 q=(hillProjection*vec4(absolutePos+receiverNormal*(hillTexel*389.),1.)).xyz;
     float fade=1.-smoothstep(.455,.499,max(abs(q.x-.5),abs(q.y-.5)));
     if(fade>0.){
       q.z-=.000119;
       float vis=0.;
       ${hillTaps}
       float shade=.89*coverage*fade*(1.-vis*.25);
       reflectedLight.directDiffuse*=1.-shade;
       reflectedLight.directSpecular*=1.-shade;
     }
   }
 #endif
`;
function receive(m) {
  m.defines.HILL_LIGHT = 1;
  extendMaterial(m, "-depth", (shader) => {
    assign(shader.uniforms, farParams);
    replaceChunk(shader, "lights_fragment_end", apply, declarations);
  });
}
// The main model lists fixed casters and their depth materials in draw order.
function bindHillShadow({ world, hillMaterials, sunCasters }) {
  world.updateWorldMatrix(true, true);
  hillMaterials.forEach(receive);
  for (const [object, material] of sunCasters) {
    const proxy = object.isInstancedMesh ? object.clone(false) : new T.Mesh(object.geometry, material);
    proxy.material = material;
    proxy.matrixAutoUpdate = false;
    proxy.matrix.copy(object.matrixWorld);
    shadowCasters.add(proxy);
  }
}
var dir = V(),
  oldSun = V(),
  last4 = -10;
function hillShadow() {
  dir.copy(sun.position).sub(sun.target.position).normalize();
  let delta = oldSun.distanceTo(dir);
  if (
    delta < 82e-5 ||
    (time.value >= last4 &&
      !fixedStep &&
      (time.value - last4 < 0.149 || (delta < 0.029 && time.value - last4 < 0.382)))
  )
    return;
  oldSun.copy(dir);
  last4 = time.value;
  shadowView.position.copy(dir).multiplyScalar(286);
  shadowView.lookAt(0, 0, 0);
  shadowView.updateMatrixWorld();
  geo.copy(bias).multiply(shadowView.projectionMatrix).multiply(shadowView.matrixWorldInverse);
  const rt = renderer.getRenderTarget(),
    auto = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  drawTo(depthMap, shadowCasters, shadowView);
  renderer.setRenderTarget(rt);
  renderer.shadowMap.autoUpdate = auto;
}
