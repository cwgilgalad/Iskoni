// Builds public/fonts and src/styles/fonts.css from fonts.json. Run it by hand when a pin changes:
//   npm run data && NODE_USE_ENV_PROXY=1 npm run fonts
// It downloads each pinned file into .cache/fonts, checks its sha256, and subsets each Slavonic font
// to the letters and marks the data and our content (../content) use, plus printable ASCII; a font pinned with a
// unicodeRange is subset to every code point in that range instead. Its output is committed, so builds
// need no network. Gentium Plus is copied unchanged from its npm package.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";
import { codePoints, contentCodePoints } from "./codepoints.mjs";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(APP, ".cache/fonts");
const OUT = join(APP, "public/fonts");
const DATA = join(APP, "public/data");
const CONTENT = join(APP, "../content");

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function pinned({ url, sha256: want }) {
  const cached = join(CACHE, want);
  if (existsSync(cached)) {
    const bytes = readFileSync(cached);
    if (sha256(bytes) === want) return bytes;
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const got = sha256(bytes);
  if (got !== want) throw new Error(`${url}: sha256 ${got}, pinned ${want}`);
  writeFileSync(cached, bytes);
  return bytes;
}

/** Whether an OFL text reserves a font name; it does so in the copyright notice above the license. */
export function reservedFontName(ofl) {
  const notice = ofl.split("This Font Software is licensed")[0];
  return /Reserved Font Names?\b/i.test(notice);
}

/** The code points of a CSS unicode-range, such as "U+2C00-2C5F, U+1E000-1E02F". */
function* inRange(range) {
  for (const part of range.split(",")) {
    const [lo, hi] = part.trim().replace(/^U\+/i, "").split("-");
    for (let cp = parseInt(lo, 16); cp <= parseInt(hi ?? lo, 16); cp++) yield cp;
  }
}

const ASCII = Array.from({ length: 0x7f - 0x20 }, (_, i) => String.fromCharCode(0x20 + i)).join("");
const DOTTED_CIRCLE = "◌"; // what a mark shown on its own sits on

function face(family, file, { style = "normal", weight = 400, range } = {}) {
  return [
    "@font-face {",
    `  font-family: "${family}";`,
    `  font-style: ${style};`,
    `  font-weight: ${weight};`,
    "  font-display: swap;",
    `  src: url("/fonts/${file}") format("woff2");`,
    ...(range ? [`  unicode-range: ${range};`] : []),
    "}",
  ].join("\n");
}

async function main() {
  if (!existsSync(join(DATA, "catalog.json"))) {
    console.error("fonts: public/data is missing; run `npm run data` first");
    process.exit(1);
  }
  const pins = JSON.parse(readFileSync(join(APP, "fonts.json"), "utf8"));
  mkdirSync(CACHE, { recursive: true });
  mkdirSync(OUT, { recursive: true });
  const uses = codePoints(DATA);
  const { slavonic } = contentCodePoints(CONTENT);
  const css = [
    "/* Written by scripts/fonts.mjs from fonts.json. Each font's license is beside it in /fonts. */",
  ];

  for (const font of pins.fonts) {
    const license = (await pinned(font.license)).toString("utf8");
    if (reservedFontName(license)) {
      throw new Error(`${font.file}: its license reserves a font name, so it may not be subset; ship it unchanged`);
    }
    const letters = new Set(font.unicodeRange ? [] : ASCII + DOTTED_CIRCLE);
    for (const role of font.roles) for (const cp of uses[role]?.keys() ?? []) letters.add(String.fromCodePoint(cp));
    if (font.roles.some((role) => role === "old" || role === "today")) {
      for (const cp of slavonic.keys()) letters.add(String.fromCodePoint(cp));
    }
    if (font.unicodeRange) for (const cp of inRange(font.unicodeRange)) letters.add(String.fromCodePoint(cp));
    const woff2 = await subsetFont(await pinned(font), [...letters].join(""), {
      targetFormat: "woff2",
      ...(font.axes ? { variationAxes: font.axes } : {}),
    });
    writeFileSync(join(OUT, `${font.file}.woff2`), woff2);
    writeFileSync(join(OUT, `${font.file}-OFL.txt`), license);
    css.push(face(font.family, `${font.file}.woff2`, { range: font.unicodeRange }));
    console.log(`fonts: ${font.family} (${font.file}) ${letters.size} characters, ${Math.round(woff2.length / 1024)} KB`);
  }

  const g = pins.gentium;
  const pkg = join(APP, "node_modules", g.package);
  const ranges = JSON.parse(readFileSync(join(pkg, "unicode.json"), "utf8"));
  copyFileSync(join(pkg, "LICENSE"), join(OUT, "GentiumPlus-OFL.txt"));
  for (const { weight, style } of g.styles) {
    for (const subset of g.subsets) {
      const file = `GentiumPlus-${subset}-${weight}-${style}.woff2`;
      copyFileSync(join(pkg, "files", `gentium-plus-${subset}-${weight}-${style}.woff2`), join(OUT, file));
      css.push(face(g.family, file, { style, weight, range: ranges[subset] }));
    }
  }

  css.push(
    [
      ":root {",
      '  --font-old: "Iskoni Old", "Iskoni Plain", "Iskoni Glagolitic", serif;',
      '  --font-today: "Iskoni Today", "Iskoni Plain", "Iskoni Glagolitic", serif;',
      '  --font-plain: "Iskoni Plain", "Iskoni Glagolitic", serif;',
      "}",
    ].join("\n"),
  );
  writeFileSync(join(APP, "src/styles/fonts.css"), `${css.join("\n\n")}\n`);
  console.log("fonts: wrote public/fonts and src/styles/fonts.css");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
