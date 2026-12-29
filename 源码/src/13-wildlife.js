var deskY = 1.31;
function roomMotion(t, hour2) {
  for (let [g, p, s2] of isles.curtains2) {
    let a = g.attributes.position;
    for (let j = 0; j < a.count; j++) {
      let v = 1 - g.attributes.uv.getY(j),
        i = j * 3,
        f = 1 - v;
      a.array[i] = p[i] + s2 * f * 0.119 * sin(t * 0.98 + v * 3);
      a.array[i + 2] = p[i + 2] + f * (0.072 * sin(1.4 * t + v * 6) + 0.038 * sin(p[i] * 3 + t * 2));
    }
    a.needsUpdate = true;
    g.computeVertexNormals();
  }
  isles.cards.forEach((o, i) => {
    o.rotation.z = [-0.128, 0.136, -0.086][i] + 0.021 * sin(t * 1.37 + i);
    o.rotation.x = -0.045 + 0.039 * sin(t * 1.7 + i);
  });
  isles.hands.forEach((hand, i) => clockHand(hand, i, t, hour2));
}
var lastPat = -111,
  sendTime = -40;
function friends(t) {
  const fur = camera.position.distanceToSquared(V(-0.43, 1.82, 1.13)) < 165;
  for (const hair of isles.coats) hair.visible = fur;
  let a = clamp((t - lastPat) / 3.07),
    f = sin(PI * a);
  isles.head4.position.y = 0.535 + 0.009 * sin(t * 2.87) + f * 0.076;
  isles.head4.rotation.z = -0.09 + 0.26 * f + 0.024 * sin(t * 0.8);
  isles.head4.rotation.y = 0.15 * sin(0.63 * t) + f * 0.43 * sin(t * 4.32);
  isles.body.scale.y = 1 + 0.024 * sin(t * 2.87);
  isles.tail2.rotation.y = sin(1.77 * t) * 0.113 + 0.4 * f;
  isles.tail2.rotation.z = 0.13 * cos(t * 0.963) + f * 0.28;
  isles.eyes2.forEach(
    (o) => (o.scale.y = max(0.088, 1 - (1 - Math.pow(abs(sin(t * 0.92)), 110) < 0.51 ? 0.96 : 0) - f * 1.4))
  );
  isles.dust.rotation.y = t * 0.019;
  isles.dust.position.y = 0.19 * sin(t * 0.49);
  let u = t - sendTime;
  isles.envelope2.visible = u >= 0 && u < 10;
  if (isles.envelope2.visible) {
    let v = clamp(u / 2.8),
      c = ease(v);
    isles.envelope2.position.set(
      -0.52 + sin(u * 2.59) * 0.381 + sin(u * 0.94) * max(0, u - 2),
      1.5 + 1.32 * ease(v * 4) + 0.5 * sin(v * PI) + max(0, u - 2.5) * 0.42,
      2.627 - 17 * c - max(0, u - 2.3) * 8.1
    );
    isles.envelope2.rotation.set(0.24 * cos(u * 2.1), sin(u * 1.27) * 0.34, sin(u * 2.31) * 0.423);
    isles.envelope2.scale.setScalar(0.55 + v * 0.62);
  }
}
var whaleStart = -1;
function callWhale(t) {
  whaleStart = t + 1.1;
}
function swim(t) {
  const phase4 = (t - whaleStart) / 15.7;
  const { a, k, c, x, y, z, pitch } = whalePose(phase4, sea);
  isles.whale.position.set(x, y, z);
  isles.whale.rotation.set(0.06 * sin(a * 3), -atan2(0.46 * c, k), pitch, "YXZ");
  isles.whale.visible = isles.whale.position.distanceTo(camera.position) < 125;
  if (isles.whale.visible) {
    for (let [p, b, g] of isles.parts) {
      for (let j = 0; j < p.count; j++) {
        let n = j * 3,
          q = b[n],
          f = clamp((q + 0.76) / 6.1),
          y = b[n + 1];
        p.array[n + 1] = y + 1.12 * f * f * sin(t * 3.34 - f * 4.8);
        p.array[n + 2] = b[n + 2] + f * 0.27 * cos(t * 2.6 - f * 2);
      }
      p.needsUpdate = true;
      if (g === isles.bodyG || p.count > 900) g.computeVertexNormals();
    }
  }
  displace(phase4, isles.whale, sea);
}
function starPose(t) {
  let a = t * 0.102;
  return V(-52 * sin(a), 34 + sin(2 * a) * 6, -52 * cos(a));
}
function starMotion(t) {
  isles.aster.position.copy(starPose(t));
  isles.aster.rotation.set(-0.07, t * 0.102, -0.185 * cos(t * 0.204), "YXZ");
  isles.aster.visible = night.value > 0.025 && isles.aster.position.distanceTo(camera.position) < 173;
}
var N = 1024,
  extent = 384,
  sampleWidth = extent / N,
  surface2 = new Uint8Array(N * N);
var bed = new T.DataTexture(surface2, N, N, T.RedFormat);
bed.minFilter = bed.magFilter = T.LinearFilter;
var origin2 = new T.Vector3(0, 0, 1 / extent),
  valid = false;
function coastChart(is) {
  const w2 = ceil((is[2] * 2.66) / sampleWidth),
    h2 = ceil((is[3] * 2.66) / sampleWidth);
  const x = floor(is[0] / sampleWidth - w2 * 0.5),
    z = floor(is[1] / sampleWidth - h2 * 0.5);
  const a = new Uint8Array(w2 * h2);
  for (let j = 0, k = 0; j < h2; j++)
    for (let i = 0; i < w2; i++, k++) {
      let y = triangle(is, (x + i + 0.5) * sampleWidth, (z + j + 0.5) * sampleWidth);
      a[k] = round(255 * clamp((y - sea + 1.8) / 3.6));
    }
  return { w: w2, h: h2, x, z, a };
}
function updateChart(p) {
  if (valid && max(abs(p.x - origin2.x), abs(p.z - origin2.y)) < 65) return;
  origin2.set(48 * round(p.x / 48), 48 * round(p.z / 48), 1 / extent);
  const dx = N / 2 - origin2.x / sampleWidth,
    dz = N / 2 - origin2.y / sampleWidth;
  surface2.fill(0);
  for (let is of isles.islands) {
    if (
      !is.soil ||
      abs(origin2.x - is[0]) > extent * 0.5 + 1.34 * is[2] ||
      abs(origin2.y - is[1]) > extent * 0.5 + is[3] * 1.34
    )
      continue;
    const { w: w2, h: h2, x, z, a } = (is.coast ??= coastChart(is)),
      left = dx + x,
      top = dz + z;
    const x0 = max(0, -left),
      x1 = min(w2, N - left);
    for (let j = max(0, -top), end = min(h2, N - top); j < end; j++) {
      const row = (top + j) * N + left,
        r = j * w2;
      for (let i = x0; i < x1; i++) surface2[row + i] = max(surface2[row + i], a[r + i]);
    }
  }
  bed.needsUpdate = true;
  valid = true;
}
