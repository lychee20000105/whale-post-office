T.ShaderChunk.normal_fragment_maps = T.ShaderChunk.normal_fragment_maps.replace(
  "mapN.xy *= normalScale;",
  `
  #ifdef OAK_NORMAL
    mapN.xy+=vec2(.059,-.012);
  #endif
  #ifdef LEATHER_NORMAL
    mapN.x+=.051;
  #endif
  mapN.xy *= normalScale;`
);
const fixedStep = DEV && window.__fixed,
  inspecting = DEV && window.__test;
const element = (tag) => document.createElement(tag);
function choices(parent, items, fn) {
  return items.map((x, i) => {
    const b = element("button");
    parent.append(b);
    assign(b, { onclick: () => fn(i), textContent: x });
    return b;
  });
}
const $ = (selector) => document.querySelector(selector),
  touchScreen = matchMedia("(pointer:coarse)");
var scene = new T.Scene(),
  camera = new T.PerspectiveCamera(42, 1, 0.04, 440);
var renderer = new T.WebGLRenderer({ powerPreference: "high-performance", antialias: false, alpha: false });
const floatOK = renderer.extensions.has("EXT_color_buffer_float");
renderer.debug.checkShaderErrors = DEV;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.domElement.id = "world";
document.body.prepend(renderer.domElement);
scene.fog = new T.FogExp2(13166070, 0.0071);
var hemi = new T.HemisphereLight(16774890, 14068362, 1.05),
  sun = new T.DirectionalLight(16769722, 4.1);
scene.add(hemi, sun, sun.target);
// daylight() sets the sun and its shadow frustum before the first render.
sun.castShadow = true;
var hi = innerWidth > 800 && navigator.hardwareConcurrency >= 6;
sun.shadow.mapSize.setScalar(hi ? 3072 : 2048);

const time = uniform(0),
  night = uniform(0),
  sunset = uniform(0),
  morning = uniform(0),
  fade = uniform(0);
var target = new T.WebGLRenderTarget(10, 10, {
  type: floatOK ? T.HalfFloatType : T.UnsignedByteType,
  depthTexture: new T.DepthTexture(10, 10, T.UnsignedIntType),
  samples: hi ? 4 : 2
});
const saturation = uniform(1),
  lens = createLens(),
  render = lens.draw;
function resize(scale = 1) {
  const w2 = innerWidth,
    h2 = innerHeight,
    r = min(2, devicePixelRatio, 2304 / max(w2, h2)) * scale;
  let W = round(w2 * r),
    H = round(h2 * r);
  renderer.setSize(W, H, false);
  target.setSize(W, H);
  lens.resize(W, H);
  camera.aspect = w2 / h2;
  camera.updateProjectionMatrix();
}
resize();
function drawTo(target, world = scene, view = camera) {
  renderer.setRenderTarget(target);
  renderer.render(world, view);
}
function group(x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  isles.world.add(g);
  return g;
}
// Query sampler limits before queueing GPU compilation.
renderer.capabilities.getMaxAnisotropy();
renderer.extensions.has("KHR_parallel_shader_compile");
if (studio) {
  window.programIndex = [];
  renderer.prelinked = (vertex, fragment) => {
    window.programIndex.push([vertex, fragment]);
  };
}
const programs = programCatalog && !fixedStep && primePrograms(renderer, hi);
async function picture(id) {
  const image = await presswork.take(id);
  if (programs) await programs.ready;
  return image;
}
function installImage(tex, image, upload = image.width >= 1024) {
  tex.image = image;
  if (image.oriented) tex.flipY = false;
  if (image.data && !image.depth) tex.isDataTexture = true;
  tex.needsUpdate = true;
  if (upload) renderer.initTexture(tex);
}
function resource(name) {
  const input = packages[name];
  return typeof input === "string" ? kit.unzip(input) : input;
}
