// Renders the app's icons: И, the first letter of Искони, in Ponomar, red on paper. It is run by hand
// when the icons change (npm run icons), and the PNGs it writes to public/icons are committed.
// The letter is measured and centred by its own outline. A maskable icon may be cut to a circle as
// small as 80% of its width, so its letter is smaller.
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const app = resolve(fileURLToPath(import.meta.url), "../..");
const RED = "#a33a2a";
const PAPER = "#fbfaf7";
/** Each icon: its file, its width and height, and the letter's height as a share of that. */
const ICONS = [
  { file: "192.png", size: 192, letter: 0.58 },
  { file: "512.png", size: 512, letter: 0.58 },
  { file: "maskable-512.png", size: 512, letter: 0.46 },
  { file: "apple-180.png", size: 180, letter: 0.58 },
];

const font = readFileSync(join(app, "public/fonts/Ponomar.woff2")).toString("base64");
const out = join(app, "public/icons");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(`<style>@font-face { font-family: Ponomar; src: url(data:font/woff2;base64,${font}); }</style>`);
  for (const icon of ICONS) {
    const png = await page.evaluate(async ({ size, letter, red, paper }) => {
      await document.fonts.load("100px Ponomar", "И");
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const g = canvas.getContext("2d");
      g.fillStyle = paper;
      g.fillRect(0, 0, size, size);
      g.font = "100px Ponomar";
      const one = g.measureText("И");
      const px = (100 * size * letter) / (one.actualBoundingBoxAscent + one.actualBoundingBoxDescent);
      g.font = `${px}px Ponomar`;
      const m = g.measureText("И");
      const x = (size - (m.actualBoundingBoxLeft + m.actualBoundingBoxRight)) / 2 + m.actualBoundingBoxLeft;
      const y = (size - (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)) / 2 + m.actualBoundingBoxAscent;
      g.fillStyle = red;
      g.fillText("И", x, y);
      return canvas.toDataURL("image/png");
    }, { ...icon, red: RED, paper: PAPER });
    writeFileSync(join(out, icon.file), Buffer.from(png.split(",")[1], "base64"));
    console.log(`icons: ${icon.file}`);
  }
} finally {
  await browser.close();
}
