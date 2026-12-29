const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");

// Both the shader recording and the acceptance tests play the actual offline file.
exports.play = async function (file, visit, profiles) {
  if (!file) throw Error("Provide the path to the game HTML");
  const browser = await chromium.launch({ channel: "chrome", args: ["--mute-audio"] });
  const results = [];
  try {
    for (const options of profiles || [{ viewport: { width: 1280, height: 800 } }]) {
      const page = await browser.newPage({ ...options, offline: true });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      const press = (k) => page.keyboard.press(k);
      const status = (text) =>
        page.waitForFunction((t) => document.getElementById("plus").textContent === t, text);
      const outside = () => page.waitForFunction(() => !document.getElementById("mini").hidden);
      const through = async () => {
        await press("Space");
        await status("翻窗");
        await press("Space");
        await outside();
      };
      const open = () => page.goto(pathToFileURL(file).href, { timeout: 180000 });
      results.push(await visit({ page, open, press, status, outside, through, mobile: options.isMobile }));
      if (errors.length) throw Error(errors.join("\n"));
      await page.context().close();
    }
    return results;
  } finally {
    await browser.close();
  }
};
