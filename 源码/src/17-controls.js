var modal = $("#modal"),
  content = $("#content"),
  panel = $(".sheet"),
  times = $("#times"),
  cabin = 0;
var returnPose = null;
function letterbox(ray2) {
  let best = Infinity,
    key = cards2[0];
  for (const card of cards2) {
    const [z, y] = card,
      p = V(6.062, y, z);
    const offset = ray2.distanceSqToPoint(p);
    if (offset < best) {
      best = offset;
      key = card;
    }
  }
  return { box: key, distance: sqrt(best) };
}
var riding = "",
  rideStart = 0,
  elapsed = 0;
var lastFrame = performance.now(),
  noticeUntil = 0,
  visitUntil = 0,
  destinationIsland = -1,
  periodIndex = 1,
  hour = 14.15,
  current = -1,
  mask = false,
  closest = null;
var hover = [-999, -999],
  flightAt = -1;
function msg(s2, d = 2.8) {
  assign($("#toast"), { hidden: false, textContent: s2 });
  noticeUntil = elapsed + d;
}
function open(html, k = "") {
  pendingVisit = null;
  if (html) courier?.closeBox();
  release();
  times.hidden = true;
  modal.hidden = !html;
  content.innerHTML = html;
  if (html) {
    panel.className = "sheet " + k;
    panel.scrollTop = 0;
  }
}
const closePanel = () => open("");
function setLight(i) {
  periodIndex = i;
  if (i !== 3 && riding === "stars") stopRide();
  $("#timeBtn span").textContent = names4[i];
  $("#timeBtn i").style.background = dots[i];
  Array.from(times.children).forEach((b, j) => b.classList.toggle("active", j === i));
  times.hidden = true;
  chime([67 + i * 2, 74 + i * 2]);
}
choices(times, names4, setLight).forEach((b, i) => {
  const mark = element("i");
  mark.className = "dot";
  mark.style.background = dots[i];
  b.prepend(mark);
});
setLight(1);
$("#timeBtn").onclick = () => (times.hidden = !times.hidden);
document.addEventListener("pointerdown", (e) => {
  if (!times.contains(e.target) && !$("#timeBtn").contains(e.target)) times.hidden = true;
});
$("#music").onclick = () => {
  audio(!enabled);
  if (enabled) chime();
  msg(enabled ? "海风和潮声已开启" : "声音已关闭");
};
function guide() {
  open(
    '<small>听鲸邮局　/　漫游指南</small><h2>沿着海风，随处走走</h2><p><b>纸人旅行</b>　默认第三人称。在邮局正对桌沿按空格，或点「上桌」，就能跳到邮桌上散步。拖动画面转动视角，滚轮或双指调整跟随距离，V 切换人称。按 X 或点「行囊」换装和做动作。数字 1 到 8 可以直接挥手、行礼、转圈、读信、放纸飞机、坐下、伸懒腰和折成信。</p><p>点白色圆点与物件互动。转身点墙上的航图和画片，或从大门出发。点「飞出窗外」可以直接出海。</p><p><b>登门拜访</b>　按 B 或点海图里的「登门拜访」可直达各层。走近房门会自动推开。面向窗口按空格，或点「翻窗」。从窗外也能翻回屋内，飞行时靠近高窗按 E。点窗扇可以开关窗。靠近梯子按 E 爬楼，也可以用 T 上楼、G 下楼，或点左侧楼层按钮。</p><p><b>电脑</b>　拖动画面环顾，WASD 或方向键移动，滚轮变焦。按空格跳跃，按住 Shift 加速。F 起飞或降落，飞行时空格上升，Q 下降。</p><p><b>触屏</b>　左手摇杆移动，右手滑动转向，双指缩放查看细节。起飞后，按住右侧箭头调高度。</p><p>M 打开海图，H 隐藏界面，R 返回邮局。直接点地图设置方向，点岛名就能抵达。走进岛心会留下足迹。</p><p>按 E 或点提示互动。邮局东侧的信箱里有明信片，栈桥尽头有望远镜，沿后窗外的小路下到海滩可以唤鲸。</p><p>出西门后沿石路直走，或在海图点「西岸渡口」。按 E 或点「驾驶听鲸号」就能出海。W / S 进退，A / D 掌舵，空格停船。触屏用摇杆，按「停」减速。按 E 离船，回到渡口也能召船。</p><p>乘坐邮船、列车和热气球时，按 C 或点按钮切换视角，拖动画面环顾四周。</p><div class="row"><button class="pill solid" id="roam">飞出窗外 ↗</button><button class="pill" id="explore">打开海图</button><button id="guestList" class="pill">登门拜访</button><button id="hideAll" class="pill">隐藏界面</button></div>'
  );
  $("#roam").onclick = () => {
    closePanel();
    arrive(0);
    takeOff();
  };
  $("#explore").onclick = openMap;
  $("#guestList").onclick = openDirectory;
  $("#hideAll").onclick = () => {
    closePanel();
    toggleHud();
  };
}
function resetView() {
  if (mask) toggleHud();
  closePanel();
  stopRide();
  current = destinationIsland = -1;
  closest = null;
  noticeUntil = visitUntil = 0;
  $("#visit").hidden = $("#toast").hidden = true;
}
// Cancel queued travel when the map closes or a newer destination wins.
let pendingVisit, routeError;
function whenReady(visit) {
  if (routeError) return msg(routeError, 6);
  pendingVisit = visit;
  msg("正在准备目的地…");
}
function go(i, over = false) {
  if (i && !regionReady) return whenReady(() => go(i, over));
  resetView();
  arrive(i, over);
  ui();
  chime([64, 71, 76]);
}
function goRoom(place) {
  if (!place) return;
  if (!regionReady && !isPost(place.room.h)) return whenReady(() => goRoom(place));
  const { room: r, period } = place;
  resetView();
  fitRoom(r);
  const { p, target: z } = standAt(r, place.window);
  const pitch = atan2(z.y - p.y, distance(z, p));
  warp(p.x, p.y, p.z, atan2(p.x - z.x, p.z - z.z), clamp(pitch, -0.365, 0.15), false);
  assign(P, { wet: false, zoom: 1 });
  if (period != null) setPeriod(period);
  walk(0, 0.001);
  ui();
  $("#visit").hidden = true;
  visitUntil = 0;
}
function openMap() {
  open(
    "<small>风屿群岛　/　探索足迹　" +
      charted.size +
      ' / 12</small><div class="bookTitle"><h2>旅行海图</h2><button class="pill solid" id="toHouses">登门拜访 <kbd>B</kbd></button></div><div class="mapflex"><div id="chart"></div><div style="align-self:center"><div class="steps"></div><button class="pill solid" id="toPier" style="width:100%;margin-top:9px">西岸渡口　·　驾驶听鲸号</button><p>海图标记了 12 座主岛。点图导航，点岛名直达。深绿表示已到访。远海还有更多岛屿，雷达上的「信」指向邮局。</p><div class="row" style="margin-top:10px"><button class="pill warm" id="above">高空俯瞰</button><button class="pill" id="clear">取消标记</button></div></div></div>',
    "map"
  );
  chartUI();
  $("#toHouses").onclick = openDirectory;
  $("#toPier").onclick = () => {
    go(0, true);
    warp(-24.728, quayY + 1.79, 6.574, 2.459, -0.477, false);
    ui();
  };
  $("#above").onclick = () => {
    go(0, true);
    warp(12, 43, 51, 0.162, -0.59);
  };
  $("#clear").onclick = () => {
    destinationIsland = -1;
    closePanel();
  };
}
function toggleHud() {
  courier?.closeBox();
  mask = !mask;
  document.body.classList.toggle("clean", mask);
  $("#toast").hidden = $("#visit").hidden = true;
}
$("#guide").onclick = guide;
$("#mini").onclick = openMap;
$("#close").onclick = closePanel;
modal.onclick = (e) => {
  if (e.target === modal) closePanel();
};
function takeOff() {
  stopRide();
  depart();
  flightAt = sendTime = elapsed;
  callWhale(elapsed);
  chime([64, 69, 76, 81], 0.11);
}
$("#takeoff").onclick = takeOff;
const viewAngles = () => new T.Euler().setFromQuaternion(camera.quaternion, "YXZ");
function switchFly() {
  if (busy()) return;
  if (P.helm) {
    const pos = camera.position.clone(),
      rot = viewAngles();
    stopRide();
    warp(pos.x, pos.y + 1.18, pos.z, rot.y, rot.x);
    return;
  }
  if (riding) return stopRide();
  fly();
  msg(P.fly ? "自由飞行　·　向前看，按住 W 或推动摇杆" : "正在降落");
}
function openLetter() {
  open(
    '<small>风屿群岛　/　七月二十一日</small><h2>致远方的你</h2><div class="letter">你上次问我，海有多远。<br>从桌边到窗台，七步。<br>从窗台到灯塔，刚好够一张纸折成翅膀。<br><br>今早，鲸又从桥下游过。<br>我把你的名字写在信封上，留了一角空白，等你自己盖上邮戳。<br><br>　　　　　　　　　岛上的人</div><div class="row" style="margin-top:20px"><button id="seal" class="pill warm">盖邮戳</button><button id="send" class="pill solid">放飞信件 ↗</button></div>'
  );
  for (const [id, task] of [
    ["#seal", "stamp"],
    ["#send", "post"]
  ]) {
    $(id).onclick = () => {
      closePanel();
      action(task);
    };
  }
}
function action(name) {
  courier?.event();
  if (name === "clock") return setLight((periodIndex + 1) % 4);
  if (name === "letter") return openLetter();
  if (name === "stamp" || name === "tea") {
    const stamp = name === "stamp";
    if (stamp) {
      stamped = elapsed;
      isles.stampInk.visible = false;
    } else sip = elapsed;
    chime(stamp ? [45, 57] : [79, 86]);
    return msg(stamp ? "邮戳已盖好，信可以出发了" : "还热着。歇一会儿，再出发。");
  }
  const item = isles.hot.find((a) => a.name === name);
  if (name === "gram") {
    toggleRecord();
    labelHotspot(item.button, playing ? "暂停唱片" : "播放唱片");
    msg(playing ? "正在播放《潮声来信》" : "唱片已暂停");
    return;
  }
  if (name === "post") {
    takeOff();
    msg("信已乘风出发。你可以随时改变方向。");
    return;
  }
  if (name.startsWith("post")) {
    const i = Number(name.at(-1)),
      tex2 = item.parent.userData.art?.image,
      title = isles.islands[item.destination][7];
    open(
      "<small>岛屿明信片 · 0" +
        (i + 1) +
        "</small><h2>" +
        title +
        '</h2><img id="art"><button class="pill solid" id="showCard">去这里看看 ↗</button>'
    );
    if (tex2) {
      assign($("#art"), { alt: title + "的岛屿明信片", src: tex2.src });
    }
    $("#showCard").onclick = () => go(item.destination);
    return;
  }
  item?.action?.(elapsed);
}
var ray = new T.Raycaster();
function pickObject(x, y) {
  ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera);
  if (!riding && !P.inside && P.p.x > 5.738 && P.p.distanceTo(V(6.12, 1.94, 7.24)) < 4.76) {
    const { box, distance: distance2 } = letterbox(ray.ray);
    if (distance2 < 0.23) return action("post" + box[2]);
  }
  let chosen = null,
    near2 = 1e3;
  for (let q of isles.hot)
    if (!q.button.hidden) {
      let hit = ray.intersectObject(q.parent, true)[0];
      if (hit && hit.distance < near2) {
        near2 = hit.distance;
        chosen = q;
      }
    }
  const hand = findTask(P, ray.ray);
  if (!riding && !busy() && hand) return respond(hand.task);
  if (!chosen && !riding && !busy() && !P.home) {
    const hit = clickedPort(P, ray.ray);
    if (hit) {
      const f = hit.port;
      if (f.kind === "window" && !f.passage.fixed) {
        assign(f, { latched: !f.latched, hold: 0 });
        msg(
          f.latched
            ? P.fly
              ? "窗已打开，靠近后可以直接飞过。"
              : P.room
                ? "窗已打开，面向窗口就能跳出去。"
                : "窗已打开，面向窗口就能翻进去。"
            : "扣上了窗闩。",
          1.43
        );
      } else cross(P, hit);
      return;
    }
  }
  if (chosen) action(chosen.name);
  else if (
    closest &&
    abs(x - innerWidth / 2) < innerWidth * 0.16 &&
    abs(y - innerHeight / 2) < innerHeight * 0.15
  )
    use();
}
const activityButtons = [],
  hotPoint = V();
