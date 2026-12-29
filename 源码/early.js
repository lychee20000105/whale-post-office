import { gunzipSync } from "three/addons/libs/fflate.module.js";
import { bytesOf, decodeFile, readScene } from "./mesh-worker.js";

export { readScene };
export const unzip = (text) => gunzipSync(bytesOf(text));

export function start({ main, shore, fine, sides }, cat, plan, compressed) {
  const cores = navigator.hardwareConcurrency || 2,
    fast = cores >= 6;
  const sceneSlots = fast ? 3 : 2,
    sheetSlots = fast ? 2 : 1;
  const firstImage = sceneSlots + sheetSlots;
  const threads = [],
    pending = new Map();
  let url,
    serial = 0;
  if (self.Worker && cores >= 4) {
    try {
      url = URL.createObjectURL(
        new Blob([document.getElementById("kit").textContent], { type: "text/javascript" })
      );
    } catch {}
  }
  function close() {
    for (const w of threads) w?.terminate();
    threads.length = 0;
    for (const finish of pending.values()) finish();
  }
  function stop() {
    if (url) URL.revokeObjectURL(url);
    url = null;
    close();
  }
  const apple = url && navigator.vendor?.startsWith("Apple") && window.WebAssembly;
  const slots = Array(apple ? (innerWidth > 800 && fast ? 4 : 2) : 0).fill(0);
  const init = apple && unzip(decoderWasm);
  function open(index) {
    if (!url || threads[index]) return threads[index];
    try {
      const w = (threads[index] = new Worker(url, {
        name: index < firstImage ? "cetus-" + index : "webp"
      }));
      w.onmessage = ({ data }) => pending.get(data.id)?.(data.value);
      w.onmessageerror = stop;
      w.onerror = (e) => {
        e.preventDefault();
        stop();
      };
      if (index >= firstImage) w.postMessage({ init });
      return w;
    } catch {
      stop();
    }
  }
  function run(index, input, transfer) {
    const w = open(index);
    if (w)
      return new Promise((resolve) => {
        const id = ++serial,
          timer = setTimeout(stop, 12000);
        pending.set(id, (v) => {
          clearTimeout(timer);
          pending.delete(id);
          resolve(v);
        });
        try {
          w.postMessage({ ...input, id }, transfer);
        } catch {
          stop();
        }
      });
  }
  addEventListener("pagehide", (e) => {
    if (!e.persisted) stop();
  });

  for (const i of slots.keys()) open(firstImage + i);
  async function decode(input, index = 0, kind = "scene") {
    open(index);
    const text = await input;
    return (await run(index, { text, kind })) || decodeFile(kind, text);
  }
  async function picture(id, flip) {
    const uri = await packet(id);
    if (flip != null && uri.startsWith("data:image/webp")) {
      const bytes = () => bytesOf(uri.slice(uri.indexOf(",") + 1));
      if (slots.length && url) {
        const i = slots.indexOf(Math.min(...slots));
        const data = bytes(),
          size = data.length;
        slots[i] += size;
        const image = await run(firstImage + i, { bytes: data, flip }, [data.buffer]);
        slots[i] -= size;
        if (image) return image;
      }
      try {
        return await createImageBitmap(new Blob([bytes()], { type: "image/webp" }), {
          imageOrientation: flip ? "flipY" : "from-image",
          premultiplyAlpha: "none",
          colorSpaceConversion: "none"
        });
      } catch {}
    }
    const image = new Image();
    image.src = uri;
    await image.decode();
    return image;
  }

  const jobs = [packet(main), cat, packet(shore), packet(fine), packet(sides)].map((input, i) =>
    decode(input, Math.min(i, sceneSlots - 1))
  );
  const started = [];
  compressed.forEach(([id, width, height, depth], i) => {
    const result = decode(packet(id), sceneSlots + (i % sheetSlots), "sheet");
    started[id] = width ? result.then((data) => ({ data, width, height, depth, oriented: true })) : result;
  });
  for (const [id, flip] of plan) started[id] = picture(id, flip);
  started.forEach((job) => job.catch(failure));
  return {
    jobs,
    close,
    scene: decode,
    get threaded() {
      return !!url;
    },
    take(id) {
      const item = started[id];
      started[id] = null;
      return item;
    }
  };
}
