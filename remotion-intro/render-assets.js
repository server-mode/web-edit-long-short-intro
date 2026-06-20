// Render transparent PNG icon assets from inline SVG via puppeteer.
const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");

const ICONS = {
  boat: `
  <svg width="480" height="480" viewBox="0 0 480 480" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="hull" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ff8a5c"/><stop offset="1" stop-color="#e8401c"/>
      </linearGradient>
      <linearGradient id="cab" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe3ff"/>
      </linearGradient>
      <linearGradient id="sea" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#3fd8ff"/><stop offset="1" stop-color="#1e7fd8"/>
      </linearGradient>
      <filter id="sh" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000" flood-opacity="0.35"/>
      </filter>
    </defs>
    <g filter="url(#sh)">
      <path d="M40 300 L440 300 L390 370 Q380 385 355 385 L125 385 Q100 385 90 370 Z" fill="url(#hull)"/>
      <rect x="150" y="210" width="180" height="95" rx="16" fill="url(#cab)"/>
      <rect x="170" y="232" width="50" height="40" rx="8" fill="#1e7fd8"/>
      <rect x="240" y="232" width="50" height="40" rx="8" fill="#1e7fd8"/>
      <rect x="320" y="160" width="10" height="80" rx="5" fill="#e8401c"/>
      <path d="M330 162 L398 180 L330 198 Z" fill="#ffc83d"/>
    </g>
    <path d="M20 408 Q60 388 100 408 T180 408 T260 408 T340 408 T420 408 T500 408" stroke="url(#sea)" stroke-width="18" fill="none" stroke-linecap="round" opacity="0.95"/>
    <path d="M0 444 Q40 426 80 444 T160 444 T240 444 T320 444 T400 444 T480 444" stroke="url(#sea)" stroke-width="12" fill="none" stroke-linecap="round" opacity="0.55"/>
  </svg>`,
  clock: `
  <svg width="480" height="480" viewBox="0 0 480 480" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bell" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffd24d"/><stop offset="1" stop-color="#e8930c"/>
      </linearGradient>
      <radialGradient id="face" cx="0.5" cy="0.4" r="0.8">
        <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe9f7"/>
      </radialGradient>
      <filter id="sh2" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000" flood-opacity="0.35"/>
      </filter>
    </defs>
    <g filter="url(#sh2)">
      <circle cx="150" cy="105" r="52" fill="url(#bell)"/>
      <circle cx="330" cy="105" r="52" fill="url(#bell)"/>
      <circle cx="240" cy="250" r="160" fill="#ff5d8f"/>
      <circle cx="240" cy="250" r="128" fill="url(#face)"/>
      <rect x="232" y="150" width="16" height="105" rx="8" fill="#1b2a4a" transform="rotate(18 240 250)"/>
      <rect x="232" y="170" width="16" height="120" rx="8" fill="#e8401c" transform="rotate(115 240 250)"/>
      <circle cx="240" cy="250" r="16" fill="#1b2a4a"/>
      <rect x="110" y="395" width="34" height="16" rx="8" fill="#1b2a4a" transform="rotate(35 127 403)"/>
      <rect x="336" y="395" width="34" height="16" rx="8" fill="#1b2a4a" transform="rotate(-35 353 403)"/>
    </g>
  </svg>`,
  target: `
  <svg width="480" height="480" viewBox="0 0 480 480" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="sh3" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000" flood-opacity="0.35"/>
      </filter>
    </defs>
    <g filter="url(#sh3)">
      <circle cx="240" cy="250" r="180" fill="#ff5d8f"/>
      <circle cx="240" cy="250" r="140" fill="#ffffff"/>
      <circle cx="240" cy="250" r="100" fill="#ff5d8f"/>
      <circle cx="240" cy="250" r="60" fill="#ffffff"/>
      <circle cx="240" cy="250" r="26" fill="#e8401c"/>
      <path d="M240 250 L380 110" stroke="#1b2a4a" stroke-width="18" stroke-linecap="round"/>
      <path d="M380 110 L342 118 M380 110 L372 148" stroke="#1b2a4a" stroke-width="18" stroke-linecap="round"/>
      <path d="M360 64 L396 94 L440 88 L420 130 L380 110 Z" fill="#ffc83d"/>
    </g>
  </svg>`,
  book: `
  <svg width="480" height="480" viewBox="0 0 480 480" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="b1" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#4cc2ff"/><stop offset="1" stop-color="#1e7fd8"/>
      </linearGradient>
      <linearGradient id="b2" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#ffd24d"/><stop offset="1" stop-color="#e8930c"/>
      </linearGradient>
      <linearGradient id="b3" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#ff8aa8"/><stop offset="1" stop-color="#e23b6a"/>
      </linearGradient>
      <filter id="sh4" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000" flood-opacity="0.35"/>
      </filter>
    </defs>
    <g filter="url(#sh4)">
      <rect x="70" y="300" width="340" height="70" rx="12" fill="url(#b1)"/>
      <rect x="100" y="222" width="300" height="66" rx="12" fill="url(#b2)" transform="rotate(-4 250 255)"/>
      <rect x="90" y="142" width="310" height="66" rx="12" fill="url(#b3)" transform="rotate(3 245 175)"/>
      <rect x="84" y="312" width="22" height="46" rx="6" fill="#ffffff" opacity="0.85"/>
      <rect x="118" y="236" width="22" height="42" rx="6" fill="#ffffff" opacity="0.85" transform="rotate(-4 129 257)"/>
      <rect x="106" y="156" width="22" height="42" rx="6" fill="#ffffff" opacity="0.85" transform="rotate(3 117 177)"/>
    </g>
  </svg>`,
  trophy: `
  <svg width="480" height="480" viewBox="0 0 480 480" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffe79a"/><stop offset="0.55" stop-color="#ffc83d"/><stop offset="1" stop-color="#d97d06"/>
      </linearGradient>
      <filter id="sh5" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000" flood-opacity="0.38"/>
      </filter>
    </defs>
    <g filter="url(#sh5)">
      <path d="M150 90 H330 V200 Q330 285 240 300 Q150 285 150 200 Z" fill="url(#gold)"/>
      <path d="M150 110 H92 Q88 190 165 215 L150 180 Z" fill="url(#gold)"/>
      <path d="M330 110 H388 Q392 190 315 215 L330 180 Z" fill="url(#gold)"/>
      <rect x="218" y="295" width="44" height="50" fill="url(#gold)"/>
      <rect x="170" y="345" width="140" height="34" rx="8" fill="#1b2a4a"/>
      <rect x="152" y="379" width="176" height="26" rx="8" fill="url(#gold)"/>
      <text x="240" y="195" text-anchor="middle" font-family="Arial" font-weight="900" font-size="92" fill="#9a5a00">1</text>
    </g>
  </svg>`,
  fire: `
  <svg width="480" height="480" viewBox="0 0 480 480" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="f1" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffc83d"/><stop offset="0.5" stop-color="#ff7a2e"/><stop offset="1" stop-color="#e8401c"/>
      </linearGradient>
      <linearGradient id="f2" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff3c8"/><stop offset="1" stop-color="#ffc83d"/>
      </linearGradient>
      <filter id="sh6" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000" flood-opacity="0.35"/>
      </filter>
    </defs>
    <g filter="url(#sh6)">
      <path d="M240 40 Q300 130 250 185 Q330 165 330 260 Q330 360 240 400 Q150 360 150 260 Q150 200 195 160 Q175 110 240 40 Z" fill="url(#f1)"/>
      <path d="M240 190 Q280 250 252 292 Q300 282 295 330 Q288 378 240 392 Q192 378 185 330 Q180 282 228 292 Q200 250 240 190 Z" fill="url(#f2)"/>
    </g>
  </svg>`,
};

(async () => {
  const outDir = path.resolve("public/assets");
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await puppeteer.launch({ headless: "new", args: ["--no-sandbox", "--force-color-profile=srgb"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 480, height: 480, deviceScaleFactor: 1 });
  for (const [name, svg] of Object.entries(ICONS)) {
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await page.screenshot({ path: path.join(outDir, `${name}.png`), omitBackground: true });
    console.log("ASSET", name);
  }
  await browser.close();
  console.log("ASSETS_DONE");
})().catch((e) => { console.error(e); process.exit(1); });
