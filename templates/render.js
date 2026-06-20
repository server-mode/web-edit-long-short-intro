// Render HTML scenes to PNG(s) with puppeteer.
//   node capture.js shot   <html> <out.png> <W> <H>            (transparent screenshot)
//   node capture.js frames <html> <outDir>  <W> <H> <FPS> <DUR> (calls window.seek(t) per frame)
const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");

(async () => {
  const mode = process.argv[2];
  const htmlPath = path.resolve(process.argv[3]);
  const browser = await puppeteer.launch({ headless: "new", args: ["--no-sandbox", "--force-color-profile=srgb"] });
  const page = await browser.newPage();

  if (mode === "shot") {
    const out = path.resolve(process.argv[4]);
    const W = +process.argv[5], H = +process.argv[6];
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 2 });
    await page.goto("file://" + htmlPath, { waitUntil: "networkidle0" });
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: out, omitBackground: true });
    console.log("SHOT", out);
  } else if (mode === "frames") {
    const outDir = path.resolve(process.argv[4]);
    const W = +process.argv[5], H = +process.argv[6], FPS = +process.argv[7], DUR = +process.argv[8];
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    await page.goto("file://" + htmlPath, { waitUntil: "networkidle0" });
    fs.mkdirSync(outDir, { recursive: true });
    const n = Math.round(FPS * DUR);
    for (let i = 0; i < n; i++) {
      const t = i / FPS;
      await page.evaluate((tt) => window.seek && window.seek(tt), t);
      await page.screenshot({ path: path.join(outDir, `f_${String(i).padStart(4, "0")}.png`) });
    }
    console.log("FRAMES", n, "->", outDir);
  }
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
