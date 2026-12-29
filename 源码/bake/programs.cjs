const fs = require("fs"),
  { gzipSync } = require("zlib");
// Index the lines and whole shaders once across both device profiles.
function pack(catalogs) {
  const lines = new Map(),
    shaders = new Map();
  function index(map, key) {
    if (!map.has(key)) map.set(key, map.size);
    return map.get(key);
  }
  const variants = catalogs.map((pairs) => pairs.map((pair) => pair.map((s) => index(shaders, s))));
  const sources = Array.from(shaders.keys(), (code) => code.split("\n").map((line) => index(lines, line)));
  return gzipSync(JSON.stringify([[...lines.keys()], sources, variants]), { level: 9 });
}
const { play } = require("./browser.cjs");
const { join } = require("node:path");
async function capture({ page, open, through, press, outside, mobile }) {
  await open();
  await page.locator("#boot").waitFor({ state: "hidden", timeout: 90000 });
  if (!(await page.evaluate(() => studio && !programCatalog)))
    throw Error("Build with CETUS_CATALOG=0 first");
  await through();
  await page.evaluate(async () => {
    for (let i = 0; i < 28; i++) await new Promise(requestAnimationFrame);
  });
  await press("r");
  await page.evaluate(() => document.getElementById("takeoff").click());
  await outside();
  await page.waitForTimeout(1800);
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await page.waitForTimeout(2500);
  const result = await page.evaluate(() => programIndex);
  if (!result.length) throw Error("No shaders captured");
  console.log(mobile ? "Portrait" : "Landscape", result.length);
  return result;
}
if (require.main === module) {
  play(process.argv[2], capture, [
    { viewport: { width: 1380, height: 856 } },
    { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
  ]).then((configs) => fs.writeFileSync(join(__dirname, "programs.gz"), pack(configs)));
}
