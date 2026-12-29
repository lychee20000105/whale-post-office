const isPost = (h) => h?.style === "post";
const tiered = (h) => h.style === "pagoda" || h.style === "shrine";
function unmountHouse(h2) {
  if (!h2) return;
  if (h2.shell) {
    dispose(h2.shell);
    for (const r of h2.levels) {
      clearField(r);
      r.detail = null;
      r.paint.dispose();
    }
  }
  removeItem(isles.homes, h2);
  byName.delete(h2.id);
}
function houseLocal(h2, x, y, z, point = V()) {
  let dx = (x - h2.x) / h2.scale,
    dz = (z - h2.z) / h2.scale;
  return point.set(h2.cos * dx - h2.sin * dz, (y - h2.y) / h2.scale, h2.sin * dx + h2.cos * dz);
}
function underRoof(x, z, pad = 0.18) {
  for (const h2 of isles.homes) {
    if (abs(x - h2.x) > h2.bounds + pad || abs(z - h2.z) > h2.bounds + pad) continue;
    const r = h2.levels[0],
      dx = x - h2.x,
      dz = z - h2.z;
    if (
      r.radius
        ? dx * dx + dz * dz < (r.w * h2.scale * 0.5 + pad) ** 2
        : abs(h2.cos * dx - h2.sin * dz) < r.w * h2.scale * 0.5 + pad &&
          abs(h2.sin * dx + h2.cos * dz) < r.d * h2.scale * 0.5 + pad
    )
      return true;
  }
  return false;
}
function lookInside(r, p) {
  const h2 = r.h;
  if (isPost(h2)) return h2.here(-0.635, 2.184, -3.866);
  const target4 = h2.here(0, r.floor + r.eye * 0.775, 0),
    t = r.tasks[h2.style === "dome" ? 1 : 0]?.point;
  if (t && t.distanceTo(p) > 0.391) target4.lerp(t, 0.64);
  return target4;
}
var distance = (p, q) => hypot(q.x - p.x, q.z - p.z);
function wallDistance(r, x, y, z) {
  if (r.radius) return r.radius(y) - hypot(x, z);
  return min(r.w / 2 - abs(x), r.d / 2 - abs(z));
}
// Ground-aligned obstacles use world axes. Rotated furniture uses local axes.
function withinWall(b, x, z, pad) {
  return abs(x - b.x) < b.dx + pad && abs(z - b.z) < b.dz + pad;
}
function covers(b, x, z, pad) {
  const u = x - b.x,
    v = z - b.z;
  return abs(u * b.c - v * b.s) < b.u + pad && abs(v * b.c + u * b.s) < b.v + pad;
}
function hits(p, q, b, pad) {
  const x = p.x - b.x,
    z = p.z - b.z,
    dx = q.x - p.x,
    dz = q.z - p.z;
  let lo = 0,
    hi = 1;
  function clip(origin, delta, extent) {
    if (abs(delta) < 1e-5) return abs(origin) <= extent;
    const a = (-extent - origin) / delta,
      b2 = (extent - origin) / delta;
    lo = max(lo, min(a, b2));
    hi = min(hi, max(a, b2));
    return lo <= hi;
  }
  return (
    clip(x * b.c - z * b.s, dx * b.c - dz * b.s, b.u + pad) &&
    clip(x * b.s + z * b.c, dx * b.s + dz * b.c, b.v + pad)
  );
}
function detour(r, p, q, pad) {
  const { floor: floor2, eye } = r;
  const boxes = r.h.solids.filter(
    (b) =>
      b.min < floor2 + eye + 0.116 && b.max > floor2 + 0.357 && !hits(p, p, b, pad) && !hits(q, q, b, pad)
  );
  const clear = (x, y) => !boxes.some((b) => hits(x, y, b, pad));
  if (clear(p, q)) return [p, q];
  const points = [p, q];
  for (let b of boxes)
    for (let u of [-1, 1])
      for (let v of [-1, 1]) {
        let dx = u * (b.u + pad + 0.019),
          dz = v * (b.v + pad + 0.019);
        let x = b.x + b.c * dx + b.s * dz,
          z = b.z + b.c * dz - b.s * dx;
        if (wallDistance(r, x, floor2 + eye, z) < r.thick + pad) continue;
        const at4 = V(x, floor2 + eye, z);
        if (clear(at4, at4)) points.push(at4);
      }
  const cost = new Array(points.length).fill(Infinity),
    prev4 = [],
    seen = [];
  cost[0] = 0;
  for (;;) {
    let next = -1,
      best = Infinity;
    for (let i = 0; i < points.length; i++)
      if (!seen[i] && cost[i] < best) {
        next = i;
        best = cost[i];
      }
    if (next < 0) return null;
    if (next === 1) {
      const result = [];
      for (let j = 1; j != null; j = prev4[j]) result.unshift(points[j]);
      return result;
    }
    seen[next] = true;
    for (let i = 1; i < points.length; i++) {
      if (seen[i]) continue;
      const score = best + distance(points[next], points[i]);
      if (score >= cost[i] || !clear(points[next], points[i])) continue;
      prev4[i] = next;
      cost[i] = score;
    }
  }
}
function approach(r, start, end) {
  const h2 = r.h,
    a = houseLocal(h2, start.x, start.y, start.z),
    b = houseLocal(h2, end.x, end.y, end.z);
  const nodes = detour(r, a, b, 0.121 / h2.scale) || detour(r, a, b, 0.047 / h2.scale) || [a, b];
  const path = nodes.map((q) => h2.here(q.x, q.y, q.z));
  let length = 0;
  const arc = [0];
  for (let i = 1; i < path.length; i++) {
    length += path[i - 1].distanceTo(path[i]);
    arc.push(length);
  }
  return {
    length,
    at(p, u) {
      const d = length * u;
      let i = 1;
      while (i < path.length - 1 && arc[i] < d) i++;
      return p.lerpVectors(path[i - 1], path[i], (d - arc[i - 1]) / max(1e-5, arc[i] - arc[i - 1]));
    }
  };
}
