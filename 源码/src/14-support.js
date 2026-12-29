// Per-floor heights in thousandths. The post office uses world coordinates.
const paperScale = (0.167 * 1.31) / 0.774,
  roomSize = (scale) => (scale ? clamp(scale, 0.68, 1) * 0.319 : 0.366);

// Only retain the floor's lookup tables when the room model is released.
function contactSheet(
  r,
  { rate, left, front, width, depth, step, height, radius, limit, centre, offsets, bands, cells },
  solids
) {
  offsets = offsets.slice();
  bands = bands.slice();
  cells = cells.slice();
  const h = r.h,
    post = isPost(h),
    unit = h.scale,
    base = h.y + unit * r.floor;
  const result = { floor: 0, top: 0, blocked: false };
  function sample(x, z, foot) {
    const dx = post ? x : (x - h.x) / unit,
      dz = post ? z : (z - h.z) / unit;
    const cx = (post ? dx : h.cos * dx - h.sin * dz) * rate - left;
    const cz = (post ? dz : h.sin * dx + h.cos * dz) * rate - front;
    if (solids && !solids.some((b) => covers(b, (cx + left) / rate, (cz + front) / rate, 0.12 / unit))) {
      return assign(result, { floor: base, top: Infinity, blocked: false });
    }
    const y = (foot - base) / unit;
    let support = 0,
      top = Infinity,
      block = false;
    const x0 = max(0, ceil(cx - radius - 0.36)),
      x1 = min(width - 1, floor(cx + radius + 0.36));
    const z0 = max(0, ceil(cz - radius - 0.36)),
      z1 = min(depth - 1, floor(cz + radius + 0.36));
    for (let j = z0; j <= z1; j++)
      for (let i = x0; i <= x1; i++) {
        const d = (i - cx) ** 2 + (j - cz) ** 2;
        if (d > limit) continue;
        const cell = cells[j * width + i];
        for (let k = offsets[cell]; k < offsets[cell + 1]; k += 2) {
          const low = bands[k] * 0.001,
            high = bands[k + 1] * 0.001;
          if (high <= y + step) {
            // Only contact beneath a shoe supports it.
            if (d <= centre) support = max(support, high);
          } else if (low >= y + height - 0.003) top = min(top, low - height);
          else block = true;
        }
      }
    result.floor = base + unit * support;
    result.top = base + unit * top;
    result.blocked = block || support > top + 0.003;
    return result;
  }
  r.contact = sample;
  r.headroom = height * unit;
}
function bodyRoom() {
  const r = P.room;
  if (!courier?.third || !r?.contact || (isPost(r.h) && !P.inside)) return;
  return r;
}
function flightHeight(r) {
  return r.headroom * (0.92 / 1.88);
}
function soleHeight(r, y) {
  return y - (P.fly ? flightHeight(r) : P.footRoom === r ? P.eye : insideHeight(r));
}
function postProp(b) {
  return abs(b.x) + b.dx < 5.46 && b.z - b.dz > -1.43 && b.z + b.dz < 9.72;
}