function hotspot(onClick) {
  const b = element("button");
  b.className = "hot";
  b.append(element("span"));
  b.onclick = () => onClick(b);
  $("#dots").append(b);
  return b;
}
function labelHotspot(b, title) {
  if (b.title === title) return;
  b.title = b.firstChild.textContent = title;
  b.setAttribute("aria-label", title);
}
function projectHotspot(b, point, room) {
  const distance = point.distanceTo(room && courier.third ? P.p : camera.position);
  const v = hotPoint.copy(point).project(camera);
  courier.keepClear(v);
  const far = room
    ? abs(v.x) > 0.926 || abs(v.y) > 0.842 || distance > 6.64
    : abs(v.x) >= 0.96 || abs(v.y) >= 0.9 || distance >= (courier.third ? 15.4 : 12.2);
  b.hidden = far || v.z <= 0 || v.z >= 1;
  if (b.hidden) return Infinity;
  let x = ((1 + v.x) * innerWidth) / 2,
    y = ((1 - v.y) * innerHeight) / 2;
  const tolerance = room ? 0 : 1.65;
  if (room) {
    x = round(x);
    y = round(y);
  }
  if (b.sx == null || abs(b.sx - x) > tolerance || abs(b.sy - y) > tolerance) {
    b.style.left = (b.sx = round(x)) + "px";
    b.style.top = (b.sy = round(y)) + "px";
  }
  return hypot(hover[0] - x, hover[1] - y);
}
function hints() {
  const show = !mask && !busy(),
    tasks = show && !riding && P.room?.tasks;
  while (activityButtons.length < tasks?.length)
    activityButtons.push(
      hotspot((b) => {
        if (!busy() && b.task?.r === P.room) respond(b.task);
      })
    );
  for (const [i, b] of activityButtons.entries()) {
    const task = (b.task = tasks?.[i]);
    if (!task) {
      b.hidden = true;
      continue;
    }
    b.classList.toggle("near", projectHotspot(b, task.point, true) < 43);
    if (!b.hidden) labelHotspot(b, taskValue(task, "label"));
  }
  let best = null,
    threshold = 55;
  for (const q of isles.hot) {
    if (!show || !P.inside) {
      q.button.hidden = true;
      continue;
    }
    const d = projectHotspot(q.button, q.point.getWorldPosition(hotPoint), false);
    if (d < threshold) {
      best = q;
      threshold = d;
    }
  }
  for (const q of isles.hot) q.button.classList.toggle("near", q === best);
}
