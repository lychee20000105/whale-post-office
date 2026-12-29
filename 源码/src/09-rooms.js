var cabinet = `
 uniform sampler2D litRoom;
 uniform float glassNight,glassEvening,glassMorning;
 vec4 insideSample(vec2 p,vec2 offset) {
  return texture2D(litRoom,offset+.25*clamp(p,.009,.991));
 }
`;
var relief = `
 vec2 win=vMapUv, ux=dFdx(win),uy=dFdy(win);
 vec3 ex=dFdx(-vViewPosition),ey=dFdy(-vViewPosition);
 float det=ux.x*uy.y-ux.y*uy.x, inv=sign(det)/max(abs(det),1.e-12);
 vec3 edgeX=(ex*uy.y-ey*ux.y)*inv, edgeY=(-ex*uy.x+ey*ux.x)*inv;
 vec3 centre=cameraPosition+(vec4(-vViewPosition+edgeX*(.5-win.x)+edgeY*(.5-win.y),0.)*viewMatrix).xyz;
 vec3 pupil=normalize(vViewPosition);
 vec3 localRay=vec3(dot(normalize(edgeX),pupil),dot(normalize(edgeY),pupil),dot(normalize(vNormal),pupil));
 vec2 delta=localRay.xy/max(.10,abs(localRay.z));
 int cell=int(mod(floor(centre.x*1.183+.157)+floor(centre.z*.818+.27)+floor(centre.y*1.283+.14),8.));
 vec2 tile=vec2(float(cell%4),float(3-cell/4))*.25, rear=(win-.5)*.684+.5-delta*.491;
 vec2 front=(win-.5)*.915+.5-delta*.167;
 vec3 back=insideSample(rear,tile).rgb;
 vec4 foreground=insideSample(front,tile-vec2(0.,.5));
 vec2 rim=abs(rear-.5);
 float reveal=smoothstep(.456,.506,max(rim.x,rim.y));
 back=mix(back,vec3(.117,.062,.028)*(1.-.75*smoothstep(.49,1.15,max(rim.x,rim.y))),reveal);
 vec3 interior=mix(back*.91,foreground.rgb,foreground.a);
 float lip=1.-smoothstep(.41,.524,max(abs(win.x-.5),abs(win.y-.5)));
 interior*=.5+.5*lip;
 vec3 oldGlass=texture2D(map,win).rgb;
 float lit=glassNight+.257*glassEvening+.03*glassMorning, graze=pow(1.-clamp(abs(localRay.z),0.,1.),3.);
 float edgeGlare=.132+.46*graze+.088*win.y, luster=.72+.28*cos(centre.z+centre.x*2.39);
 diffuseColor.rgb=vec3(.037,.079,.092)+oldGlass*vec3(.592,.771,.83)*(.25+edgeGlare)*(1.-.74*lit);
 totalEmissiveRadiance=interior*mix(vec3(.482,.509,.57),vec3(4.33,3.04,1.817)*luster,lit)*(1.-.78*graze);
 totalEmissiveRadiance+=oldGlass*(.067+.11*graze)*(1.-.81*lit);
`;
function lampGlow(n) {
  isles.windowLight.emissiveIntensity = 0.228 + 2.959 * n;
  isles.aura.opacity = 0.57 * n;
  isles.lens2.emissiveIntensity = 0.035 + 0.319 * n;
}
var glass = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  uniforms: { darkness: night, rimSun: sunset },
  vertexShader: `
    varying vec3 incident,faceDir;
    varying vec2 coord;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      faceDir=mat3(modelMatrix)*normal;
      incident=p.xyz-cameraPosition;
      coord=uv;
      gl_Position=projectionMatrix*viewMatrix*p;
    }
  `,
  fragmentShader: `
    varying vec3 incident,faceDir;
    varying vec2 coord;
    uniform float darkness,rimSun;
    void main(){
      vec3 V=normalize(incident),N=normalize(faceDir), R=reflect(V,N);
      float k=1.-abs(dot(V,N)),fres=k*k*k, day=1.-darkness, street=gl_FrontFacing?1.:0.;
      vec3 sky=mix(vec3(.28,.42,.43),vec3(.69,1.21,1.74),smoothstep(-.375,.85,R.y));
      sky=mix(sky,vec3(1.47,.66,.29),rimSun*.58);
      vec3 inside=vec3(.364,.196,.094);
      vec3 tint=mix(inside,sky*(.17+.83*day)+vec3(1.81,.864,.261)*darkness,street);
      float haze=.012*sin(coord.y*57.+coord.x*4.1)*sin(coord.x*21.);
      float alpha=.038+.27*fres+street*(.047+.081*darkness)+haze;
      gl_FragColor=vec4(tint,clamp(alpha,.027,.532));
    }
  `
});
var crystal = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.FrontSide,
  uniforms: { nocturne: night },
  vertexShader: `
  varying vec3 viewRay,worldNormal;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    viewRay=cameraPosition-p.xyz;
    worldNormal=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
 `,
  fragmentShader: `
   varying vec3 viewRay,worldNormal;
   uniform float nocturne;
   void main(){
     vec3 N=normalize(worldNormal),V=normalize(viewRay),R=reflect(-V,N);
     float amount=1.-max(0.,dot(N,V)), a=clamp(.043+amount*amount*.701,.029,.779);
     float stripe=smoothstep(.986,.997,dot(normalize(R.xz+vec2(.003)),vec2(.8,-.6)));
     float rim=smoothstep(.991,.999,dot(normalize(R.xz+vec2(.003)),vec2(-.6,-.8)));
     vec3 color=mix(vec3(.341,.526,.51),vec3(.956,1.186,1.283),smoothstep(-.114,.407,R.y));
     float glint=(stripe*.75+rim*.62)*smoothstep(-.41,-.053,R.y);
     color*=1.-nocturne*.58;
     color+=vec3(1.,.797,.595)*glint*1.489;
     gl_FragColor=vec4(color,min(.93,a+glint*.62));
   }
 `
});
function peal(i) {
  const bell = isles.bells.get(i);
  if (bell) bell.start = time.value;
}
function bellMotion(t) {
  for (let { arm, start } of isles.bells.values()) {
    const u = min(8, t - start),
      a = 0.476 * exp(-u * 0.783);
    arm.rotation.z = a * sin(4.87 * u);
    arm.rotation.x = 0.271 * a * sin(5.13 * u);
  }
}
function dispose(shell) {
  shell.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      if (o.userData.dispose) o.material.dispose();
    }
  });
  shell.removeFromParent();
}
function releaseRooms(h2) {
  h2.solids.length = h2.permanent;
  for (const r of h2.levels)
    if (r.detail) {
      r.memory = r.tasks.map(({ count, active: active2 }) => ({
        count,
        active: active2,
        value: +active2,
        progress: +active2
      }));
      clearField(r);
      dispose(r.detail);
      r.detail = r.contents = null;
      r.motions.length = 0;
      r.tasks.length = 0;
      for (let i = r.lights; i < 4; i++) r.lamps[i].w = 0;
    }
}
const deferred = [];
function settle(all) {
  for (const h of isles.homes)
    if (!h.remote && !h.shell) {
      if (all || packages[h.id]) build(h);
      else deferred.push(h);
    }
}
function fillTown() {
  const h = deferred.shift();
  if (!h) return;
  if (!h.shell) build(h);
  if (deferred.length) requestAnimationFrame(fillTown);
}
var clip = new T.Frustum(),
  vp = new T.Matrix4(),
  sphere = new T.Sphere(),
  observer = V();
