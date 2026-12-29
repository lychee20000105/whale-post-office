const activity = [
  "",
  "登上灯塔",
  "向喷泉许愿",
  "乘风升空",
  "敲响晚钟",
  "跟随星鲸",
  "搭乘环岛列车",
  "俯瞰雪山",
  "唤醒星夜",
  "乘坐热气球",
  "听清晨鸟鸣",
  "敲响晚钟"
];
function buttonText(id, text, first = false) {
  const target = first ? $(id).firstChild : $(id);
  if (target.textContent !== text) target.textContent = text;
}
const hotkey = (key) => (touchScreen.matches ? "" : "　" + key);
function promptText() {
  if (riding === "launch") return byQuay() ? "回到渡口" : "离开邮船";
  if (returnPose) return "回到原地";
  if (riding) return "结束跟随";
  if (!closest) return "";
  if (closest.label) return closest.label;
  if (closest.i === 12) return "看明信片 · " + (closest.box?.[3] || "");
  if (closest.i === 13) return "望向远岛";
  if (closest.i === 14) return "呼唤座头鲸";
  if (closest.i === 15) return nearLaunch(P.p) ? "驾驶听鲸号" : "召船出海";
  return activity[closest.i];
}
function ui() {
  const { x, z } = P.p,
    { idx, d } = closestIsland(x, z);
  let is = isles.islands[idx],
    here = d < max(is[2], is[3]) * 1.12 ? idx : -1;
  if (current !== here && here > 0) announcePlace(is[7], 1.97);
  const place = here === 0 ? "风屿群岛" : here >= 0 ? is[7] : where(x, z) || "远海";
  current = here;
  if (d < max(13.55, is[2] * 0.47) && P.p.y - is[4] < 14 && !riding) {
    if (visit(idx) && idx) {
      chime([74, 78, 81]);
      announcePlace(is[7] + "　" + charted.size + " / 12", 1.85);
    }
    if (idx === destinationIsland) destinationIsland = -1;
  }
  closest = idx && d < max(13.5, is[2] * 0.41) && P.p.y < is[4] + 7 ? { i: idx } : null;
  if (idx === 0 && !P.inside && P.p.y < 3.953) {
    if (x > 5.736 && hypot(x - 6.24, z - 7.285) < 2.741) {
      ray.setFromCamera({ x: 0, y: 0 }, camera);
      closest = { i: 12, ...letterbox(ray.ray) };
    } else if (hypot(x + 0.959, z - 21.351) < 2.345) closest = { i: 13 };
    else if (hypot(x + 9.84, z + 11.14) < 3.514) closest = { i: 14 };
  }
  if (!riding && (nearLaunch(P.p) || landingStage(P.p))) closest = { i: 15 };
  const level = !riding && P.room,
    house = level?.h;
  if (level && !P.fly && P.ground && !busy()) noteVisit(level);
  const visiting = house && house.style !== "post";
  if (visiting || busy()) closest = null;
  closest = entryHint() || closest;
  const title = visiting ? (level.index ? level.name : house.title) : place;
  buttonText("#place", title);
  const stair = !!level?.lift && !busy() && !P.fly;
  $("#upstairs").hidden = !stair || level.index + 1 === house.levels.length;
  $("#downstairs").hidden = !stair || !level.index;
  $("#stepsFloor").hidden = !stair;
  $("#levelName").textContent = stair ? level.index + 1 + " 层 · " + (level.name || house.title) : "";
  if (riding) $("#visit").hidden = true;
  const seat = currentSeat();
  $("#cabin").hidden = !seat;
  if (seat) buttonText("#cabin", seat.label + hotkey("C"));
  $("#hint").hidden = (!closest && !riding) || elapsed < noticeUntil || mask;
  buttonText("#hint", promptText() + hotkey("E"));
  $("#home").hidden =
    P.home && abs(P.zoom - 1) < 0.006 && abs(P.yaw) < 0.014 && abs(P.pitch + 0.097) < 0.014;
  $("#takeoff").hidden = !P.inside || P.fly;
  $("#mini").hidden = P.inside || !!visiting;
  $("#move").hidden = $("#moveText").hidden = !!riding && !P.helm;
  const tabletop = courier?.atDesk();
  const vault = tabletop ? { label: "跳上邮桌" } : !P.fly && !P.wet && !riding && pickPort(P, true);
  const liftText = P.helm ? "停" : P.fly ? "↑" : tabletop ? "上桌" : vault ? "翻窗" : "跳";
  buttonText("#plus", liftText);
  $("#plus").classList.toggle("through", !!vault);
  $("#minus").hidden = !P.fly || P.helm;
  $("#fly").hidden = !!returnPose;
  buttonText("#fly", P.helm ? "离船起飞 " : !riding && P.fly ? "降落 " : "自由飞行 ", true);
  const mt = $("#moveText");
  const mode = P.helm ? "pilot" : vault ? vault.label : String(P.fly);
  if (mt.dataset.mode !== mode) {
    mt.dataset.mode = mode;
    const key = P.helm ? "停船" : P.fly ? "↑　<kbd>Q</kbd> ↓" : vault?.label || "跳跃";
    mt.innerHTML = "<kbd>空格</kbd> " + key;
  }
  const heading = riding ? viewAngles().y : P.yaw;
  if (!P.inside && !visiting) drawRadar(heading);
  $("#pin").hidden = destinationIsland < 0;
  if (destinationIsland >= 0) {
    let a = isles.islands[destinationIsland],
      u = a[0] - x,
      v = a[1] - z,
      dir2 = -atan2(u, -v) - heading;
    $("#pin").innerHTML =
      `<span style="display:inline-block;transform:rotate(${-dir2}rad)">↑</span>　${a[7]}　${round(hypot(u, v))} m`;
  }
  if (elapsed > noticeUntil) $("#toast").hidden = true;
  if (elapsed > visitUntil) $("#visit").hidden = true;
}
var joy = $("#joy");
joy.onpointerdown = (e) => {
  joy.setPointerCapture(e.pointerId);
  move(e);
};
joy.onpointermove = (e) => {
  if (joy.hasPointerCapture(e.pointerId)) move(e);
};
function move(e) {
  let r = joy.getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2,
    d = max(37, hypot(x, y));
  stick.x = x / d;
  stick.y = y / d;
  $("#joy b").style.transform = "translate(" + stick.x * 33 + "px," + stick.y * 33 + "px)";
}
joy.onlostpointercapture = () => {
  stick.x = stick.y = 0;
  $("#joy b").style.transform = "";
};
for (let [id, key] of [
  ["#plus", "Rise"],
  ["#minus", "Down"],
  ["#boost", "Boost"]
]) {
  let b = $(id);
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys.add(key);
    if (key === "Rise") hop();
  };
  b.onlostpointercapture = () => keys.delete(key);
}
var aspect = 0,
  sideAxis = V(),
  upAxis = V(),
  axisY = V(0, 1, 0),
  azimuth = V();
function steadyProjection(width) {
  azimuth.copy(sun.position).sub(sun.target.position);
  sideAxis.crossVectors(axisY, azimuth).normalize();
  upAxis.crossVectors(azimuth, sideAxis).normalize();
  const texel = width / sun.shadow.mapSize.x;
  for (let axis of [sideAxis, upAxis]) {
    let value = sun.target.position.dot(axis);
    sun.target.position.addScaledVector(axis, round(value / texel) * texel - value);
  }
  sun.position.copy(sun.target.position).add(azimuth);
}
