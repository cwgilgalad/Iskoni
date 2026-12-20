import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { expect, test } from "vitest";
import { firstVisit, LIMITS, sizes, verdict } from "../../scripts/budget.mjs";
import { tmpDir } from "./helpers";

const SCRIPT = fileURLToPath(new URL("../../scripts/budget.mjs", import.meta.url));

// A built site in miniature: the home page, what it loads, and what it doesn't
const site = (base: string) =>
  tmpDir({
    "index.html": [
      `<link rel="manifest" href="${base}manifest.webmanifest">`,
      `<link rel="icon" type="image/png" href="${base}icons/192.png">`,
      `<link rel="apple-touch-icon" href="${base}icons/apple-180.png">`,
      `<script src="${base}boot.js"></script>`,
      `<script type="module" src="${base}_astro/Base.js"></script>`,
      `<link rel="stylesheet" href="${base}_astro/site.css">`,
      `<astro-island uid="1" component-url="${base}_astro/Home.js" renderer-url="${base}_astro/client.js" props="{}"></astro-island>`,
    ].join("\n"),
    "_astro/Base.js": `import{a}from"./offline.js";a();`,
    "_astro/offline.js": `import{d}from"./data.js";export const a=()=>d;`,
    "_astro/data.js": "export const d=1;",
    "_astro/Home.js": `import{h}from"./preact.js";import"./side.js";export default h;`,
    "_astro/preact.js": "export const h=1;",
    "_astro/side.js": "",
    // loaded only when an island has signals
    "_astro/client.js": `import{h}from"./preact.js";const s=()=>import("./signals.js");`,
    "_astro/signals.js": "export const signal=1;",
    "_astro/Reader.js": "the reading screen's own code",
    "_astro/site.css": "body{color:#1d1b18}",
    "boot.js": "/* settings */",
    "manifest.webmanifest": "{}",
    "sw.js": "/* worker */",
    "icons/192.png": "png",
    "icons/apple-180.png": "png",
    "data/catalog.json": "{}",
    "data/treebank/old/MATT/6.json": "{}",
    "read/index.html": "<p>reader</p>",
    "fonts/Ponomar.woff2": "font",
    "downloads/treebank.zip": "zip",
  });

const HOME = [
  "_astro/Base.js",
  "_astro/Home.js",
  "_astro/client.js",
  "_astro/data.js",
  "_astro/offline.js",
  "_astro/preact.js",
  "_astro/side.js",
  "_astro/site.css",
  "boot.js",
  "data/catalog.json",
  "icons/192.png",
  "index.html",
  "manifest.webmanifest",
  "sw.js",
];

test("the first visit is the home page and what it loads, without fonts", () => {
  expect(firstVisit(site("/"), "/")).toEqual(HOME);
});

test("under a base path the first visit is the same files", () => {
  expect(firstVisit(site("/Iskoni/"), "/Iskoni/")).toEqual(HOME);
});

test("sizes are gzip -9, and everything offline leaves out the downloads", () => {
  const root = site("/");
  const gz = (rel: string) => gzipSync(readFileSync(join(root, rel)), { level: 9 }).length;
  const { first, offline } = sizes(root, "/");
  expect(first).toBe(HOME.reduce((n, rel) => n + gz(rel), 0));
  const all = [...HOME, "_astro/signals.js", "_astro/Reader.js", "icons/apple-180.png", "data/treebank/old/MATT/6.json", "read/index.html", "fonts/Ponomar.woff2"];
  expect(offline).toBe(all.reduce((n, rel) => n + gz(rel), 0));
});

test("each budget is a limit to stay under", () => {
  expect(LIMITS).toEqual({ first: 250_000, offline: 15_000_000 });
  expect(verdict({ first: 249_999, offline: 14_999_999 })).toEqual([]);
  expect(verdict({ first: 250_000, offline: 15_000_000 })).toEqual([
    "The first visit is 250,000 bytes compressed; it must be under 250,000.",
    "Everything offline is 15,000,000 bytes compressed; it must be under 15,000,000.",
  ]);
});

test("the script prints both sizes, and exits 1 past a budget", () => {
  const root = site("/");
  const ok = spawnSync(process.execPath, [SCRIPT, root], { encoding: "utf8", env: { ...process.env, ISKONI_BASE: "/" } });
  expect(ok.status).toBe(0);
  expect(ok.stdout).toMatch(/^First visit: [\d,]+ bytes compressed \(limit 250,000\)/m);
  expect(ok.stdout).toMatch(/^Everything offline: [\d,]+ bytes compressed \(limit 15,000,000\)/m);
  // random bytes don't compress: a 260 KB script puts the first visit past its budget
  writeFileSync(join(root, "_astro/side.js"), randomBytes(260_000));
  const over = spawnSync(process.execPath, [SCRIPT, root], { encoding: "utf8", env: { ...process.env, ISKONI_BASE: "/" } });
  expect(over.status).toBe(1);
  expect(over.stderr).toMatch(/The first visit is [\d,]+ bytes compressed; it must be under 250,000\./);
});