function viewFromStreet(r, p) {
  for (const port of r.ports) {
    let center = port.world;
    if ((p.x - center.x) * port.sin + (p.z - center.z) * port.cos < -0.05) continue;
    sphere.center.copy(center);
    sphere.radius = 0.61 * hypot(port.width, port.high - port.low) + 0.512;
    if (clip.intersectsSphere(sphere)) return true;
  }
  return false;
}
function living(t, dt, p, fov, room3, climbing) {
  const zoom3 = min(2.231, max(1, 53 / fov)),
    reach = (mobile ? 9.4 : 13.5) * zoom3;
  clip.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let todo,
    priority = Infinity;
  for (const h2 of isles.homes) {
    const d = distance(p, h2);
    if (!h2.shell && d < 54 * zoom3 && (regionReady || packages[roomName(h2)])) build(h2);
    if (!h2.shell) continue;
    const dist = d - h2.bounds;
    h2.shell.visible = dist < 99 * zoom3;
    if (!isPost(h2) && dist > (mobile ? 28 : 42) * zoom3 && h2.levels.some((r) => r.detail))
      releaseRooms(h2);
    if (!h2.shell.visible) continue;
    if (dist < 4.3 || h2.needsReset) {
      h2.updateFrames();
      h2.needsReset = dist < 4.3;
    }
    if (isPost(h2) || !regionReady) continue;
    const { x, y, z } = houseLocal(h2, p.x, p.y, p.z, observer),
      own = room3?.h === h2;
    for (const r of h2.levels) {
      const dz = max(0, (y - r.ceiling) * h2.scale, (r.floor - y) * h2.scale);
      const dx = r.radius
        ? max(0, d - r.w * h2.scale * 0.5)
        : h2.scale * hypot(max(0, abs(x) - r.w * 0.5), max(0, abs(z) - r.d * 0.5));
      const range = hypot(dx, dz);
      if (!(r.root.visible = range < 27.4 * zoom3)) continue;
      const immediate = r === room3 || (dx < 2.1 && dz < 0.65) || (own && climbing && dz < 2.7);
      const frame = range < reach + 1.7 && viewFromStreet(r, p);
      const show =
        immediate || (!own && range < (room3 ? reach * 0.654 : reach) && (range < 3.27 || frame));
      if (!r.detail) {
        const score = range + dz * 0.78 + (frame ? 0 : 4);
        if (immediate) fitRoom(r);
        else if (score < priority && (show || range < 4.23 || (frame && range < reach + 1.6))) {
          todo = r;
          priority = score;
        }
      }
      if (!r.detail) continue;
      r.detail.visible = show;
      if (show) runRoom(r, t, dt);
    }
  }
  if (todo) {
    fitRoom(todo);
    todo.detail.visible = false;
  } else prepareApproach(p, t);
}
// Room and island histories stay separate.
function recall(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function remember(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
function visits(key, accepts) {
  const data = recall(key, []),
    seen = new Set(Array.isArray(data) ? data.filter(accepts) : []);
  return [
    seen,
    (id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      remember(key, [...seen]);
      return true;
    }
  ];
}
const [visited, recordRoom] = visits("whale-isles:rooms:v1", (id) => typeof id === "string");
const code = (r) => r.h.id + "-" + r.index;
const hasVisited = (r) => visited.has(code(r));
function noteVisit(r) {
  if (r && !r.h.remote) recordRoom(code(r));
}
function destination(hash) {
  if (hash === "#jump") return { room: byName.get("pagoda").levels.at(-1), window: true };
  const match = /^#room-([a-z]+\d*)-(\d)(?:-([0-3]))?$/.exec(hash);
  if (!match) return;
  const room3 = byName.get(match[1])?.levels[+match[2]];
  if (room3 && !room3.h.remote) return { room: room3, period: match[3] === void 0 ? null : +match[3] };
}
function standAt(r, atWindow) {
  const h2 = r.h,
    y = h2.y + (r.floor + r.eye) * h2.scale;
  if (atWindow) {
    const f = r.ports.find((f2) => abs(f2.a - PI) < 0.01);
    return { p: h2.here(0, r.floor + r.eye, -0.936), target: f.world.clone().setY(y - 0.159) };
  }
  const door = r.ports.find((f) => f.kind === "door");
  const p = r.index ? landing(r) : offsetPort(door, min(0.483, 0.273 * r.w, 0.272 * r.d) * h2.scale, 0, y);
  return { p, target: lookInside(r, p) };
}
function houseIcon(h2) {
  const kind = ["signal", "lighthouse"].includes(h2.style)
    ? "tower"
    : h2.style === "shrine"
      ? "pagoda"
      : h2.style;
  return `<svg viewBox="0 0 28 28" aria-hidden="true"><path d="${designs[kind] || designs.home}"/></svg>`;
}
function address(h2) {
  const name = h2.island === 12 ? "远海" : isles.islands[h2.island][7];
  const called = h2.levels.every(hasVisited);
  const heading = `<div class="houseLabel">${houseIcon(h2)}<strong>${h2.title}</strong>${h2.title !== name ? `<span>${name}</span>` : ""}</div>`;
  const floors = h2.levels
    .map((r) => {
      const label =
        h2.levels.length === 1 ? r.name || "进屋" : r.index + 1 + " 层" + (r.name ? " · " + r.name : "");
      const been = visited.has(code(r));
      return `<button data-house="${code(r)}" class="${been ? "signed" : ""}" aria-label="前往${h2.title}${r.index + 1}层${r.name}">${label}<span aria-hidden="true">${been ? "✓" : "↗"}</span></button>`;
    })
    .join("");
  return `<section class="${called ? "called" : ""}">${heading}<div class="floors">${floors}</div></section>`;
}
function openDirectory() {
  const list = isles.homes.filter((h2) => !h2.remote).sort((a, b) => a.island - b.island);
  const levels = list.flatMap((h2) => h2.levels);
  const total = levels.filter(hasVisited).length;
  const tabs = {
    全群岛: null,
    柠檬港: [2],
    海岸: [0, 1, 12],
    田野: [3, 10],
    花林: [4, 11],
    山间: [5, 6, 7, 9]
  };
  open(
    `<small>风屿群岛　/　足迹　${total} / ${levels.length} 层</small>
  <div class="bookTitle"><h2>登门拜访</h2><button id="toChart">返回海图</button></div>
  <div class="balcony"><button class="pill solid" id="tryJump">去落樱塔顶 ↗</button><span>${touchScreen.matches ? "对着窗户点「翻窗」" : "面向窗户，按空格跳出去"}</span></div>
  <div class="regions">${Object.keys(tabs)
    .map((name, i) => `<button data-tab="${i}">${name}</button>`)
    .join("")}</div>
  <div class="addresses"></div>`,
    "directory"
  );
  $("#toChart").onclick = openMap;
  $("#tryJump").onclick = () => goRoom(destination("#jump"));
  const pane = $(".addresses"),
    buttons = document.querySelectorAll("[data-tab]");
  function select(i) {
    const group = Object.values(tabs)[i];
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", j === i));
    pane.innerHTML = list
      .filter((h2) => !group || group.includes(h2.island))
      .map(address)
      .join("");
    pane.scrollTop = 0;
  }
  buttons.forEach((b, i) => (b.onclick = () => select(i)));
  pane.onclick = (e) => {
    const id = e.target.closest("[data-house]")?.dataset.house;
    if (id) goRoom(destination("#room-" + id));
  };
  select(0);
}
function viewpoint(hash) {
  if (!hash.startsWith("#look-")) return;
  const id = hash.slice(6);
  return Object.hasOwn(views, id) ? views[id] : void 0;
}
