import * as objects from "../objects.js";
function swath(o) {
  const g = o.geometry,
    { anchor, shade } = g.attributes,
    cap = anchor.count;
  let count = 0;
  return {
    reset() {
      count = 0;
      o.visible = false;
    },
    append(buf) {
      let len = min(cap - count, buf.length / 8);
      for (let i = 0; i < len; i++) {
        let a = i * 8,
          k = count++;
        anchor.setXYZW(k, buf[a], buf[a + 1], buf[a + 2], -buf[a + 3]);
        shade.setXYZW(k, buf[a + 4], buf[a + 5], buf[a + 6], buf[a + 7]);
      }
    },
    upload() {
      o.visible = count > 0;
      g.instanceCount = count;
      if (count) for (const b of [anchor, shade]) uploadRange(b, count * 4);
    }
  };
}
// Each panel can turn both a solid frame and a layer of glass. Keep their undeformed buffers.
function installFrames(h, frame, panels) {
  const layers = frame.children
    .filter((o) => o.userData.leaf)
    .map(({ geometry: g }) => {
      if (!g.boundingSphere) g.computeBoundingSphere();
      g.boundingSphere.radius += 2;
      const { position: p, normal: n } = g.attributes;
      p.setUsage(T.DynamicDrawUsage);
      n.setUsage(T.DynamicDrawUsage);
      return { p, n, positions: p.array.slice(), normals: n.array.slice() };
    });
  const last = new Float64Array(panels.length);
  h.updateFrames = () => {
    for (let i = 0; i < panels.length; i++) {
      const [index, sign, x, z, ranges] = panels[i];
      const f = h.ports[index];
      if (f.open === last[i]) continue;
      const t = ease((last[i] = f.open));
      const slide = isPost(h) && f.kind === "door";
      const angle = slide ? 0 : (f.swing ?? 1) * t * (PI * 0.487) * sign;
      const c = cos(angle),
        s = sin(angle),
        drift = slide ? sign * t * f.w * 0.51 : 0;
      const dx = drift * cos(f.a),
        dz = drift * sin(f.a);
      for (let k = 0; k < layers.length; k++) {
        const [start, end] = ranges[k];
        if (start === end) continue;
        const { p, n, positions, normals } = layers[k];
        for (let j = start; j < end; j += 3) {
          const u = positions[j] - x,
            v = positions[j + 2] - z;
          p.array[j] = x + u * c + v * s + dx;
          p.array[j + 2] = z + v * c - u * s - dz;
          n.array[j] = normals[j] * c + normals[j + 2] * s;
          n.array[j + 2] = normals[j + 2] * c - normals[j] * s;
        }
        p.needsUpdate = n.needsUpdate = true;
      }
    }
  };
}
const images = gallery.map(picture);
// Shells and their vertex buffers may arrive in either order. Only tower copies are released.
const buffers = Object.create(null);
const geometry = (id) => (buffers[id] ??= new T.BufferGeometry());
// Scene records can refer to the same objects, including cyclic references.
function model(bytes, slots = {}) {
  const {
    header: { records, instances },
    data
  } = contents(bytes);
  // Instance order is stored with each model. Sorting ties by id preserves depth tests.
  const values = [],
    nodes = [];
  const dummy = instances.length && new T.BufferGeometry(),
    fallback = instances.length && new T.MeshBasicMaterial();
  for (const [i, type, mesh] of instances) {
    const Class = objects[type];
    nodes[i] = mesh ? new Class(dummy, fallback, 0) : new Class();
  }
  const prop = (obj, src) => {
    for (const k in src) obj[k] = get(src[k]);
    return obj;
  };
  const get = (ref) => {
    // A one-element array is a reference. Unshared value objects are stored directly.
    if (!Array.isArray(ref) || ref.length !== 1) return ref;
    let id = ref[0];
    if (typeof id === "number") return read(id);
    if (id[0] === "@") return slots[id.slice(1)];
    const [group, key] = id.split(".");
    if (group in supplied) return key ? supplied[group][key] : supplied[group];
    if (id === "?") return void 0;
    throw Error("Missing resource " + id);
  };
  function read(i) {
    if (i in values) return values[i];
    return (values[i] = decode(i, ...records[i]));
  }
  // Store container references before descending into children, including circular references.
  function decode(i, tag, a, b, c, d, e) {
    let v = nodes[i];
    switch (tag) {
      case "part":
        return prop(geometry(a), b);
      case "mesh":
        v = geometry(c);
        v.boundingSphere ??= new T.Sphere(V().fromArray(a), a[3]);
        return String(c).startsWith("signal") ? v.clone() : v;
      case "node":
        values[i] = v;
        v.position.fromArray(b);
        v.quaternion.fromArray(b, 3);
        v.scale.fromArray(b, 7);
        assign(v.rotation, c);
        prop(v, a);
        for (const child of d) v.add(get(child));
        return v;
      case "material":
        values[i] = v;
        prop(v, a);
        if (b) [v.vertexShader, v.fragmentShader] = b.map((j) => shaders[j]);
        return v;
      case "vector":
        return new objects[a]().fromArray(b);
      case "object":
        return prop((values[i] = b ? new objects[b]() : {}), a);
      case "array":
        v = values[i] = [];
        for (const item of a) v.push(get(item));
        return prop(v, b);
      case "map":
        v = values[i] = new Map();
        for (const [key, val] of a) v.set(get(key), get(val));
        return v;
      case "attribute":
        return (
          e ? new T.InstancedBufferAttribute(data(a), b, c, e) : new T.BufferAttribute(data(a), b, c)
        ).setUsage(d);
      case "typed":
        return data(a);
      case "effect":
        return motion[a](...b.map(get));
      case "hook":
        return motion[a];
      case "constant":
        return () => a;
      case "choice":
        return (task) => replies[a][Number(task.active)];
      case "cycle":
        return (task) => replies[a][(task.count + b) % replies[a].length];
      case "field":
        return swath(get(a));
      case "image": {
        const canvas = element("canvas");
        images.push(
          images[a].then((image) => {
            const { width, height } = image;
            assign(canvas, { width, height });
            canvas.getContext("2d").drawImage(image, 0, 0);
          })
        );
        return canvas;
      }
      case "texture": {
        const tex = prop(c ? new objects[c]() : new T.Texture(), b);
        images.push(images[a].then((image) => installImage(tex, image, c ? false : d)));
        return tex;
      }
      default:
        throw Error("Unrecognized component " + tag);
    }
  }
  return read(0);
}

