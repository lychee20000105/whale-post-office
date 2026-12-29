var probe = V(),
  near = [],
  scratch = V(),
  margin = 0.137,
  passage = null;
function trackHomes(p) {
  near.length = 0;
  for (let h2 of isles.homes) {
    const range = h2.bounds + (P.fly ? 6.4 : 3.76);
    if (abs(h2.x - p.x) < range && abs(h2.z - p.z) < range) near.push(h2);
  }
}
function inLevel(p, slack = 0.001) {
  for (let h2 of near) {
    houseLocal(h2, p.x, p.y, p.z, probe);
    const { x, y, z } = probe;
    if (y < h2.levels[0].floor - 0.275) continue;
    const l = levelAt(h2, y);
    if (y > l.ceiling + 0.092 || (h2.style === "dome" && y > roofLevel(h2, l, x, z) - 0.12)) continue;
    if (l.radius) {
      if (x * x + z * z < (l.radius(y) + slack) ** 2) return l;
    } else if (abs(x) < l.w / 2 + slack && abs(z) < l.d / 2 + slack) return l;
  }
  return null;
}
function levelAt(h2, y) {
  for (let j = h2.levels.length - 1; j > 0; j--) if (y >= h2.levels[j].floor - 0.035) return h2.levels[j];
  return h2.levels[0];
}
function insideHeight(l) {
  return l.eye * l.h.scale;
}
function busy() {
  return !!passage;
}
function climb() {
  if (passage) return [passage.first, passage.duration - passage.first - 0.351];
}
// Signed port coordinates shared by collisions, doors, camera clipping and interaction.
function portSpace(f, x, z) {
  const dx = x - f.world.x,
    dz = z - f.world.z;
  return { u: dx * f.cos - dz * f.sin, v: dx * f.sin + dz * f.cos };
}
function clearOpening(l, x, y, z, flying) {
  for (const p of l.ports) {
    const { u, v } = portSpace(p, x, z);
    if (abs(v) > 0.651 || abs(u) > p.width / 2 - 0.089) continue;
    if (p.kind === "door") {
      if ((p.type === "arch" || p.open > 0.663) && y < p.high + 0.067 && y >= p.low - 0.172) return true;
    } else if (p.open > 0.74 && flying && y > p.low + 0.08 && y < p.high - 0.08) return true;
  }
  return false;
}
function houseBarrier(x, y, z, flying, feet) {
  for (let h2 of near) {
    if (isPost(h2)) {
      if (abs(x - 5.525) < 0.252 && abs(z - 4.18) < 1.441 && y < 3.02 && h2.ports[2].open < 0.621)
        return true;
      if (
        abs(z - 10.217) < 0.263 &&
        abs(abs(x) - 3.421) < 1.028 &&
        y < 3.56 &&
        (!flying || h2.ports[x < 0 ? 3 : 4].open < 0.747)
      )
        return true;
      continue;
    }
    houseLocal(h2, x, y, z, probe);
    const r = levelAt(h2, probe.y),
      s2 = h2.scale;
    const dy = probe.y,
      dx = abs(probe.x),
      dz = abs(probe.z);
    let w2 = r.w * 0.5,
      d = r.d * 0.5;
    if (dx > w2 + 0.57 || dz > d + 0.57) continue;
    const delta = r.radius ? sqrt(dx * dx + dz * dz) - r.radius(min(dy, r.ceiling)) : max(dx - w2, dz - d);
    if (h2.style === "keeper" && dy < 1.372 && dy > 0.191) {
      if (probe.z > d && probe.z < d + 0.573 && abs(dx - 0.844) < 0.427) return true;
      if (dx > w2 && dx < w2 + 0.603 && dz < 0.492) return true;
    }
    if (delta > 0.337 / s2) continue;
    const hat = h2.roof,
      inWall = delta < margin / s2 + 0.035 && delta > -r.thick - margin / s2;
    if (dy > hat - 0.034) {
      const skin = roofLevel(h2, r, probe.x, probe.z);
      if (h2.style === "dome") {
        if ((delta < 0.103 && dy > skin - 0.144 && dy < skin + 0.097) || (dy < skin && inWall)) return true;
      } else if (delta < 0.095 && dy < skin - 0.058 && dy > hat + 0.091) return true;
      continue;
    }
    if (inWall && !clearOpening(r, x, y, z, flying)) return true;
    if (delta >= 0.04) continue;
    const n = bodyRoom() === r ? h2.permanent : h2.solids.length;
    for (let i = 0; i < n; i++) {
      const b = h2.solids[i];
      if (dy + 0.068 < b.min || dy - (flying ? 0.095 : max(0.19, feet / s2)) >= b.max - 0.017) continue;
      if (covers(b, probe.x, probe.z, 0.125 / s2)) return true;
    }
  }
  return false;
}
function roofLevel(h2, l, x, z) {
  const a = h2.roof,
    r = h2.ridge;
  if (h2.style === "dome") return a + sqrt(max(0.01, r * r - x * x - z * z));
  if (l.radius) return a + r * clamp(1 - hypot(x, z) / (l.w * 0.562)) + 0.083;
  if (tiered(h2)) return a + r * clamp(1 - max(abs(x), abs(z)) / (l.w * 0.5));
  return a + r * clamp(1 - abs(z) / (l.d * 0.5)) + 0.134;
}
var limits = { ground: -99, top: 999, door: 0 };
function levelsUnder(p, flying) {
  let floor2 = -99,
    top = 999,
    door = 0;
  for (let h2 of near) {
    if (isPost(h2)) continue;
    let { x, y, z } = houseLocal(h2, p.x, p.y, p.z, probe);
    const l = levelAt(h2, y),
      s2 = h2.scale;
    const dx = abs(x),
      dz = abs(z),
      r = hypot(x, z);
    if (dx > l.w / 2 + 2.2 || dz > l.d / 2 + 2.2) continue;
    const delta = -wallDistance(l, x, y, z);
    const dome = h2.style === "dome",
      domeTop = dome ? roofLevel(h2, l, x, z) : 0;
    if (h2.island === 2 && delta > 0.036 && delta < 0.308 && y > h2.roof - 0.298) {
      const edge = roofLevel(h2, l, x, z) - 0.134;
      if (y < edge) top = min(top, h2.y + s2 * (edge - 0.142));
      else floor2 = max(floor2, h2.y + s2 * (edge + 0.118));
      continue;
    }
    if (y >= h2.roof - 0.041 && (!dome || y >= domeTop - 0.109)) {
      let extra = l.radius ? 0.219 : 0.267;
      if ((l.radius ? r - l.w / 2 : delta) < extra)
        floor2 = max(floor2, h2.y + s2 * roofLevel(h2, l, x, z));
      continue;
    }
    if (delta < 0.045) {
      floor2 = max(floor2, h2.y + s2 * l.floor);
      top = min(top, h2.y + s2 * (dome ? min(l.ceiling, domeTop - 0.092) : l.ceiling) - 0.124);
      if (!flying && !(p === P.p && bodyRoom() === l))
        for (let b of h2.solids) {
          if (y < b.max + 0.152) continue;
          if (covers(b, x, z, 0.056)) floor2 = max(floor2, h2.y + b.max * s2);
        }
    }
    if (h2.style === "mill" && r < 2.481 && r > 1.771) {
      if (y > 3.68) floor2 = max(floor2, h2.y + 3.748 * s2);
      else top = min(top, h2.y + 3.402 * s2);
    }
    if (tiered(h2)) {
      const reach = max(dx, dz);
      for (const tier of h2.levels) {
        if (reach < tier.w * 0.49 || reach > tier.w * 0.872 + 0.074) continue;
        const base5 = tier.floor - 0.367,
          outer = tier.w * 0.821,
          angle2 = min(dx, dz) / reach;
        const u = clamp((1 - reach / outer) / 0.662, 0, 0.724);
        const roof = base5 + 2.461 + 1.351 * u ** 1.726 + 0.351 * angle2 ** 3.6 * (1 - u);
        if (y >= roof - 0.126 && tier.index < h2.levels.length - 1) floor2 = max(floor2, h2.y + roof * s2);
        else if (y > base5 - 0.181 && y < roof - 0.126)
          top = min(top, h2.y + (base5 + 1.869 + clamp((reach / tier.w - 0.53) * 3.18) * 0.149) * s2);
      }
    }
    if (h2.island === 2 || h2.style === "barn") {
      const front = h2.levels[0],
        depth = z - front.d * 0.5;
      if (dx < front.w * 0.5 - 0.034 && depth > 0.03 && depth < 1.273) {
        const u = clamp((depth - 0.118) / 1.071),
          cloth = 2.561 - 0.295 * u - 0.067 * sin(PI * u);
        if (y > cloth - 0.051) floor2 = max(floor2, h2.y + cloth * s2);
        else top = min(top, h2.y + (2.268 - 0.356 * u) * s2);
      }
    }
    for (let a of l.ports) {
      if (a.kind !== "door") continue;
      const { u, v: out } = portSpace(a, p.x, p.z);
      if (abs(u) > a.width * 0.5 + 0.139) continue;
      if (out < -0.203 || out > 0.694) continue;
      if (!flying && out < 0.47) floor2 = max(floor2, h2.y + l.floor * s2 - max(0, out) * 0.176);
      door = insideHeight(l);
      if (out < 0.319) top = min(top, a.high - 0.112);
    }
  }
  for (const a of isles.parasols) {
    const radius = distance(p, a);
    if (radius > 1.909) continue;
    const cloth = a.y + 3.295 - (0.613 * radius) / 1.89;
    if (p.y > cloth - 0.14) floor2 = max(floor2, cloth);
    else top = min(top, cloth - 0.316);
  }
  return assign(limits, { ground: floor2, top, door });
}
function movingSashes(position, dt, flying) {
  for (let h2 of near) for (const r of h2.levels) r.shutter?.(passage?.lid === r, dt);
  for (let h2 of near)
    for (let f of h2.ports) {
      if (f.type === "arch" || f.passage.fixed) {
        f.open = 1;
        continue;
      }
      const { u, v } = portSpace(f, position.x, position.z);
      const windowPane = f.kind === "window";
      const meets =
        position.y > f.low - 0.06 &&
        position.y < f.high + 0.22 &&
        abs(u) < f.width * 0.5 + (windowPane ? 0.112 : 0.167);
      f.hold = max(0, f.hold - dt);
      if (
        meets &&
        (windowPane
          ? (flying && abs(v) < 1.251) || (abs(v) < 0.226 && f.open > 0.62)
          : v > -0.795 && v < 1.44)
      )
        f.hold = 0.624;
      const aim = f.hold > 0 || f.latched || passage?.f === f;
      if (!windowPane && aim && f.open === 0)
        f.swing = v < 0 || f.level.radius || h2.style === "keeper" ? 1 : -1;
      const before = f.open;
      f.open = clamp(f.open + (aim ? dt * (windowPane ? 6.45 : 5.7) : -dt * 2.56));
      if ((!before && f.open > 0) || (before > 0 && !f.open))
        latch(windowPane, !!f.open, clamp(1.234 - 0.298 * position.distanceTo(f.world)));
    }
}
function offsetPort(f, inward, lateral = 0, alt = null) {
  const p = f.world;
  return V(p.x - f.sin * inward + f.cos * lateral, alt ?? p.y, p.z - f.cos * inward - f.sin * lateral);
}
function landing(r, gap = 0.638) {
  const [x, z, a] = r.lift;
  return r.h.here(x - sin(a) * gap, r.floor + r.eye, z - cos(a) * gap);
}
function beginPassage(player, route) {
  passage = { start: player.p.clone(), age: 0, yaw: player.yaw, pitch: player.pitch, ...route };
  player.fly = player.home = player.wet = player.ground = false;
  player.v.set(0, 0, 0);
  return true;
}
function startLadder(P2, r, step) {
  if (passage || !r?.lift || P2.helm) return false;
  const h2 = r.h,
    target = h2.levels[r.index + step];
  if (!target) return false;
  const track = landing(r, 0),
    towards = landing(target, 0),
    end = landing(target);
  const route = approach(r, P2.p, track);
  // Ladder and body face local +Z. The camera faces -Z.
  const first = max(0.45, route.length * 0.285);
  const rungs = ceil(abs(r.floor - target.floor) / 0.242);
  const bearing = h2.a + r.lift[2];
  const duration = first + 0.351 + 0.18 + 0.171 * rungs;
  return beginPassage(P2, {
    route,
    from: r,
    to: target,
    lid: step > 0 ? target : r,
    track,
    towards,
    end,
    first,
    duration,
    bearing,
    goalYaw: bearing + PI,
    step,
    rungs,
    height: step > 0 ? 0 : 1,
    grip: 0
  });
}
function nearestLadder(P2, l) {
  if (!l?.lift) return null;
  const h2 = l.h,
    delta = landing(l, 0).sub(P2.p);
  const dist = hypot(delta.x, delta.z);
  if (dist > 1.69 * h2.scale) return null;
  const facing = -delta.x * sin(P2.yaw) - delta.z * cos(P2.yaw);
  if (facing < 0.534 * dist && dist > 0.481) return null;
  const down = l.index > 0 && (!h2.levels[l.index + 1] || P2.pitch < -0.384);
  return { level: l, step: down ? -1 : 1, label: down ? "沿梯下楼" : "沿梯上楼" };
}
function pickPort(P2, onlyWindow = false, dx = -sin(P2.yaw), dz = -cos(P2.yaw)) {
  if (passage) return null;
  let best = null,
    score = Infinity;
  const p = P2.p,
    inside = inLevel(p, 0);
  for (let h2 of near)
    for (let f of h2.ports) {
      const isWindow = f.kind === "window";
      if (f.type === "arch" || (onlyWindow && !isWindow)) continue;
      if (inside && inside !== f.level) continue;
      const { u: across, v: out } = portSpace(f, p.x, p.z);
      const u = -across,
        v = -out,
        side = v >= 0 ? 1 : -1;
      if (!inside && v > 0.055) continue;
      const depth = abs(v),
        wide = f.width,
        back = f.type === "ocean";
      const acrossDesk = inside && back && depth > 3.822;
      const r = inside ? f.passage.reachIn : f.passage.reachOut;
      if (
        back &&
        inside &&
        courier?.third &&
        !P2.fly &&
        p.y < 3.56 &&
        p.z > 0.34 &&
        p.z < 3.635 &&
        p.x > -4.25 &&
        p.x < 2.89
      )
        continue;
      if (depth > r || abs(u) > wide * 0.5 + (onlyWindow ? 0.491 : 0.213) + depth * 0.271) continue;
      const facing = (dx * f.sin + dz * f.cos) * side;
      if (facing < (acrossDesk ? 0.914 : onlyWindow ? 0.54 : 0.66)) continue;
      const bias = abs(u + (v * (dz * f.sin - dx * f.cos)) / (facing * side));
      if (bias > wide * 0.5 + (onlyWindow ? 0.515 : 0.259)) continue;
      if (
        p.y < f.low - (back ? 1.631 : 1.028) ||
        p.y > f.high + (isWindow ? (inside ? 1.147 : 0.962) : 0.254)
      )
        continue;
      const height = f.world.y - p.y;
      const j = depth + abs(u) * 0.39 + (1 - facing) * 1.8 + abs(height) * 0.227 + bias * 0.72;
      if (j < score) {
        score = j;
        best = {
          port: f,
          side,
          offset: -u,
          label: isWindow ? (side > 0 ? "翻窗出去" : "翻窗进去") : side > 0 ? "走出房门" : "进入" + h2.title
        };
      }
    }
  return best;
}
function clearFloor(p, f, inside) {
  const h2 = f.house,
    l = f.level,
    s2 = h2.scale;
  const base5 = inside ? h2.y + l.floor * s2 : surface(p.x, p.z),
    eye = inside ? insideHeight(l) : 1.79;
  const y = inside ? base5 + eye : max(f.low + 0.071, base5 + eye);
  for (const b of isles.walls) {
    if (abs(p.x - b.x) > b.dx + 0.262 || abs(p.z - b.z) > b.dz + 0.262) continue;
    if (b.max > base5 + 0.27 && b.min < y + 0.149) return false;
  }
  if (inside) {
    const { x, z } = houseLocal(h2, p.x, base5 + eye, p.z, scratch);
    if (wallDistance(l, x, l.floor + l.eye, z) < l.thick + 0.174 / s2) return false;
    if (courier?.third && l.contact?.(p.x, p.z, base5).blocked) return false;
    for (const b of h2.solids) {
      if (b.max < l.floor + 0.111 || b.min > l.floor + l.eye + 0.063) continue;
      if (covers(b, x, z, 0.159 / s2)) return false;
    }
  }
  return true;
}
// Clearance intervals are measured at each window in its own lateral coordinates.
// Keep the original depth preference, skipping neighbouring houses outside the active area.
function blocksExit([house, lo, hi], offset) {
  return offset >= lo && offset <= hi && near.includes(house);
}
function beforeNextHouse(f, offset, depth) {
  for (const band of f.adjacent || []) {
    if (band[3] > depth + 0.036) break;
    if (blocksExit(band, offset)) return band[4];
  }
  return depth;
}
function footing(f, side, lateral, want) {
  const inside = side < 0;
  const limit = inside ? f.passage.depth : want + 0.584;
  let best,
    cost = Infinity;
  for (let slide of [0, 0.123, -0.123, 0.251, -0.251, 0.402, -0.402, 0.632, -0.632, 0.832, -0.832]) {
    if (abs(slide) > cost) break;
    const off = lateral + slide,
      edge = inside ? limit : beforeNextHouse(f, off, limit);
    const center = clamp(want, 0.239, edge);
    const shift = abs(center - want);
    for (let i = 0; i < 48; i++) {
      const delta = ceil(i / 2) * 0.086;
      if (delta + shift + abs(slide) > cost) break;
      const depth3 = center + (i % 2 ? 1 : -1) * delta;
      if (depth3 < 0.291 || depth3 > edge + 0.001 || abs(slide) > depth3 * 0.76) continue;
      const end = offsetPort(f, -side * depth3, off);
      if (!clearFloor(end, f, inside)) continue;
      best = { end, depth: depth3 };
      cost = delta + shift + abs(slide);
      break;
    }
    if (cost === 0) break;
  }
  if (best) return best;
  const depth = inside ? want : beforeNextHouse(f, lateral, want);
  return { end: offsetPort(f, -side * depth, lateral), depth };
}
function runUp(P2, f, side, lateral) {
  if (side > 0 || f.kind !== "window") return null;
  const h2 = f.house,
    p = P2.p,
    { v: depth } = portSpace(f, p.x, p.z);
  if (f.passage.lip && p.y < f.low - 0.088 && depth < 0.93 * h2.scale)
    return offsetPort(f, -0.97 * h2.scale, lateral, p.y);
  if (depth > 0.326 && f.awnings?.some((roof) => blocksExit(roof, lateral)))
    return offsetPort(f, -0.305, lateral, p.y);
  return null;
}
function cross(P2, pick) {
  if (!pick?.port || passage) return false;
  const { port: f, side } = pick,
    h2 = f.house,
    jump = f.kind === "window";
  const profile = f.passage;
  const offset = f.width > 1.241 ? pick.offset : 0.54 * pick.offset;
  const lateral = jump ? clamp(offset, -f.width * 0.229, f.width * 0.229) : 0;
  // Landing clearances are measured per opening. Nearby obstacles and the
  // player's approach angle still determine the final landing spot.
  const deskRun = courier?.third && f.type === "ocean" && side > 0 && P2.p.z > 1.8;
  const stride = side < 0 ? profile.stepIn : deskRun ? 3.574 : profile.stepOut;
  const { end, depth } = footing(f, side, lateral, stride);
  const eyeY = h2.y + (f.level.floor + f.level.eye) * h2.scale;
  const dy = jump ? (profile.height ?? lerp(f.low, f.high, profile.clearance)) : min(f.high - 0.182, eyeY);
  const near2 = offsetPort(f, side * 0.174, lateral, dy - 0.021);
  const far = offsetPort(f, -side * 0.187, lateral, dy);
  const landingY = side < 0 ? eyeY : max(surface(end.x, end.z), levelsUnder(end, false).ground) + 1.79;
  end.y = jump ? max(dy - 0.231, min(landingY + 0.043, dy + 0.291)) : min(dy + 0.25, landingY);
  const takeoff = runUp(P2, f, side, lateral);
  const run = takeoff ? clamp(takeoff.distanceTo(P2.p) * 0.198 + 0.058, 0.116, 0.438) : 0;
  const origin = takeoff || P2.p;
  const len = distance(near2, origin);
  const desk = f.type === "ocean" && len > 3.26 && side > 0;
  const a = run + clamp(len * 0.191 + 0.078, jump ? 0.211 : 0.175, desk ? 1.084 : 0.674),
    b = jump ? 0.142 : 0.113,
    c = clamp((depth - 0.151) * (jump ? 0.172 : 0.274), 0.09, 0.441);
  P2.footRoom = null;
  if (jump) rush(a);
  f.hold = a + b + c + 0.491;
  return beginPassage(P2, {
    duration: a + b + c,
    first: a,
    second: b,
    near: near2,
    far,
    end,
    side,
    jump,
    f,
    depth,
    desk,
    takeoff,
    run,
    goalYaw: atan2(-side * f.sin, -side * f.cos)
  });
}
function advance(P2, dt) {
  const q = passage;
  if (!q) return false;
  q.age = min(q.duration, q.age + dt);
  const { age: t, first: a, duration: d } = q;
  const slide = (start, end, u3) => P2.p.lerpVectors(start, end, clamp(u3));
  const u = clamp(t / d);
  let roll = 0;
  if (q.f) {
    const b = q.second,
      f = q.f;
    if (t < q.run) slide(q.start, q.takeoff, ease(t / q.run));
    else if (t < a) {
      const s2 = (t - q.run) / (a - q.run),
        from = q.takeoff || q.start;
      slide(from, q.near, s2 * s2 * (1.45 - 0.45 * s2));
      if (q.jump) {
        const profile = f.passage,
          entering = q.side < 0;
        const lift = ease(profile.steep && entering ? s2 * 1.89 : s2);
        const roses = profile.roses && entering;
        const rise = q.desk ? 1.347 : entering || profile.lip ? profile.rise : 0.148;
        P2.p.y = lerp(from.y, q.near.y, lift) + rise * sin(PI * (roses ? s2 * s2 : s2));
      }
    } else if (t < a + b) slide(q.near, q.far, (t - a) / b);
    else {
      const s2 = (t - a - b) / (d - a - b);
      slide(q.far, q.end, s2 * (1.36 - 0.36 * s2));
      if (q.jump) P2.p.y += (f.passage.lip ? 0.037 : 0.081) * sin(PI * s2);
    }
    const rot = ease(u * 1.78);
    if (!courier?.third) {
      P2.yaw = angle(q.yaw, q.goalYaw, rot * 0.763);
      P2.pitch = lerp(q.pitch, q.jump ? -0.214 : -0.066, rot * 0.873);
    }
    if (q.jump) roll = 0.034 * sin(u * PI * 2);
    if (t >= d) {
      P2.v.y = q.jump ? -1.446 : 0;
      if (q.jump && q.side > 0 && q.depth > 1.32) P2.v.set(0.641 * f.sin, -1.419, 0.641 * f.cos);
    }
  } else {
    const b = d - a - 0.351,
      f = clamp((t - a) / b);
    const travel = f - (sin(TAU * f) * 0.275) / TAU;
    const u2 = q.step > 0 ? travel : 1 - travel;
    // Transfer weight onto the sill.
    const phase = u2 * q.rungs - 0.759;
    q.height = u2 - (0.22 * sin(TAU * phase) * ease(min(u2, 1 - u2) * q.rungs)) / (TAU * q.rungs);
    const progress = q.step > 0 ? q.height : 1 - q.height;
    q.grip = ease((t - a + 0.23) / 0.23) * ease((d - t - 0.065) / 0.27);
    if (t < a) q.route.at(P2.p, ease(t / a));
    else if (t < a + b) {
      slide(q.track, q.towards, progress);
      const rung = q.step > 0 ? floor(phase) + 1 : q.rungs - ceil(phase);
      if (rung !== q.rung) {
        if (rung > 0) tread(rung === q.rungs ? 0.71 : 0.46);
        q.rung = rung;
      }
    } else slide(q.towards, q.end, ease((t - a - b) / 0.351));
    const sway = 0.014 * sin(PI * q.height * q.rungs) * q.grip * q.from.h.scale;
    const lean = (0.039 + 0.052 * q.height) * q.grip * q.from.h.scale;
    P2.p.x += cos(q.bearing) * sway + sin(q.bearing) * lean;
    P2.p.z += cos(q.bearing) * lean - sin(q.bearing) * sway;
    const look = ease((t - 0.32 * a) / (0.68 * a + b * 0.182));
    const finish = ease((t - a - b * 0.293) / (b * 0.61 + 0.164));
    const turn = ease((t - a - b * 0.89) / (0.11 * b + 0.351));
    if (turn > 0 && q.restYaw === void 0) {
      const goal = lookInside(q.to, q.end),
        dx = q.end.x - goal.x,
        dz = q.end.z - goal.z;
      q.restYaw = atan2(dx, dz);
      q.restPitch = clamp(atan2(goal.y - q.end.y, hypot(dx, dz)), -0.365, 0.15);
    }
    if (!courier?.third) {
      P2.yaw = angle(angle(q.yaw, q.goalYaw, look), q.restYaw ?? q.goalYaw, turn);
      P2.pitch = lerp(lerp(q.pitch, q.step > 0 ? 1.198 : -1.287, look), q.restPitch ?? -0.168, finish);
    }
    if (t >= d) P2.ground = true;
  }
  if (t >= d) passage = null;
  P2.roll = roll;
  return true;
}
function clickedPort(P2, { origin, direction: dir2 }) {
  let best = null,
    nearest = 3.214,
    room3 = P2.room;
  for (const h2 of near)
    for (const f of h2.ports) {
      if ((room3 && room3 !== f.level) || f.type === "arch") continue;
      const cosine = dir2.x * f.sin + dir2.z * f.cos;
      if (abs(cosine) < 0.093 || (room3 ? cosine < 0 : cosine > 0)) continue;
      const x = f.world.x - origin.x,
        z = f.world.z - origin.z,
        distance2 = (x * f.sin + z * f.cos) / cosine;
      if (distance2 < 0.018 || distance2 > nearest) continue;
      const y = origin.y + dir2.y * distance2;
      if (y < f.low - 0.031 || y > f.high + 0.057) continue;
      const u = (x - dir2.x * distance2) * f.cos - (z - dir2.z * distance2) * f.sin;
      if (abs(u) > f.width * 0.5 + 0.052) continue;
      if (f.kind === "door" || f.passage.fixed) {
        const length = hypot(dir2.x, dir2.z);
        const hit = pickPort(P2, f.kind === "window", dir2.x / length, dir2.z / length);
        if (hit?.port !== f) continue;
        best = hit;
      } else best = { port: f, side: cosine < 0 ? -1 : 1, offset: -u };
      nearest = distance2;
    }
  return best;
}
