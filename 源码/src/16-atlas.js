const w = 1200,
  h = 932;
const [charted, visit] = visits("whale-isles:visits:v1", (i) => Number.isInteger(i) && i >= 0 && i < 12);
var xx = (x) => ((x + 183) / 390) * w;
var zz = (z) => ((z + 151) / 303) * h;
function closestIsland(x, z) {
  let idx = 0,
    d = Infinity;
  for (let i = 0; i < mainCount; i++) {
    const a = isles.islands[i],
      r = hypot(a[0] - x, a[1] - z);
    if (r < d) {
      idx = i;
      d = r;
    }
  }
  return { idx, d };
}
function chartUI() {
  let a = isles.atlas2,
    el = $("#chart");
  el.appendChild(a);
  const loc = element("i"),
    x = xx(P.p.x),
    z = zz(P.p.z);
  if (x >= 0 && x <= w && z >= 0 && z <= h) el.append(loc);
  loc.style.left = clamp((x / w) * 100, 1, 99) + "%";
  loc.style.top = clamp((z / h) * 100, 1, 99) + "%";
  const islands = isles.islands.slice(0, mainCount);
  choices(
    $(".steps"),
    islands.map((is) => is[7]),
    go
  ).forEach((b, i) => {
    if (charted.has(i)) b.className = "visited";
  });
  a.onclick = (e) => {
    let q = a.getBoundingClientRect(),
      x2 = ((e.clientX - q.left) / q.width) * 390 - 183,
      z2 = ((e.clientY - q.top) / q.height) * 303 - 151;
    destinationIsland = closestIsland(x2, z2).idx;
    closePanel();
    msg("已标记「" + isles.islands[destinationIsland][7] + "」");
  };
}
var radar = $("#radar").getContext("2d");
function drawRadar(heading = P.yaw) {
  let a = isles.atlas2,
    c = radar,
    p = P.p;
  c.save();
  c.fillStyle = "#acd6d3";
  c.fillRect(0, 0, 218, 218);
  c.translate(109, 109);
  if (abs(p.x) < 149 && abs(p.z) < 133)
    c.drawImage(a, xx(p.x) - 173, zz(p.z) - 173, 346, 346, -109, -109, 218, 218);
  else {
    for (let [x, z, w2, h2, , , k] of isles.islands) {
      let u = (x - p.x) * 0.71,
        v = (z - p.z) * 0.71;
      if (abs(u) > 166 || abs(v) > 166) continue;
      assign(c, { fillStyle: colors3[k], strokeStyle: "#fae1a8", lineWidth: 3 });
      c.beginPath();
      c.ellipse(u, v, w2 * 0.71, h2 * 0.71, 0, 0, 2 * PI);
      c.fill();
      c.stroke();
    }
    let a3 = atan2(-p.z, -p.x);
    assign(c, {
      fillStyle: "#164c43",
      textAlign: "center",
      textBaseline: "middle",
      font: "bold 22px serif"
    });
    c.fillText("信", 82 * cos(a3), 82 * sin(a3));
  }
  assign(c, { fillStyle: "#ba4426", strokeStyle: "#fffbeb", lineWidth: 2.3 });
  c.rotate(-heading);
  c.beginPath();
  c.moveTo(0, -20);
  c.lineTo(12, 13);
  c.lineTo(0, 8);
  c.lineTo(-12, 13);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}
