const fs = require("node:fs");
const path = require("node:path");
const { gzipSync } = require("node:zlib");
const { build } = require("esbuild");
process.chdir(__dirname);

const read = (file) => fs.readFileSync(file, "utf8");
const base64 = (file) => fs.readFileSync(file, "base64");
const json = JSON.stringify;
const out = path.resolve(process.env.CETUS_OUT || "../听鲸邮局.html");
const single = process.env.CETUS_SINGLE === "1";
const studio = process.env.CETUS_CATALOG === "0";
const folder = "群岛资源";
const write = (name, text) => fs.writeFileSync(path.join(path.dirname(out), name), text);
const list = (dir, ext) =>
  fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(ext))
    .sort();
function files(dir, ext, add = base64) {
  return Object.fromEntries(
    list(dir, ext).map((name) => [path.basename(name, ext), add(dir + "/" + name)])
  );
}

// Both the page and the Blob worker use the same classic script on file://.
async function bundle(contents, globalName, resolveDir = __dirname) {
  const result = await build({
    stdin: { contents, resolveDir },
    define: { DEV: String(process.env.CETUS_TEST === "1"), "import.meta.url": '"file:///"' },
    write: false,
    format: "iife",
    globalName,
    plugins: [require("./bake/link.cjs")],
    bundle: true,
    minify: true,
    charset: "utf8",
    legalComments: "none"
  });
  return result.outputFiles[0].text;
}

let nextId = 0;
const embedded = [],
  links = {},
  limit = 3 * 1024 * 1024;
// Split only assets. Source, shaders and translated strings never pass through this writer.
function group(name, collect) {
  const paths = (links[name] = []);
  let text = "";
  function flush() {
    if (!text) return;
    if (single) embedded.push("<script>" + text + "</script>");
    else {
      const file = folder + "/" + name + "-" + paths.length + ".js";
      write(file, text);
      paths.push(file);
    }
    text = "";
  }
  function add(data) {
    const id = nextId++,
      count = Math.ceil(data.length / limit);
    for (let i = 0; i < count; i++) {
      const part = data.slice(i * limit, (i + 1) * limit);
      if (text.length + part.length > limit) flush();
      text += `takeBlock(${id},${i},"${part}",${count});\n`;
    }
    return id;
  }
  const result = collect(add);
  flush();
  return result;
}

const wp = path.dirname(require.resolve("@jsquash/webp"));
const wasm = fs.readFileSync(path.join(wp, "codec/dec/webp_dec.wasm"));
const notices = ["three", "zstddec", "fzstd"]
  .map((n) => path.resolve(require.resolve(n), "../../LICENSE"))
  .concat("bake/fflate-LICENSE.txt", path.join(wp, "LICENSE"), path.join(wp, "codec/LICENSE.codec.md"))
  .map(read)
  .join("\n");

async function run() {
  if (!single) fs.mkdirSync(path.join(path.dirname(out), folder), { recursive: true });
  const source = list("src", ".js")
    .map((f) => read("src/" + f))
    .join("\n");
  const [kit, world] = await Promise.all([
    bundle(read("early.js"), "kit"),
    bundle(source, undefined, path.resolve("src"))
  ]);
  const sizes = JSON.parse(read("art/sizes.json"));
  const plan = [],
    packed = [];
  const raw = files("geometry/local", ".gz");

  // Large light maps decode while the post office and shaders are starting.
  function sheet(add, file) {
    const id = add(base64(file));
    packed.push([id, ...(sizes[file] || [])]);
    return id;
  }
  function picture(add, file) {
    if (sizes[file]) return sheet(add, file);
    const type = file.endsWith(".jpg") ? "jpeg" : "webp";
    const id = add("data:image/" + type + ";base64," + base64(file));
    plan.push([id, file === "art/53.webp" ? null : !file.startsWith("bake/")]);
    return id;
  }
  const catalog = JSON.parse(read("art/catalog.json"));
  const gallery = group("daylight", (add) =>
    catalog.map((file) => (file.startsWith("bake/outdoor/") ? picture(add, file) : null))
  );
  const near = group("post", (add) => {
    const scene = (name) => add(base64("geometry/" + name + ".zst"));
    const main = scene("main");
    for (const name of ["post", "traveller"]) raw[name] = sheet(add, "geometry/" + name + ".zst");
    return { main, shore: scene("shore"), fine: scene("fine"), sides: scene("sides") };
  });
  const cats = ["dense", "regular"].map((name) =>
    group(name, (add) => [links[name], add(base64("geometry/cat/" + name + ".zst"))])
  );
  group("bay", (add) => {
    catalog.forEach((file, i) => (gallery[i] ??= picture(add, file)));
  });
  const routes = group("routes", (add) => {
    const pack = (dir, ext = ".zst") => files("geometry/" + dir, ext, (f) => add(base64(f)));
    return [Object.values(pack("horizon")), { ...pack("remote", ".gz"), ...pack("floors") }];
  });
  const entry = folder + "/world.js";
  const script = `const studio=${studio},programCatalog=${studio ? "null" : json(base64("bake/programs.gz"))};\n${world}`;
  if (!single) write(entry, script);
  const filesToLoad = [...links.daylight, entry, ...links.post, ...links.bay];
  const tags = filesToLoad.map(
    (url, i) =>
      `<script src="${url}" fetchpriority="${i < 16 ? "high" : "auto"}" onerror="failure({asset:this.src})" onload="stage(++loaded*.32/${filesToLoad.length})"></script>`
  );
  const loader = `/*${notices}*/
    const decoderWasm="${gzipSync(wasm).toString("base64")}"
    const packages=${json(raw)},gallery=${json(gallery)}
    const [catFiles,catId]=${json(cats)}[innerWidth>=800&&navigator.hardwareConcurrency>=6?0:1]
    const presswork=kit.start(${json(near)},load(catFiles).then(()=>packet(catId)),${json(plan)},${json(packed)})
    const distant=${json(routes)},routes=${json(links.routes)}
  `;
  fs.writeFileSync(
    out,
    read("index.html")
      .replace("/*KIT*/", () => kit)
      .replace(
        "/*APP*/",
        () =>
          loader +
          "</script>" +
          (single ? embedded.join("") + "<script>" + script : tags.join("") + "<script>")
      )
  );
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