// Remote towers share one of two designs. Room identity and moving parts stay local.
const roomName = (h) => h.template ?? h.id;
const planKey = (r) => roomName(r.h) + "-" + r.index;
const prepared = new Map();
let fetchingRoom = false,
  roomCheck = -1;
async function prepareApproach(p, t) {
  if (!regionReady || !presswork.threaded || fetchingRoom || t < roomCheck || fixedStep) return;
  const { v } = P,
    speed = hypot(v.x, v.z);
  if (speed < 0.75) return;
  roomCheck = t + 0.126;
  const { x, y, z } = p.clone().addScaledVector(v, min(1.2, 34 / speed));
  const candidates = [];
  for (const h of isles.homes) {
    if (h.remote || isPost(h)) continue;
    const dx = hypot(h.x - x, h.z - z) - h.bounds;
    if (dx > 24) continue;
    for (const r of h.levels) {
      if (r.detail) continue;
      const score = dx + 1.5 * max(0, h.y + r.floor * h.scale - y, y - h.y - r.ceiling * h.scale);
      if (score < 24) candidates.push({ score, r, key: planKey(r) });
    }
  }
  // Rank the four nearest rooms before testing the cache, preserving arrival order.
  const nearest = candidates.sort((a, b) => a.score - b.score).slice(0, 4);
  const choice = nearest.find(({ key }) => !prepared.has(key));
  if (!choice) return;
  fetchingRoom = true;
  try {
    const { r, key } = choice;
    const job = await presswork.scene(packages[key]);
    if (!job || r.detail) return;
    if (prepared.size >= 4)
      prepared.delete([...prepared.keys()].find((k) => !nearest.some((c) => c.key === k)));
    prepared.set(key, job);
  } finally {
    fetchingRoom = false;
  }
}
function build(h) {
  const name = roomName(h);
  const slots = (h.slots = {});
  for (const r of h.levels) {
    const i = r.index;
    slots["r" + i] = r;
    if (isPost(h)) continue;
    slots["m" + i] = r.paint = interiorPaint(r);
    r.lamps.forEach((lamp, j) => (slots["v" + i + j] = lamp));
  }
  const { shell, frame, panels, rooms, solids, surface } = model(resource(name), slots);
  scene.add(shell);
  assign(h, { shell, frame });
  shell.position.set(h.x, h.y, h.z);
  installFrames(h, frame, panels);
  if (isPost(h)) return contactSheet(h.levels[0], surface);
  h.permanent = h.solids.push(...solids);
  for (const r of h.levels) {
    const { root, geometry, shutter, lights } = rooms[r.index];
    assign(r, { root, geometry, shutter, lights: lights.length });
    addLamps(r, lights);
  }
}
function fitRoom(r) {
  const h = r.h;
  if (isPost(h) || r.detail) return r.ready;
  if (!h.shell) build(h);
  const key = planKey(r);
  const data = prepared.get(key) || readScene(packages[key]);
  prepared.delete(key);
  const { detail, contents, tasks, motions, solids, lights, surface, interior, image } = model(
    data,
    h.slots
  );
  if (!r.contact) contactSheet(r, surface, solids);
  r.root.add(detail);
  assign(r, { detail, contents, tasks, motions, baked: false });
  h.solids.push(...solids);
  addLamps(r, lights, r.lights);
  tasks.forEach((task, i) => {
    const [x, y, z] = task.localPoint;
    task.point = h.here(x, y + r.floor, z);
    if (r.memory?.[i]) assign(task, r.memory[i]);
  });
  return (r.ready = loadField(r, detail, image, interior));
}
// Only the blueprint is shared. Each island has its own lights, doors, tasks and motion.
function signalTower(root, plan, is) {
  const { x, y, z } = root.position;
  const h = {
    ...plan,
    root,
    x,
    y,
    z,
    id: "signal@" + is.seed,
    title: is[7] + "航标塔",
    here: (u, v, w) => V(x + u, y + v, z + w),
    solids: [],
    levels: [],
    ports: []
  };
  for (const floor of plan.levels) {
    const level = { ...floor, h, ports: [], tasks: [], motions: [] };
    h.levels.push(level);
    for (const p of floor.ports) {
      const world = h.here(p.x, (p.sill + p.head) / 2, p.z);
      const port = { ...p, house: h, level, world, low: y + p.sill, high: y + p.head };
      level.ports.push(port);
      h.ports.push(port);
    }
  }
  isles.homes.push(h);
  byName.set(h.id, h);
  return h;
}
const supplied = {
  details,
  time,
  night,
  sunset,
  morning,
  waterRT,
  bed,
  origin2,
  wakeUniforms,
  mooring2: berth,
  reflectedView,
  strength,
  doorway,
  glass,
  crystal
};
