// Gives the built site its service worker, after astro build:
// 1. dist/data-files.json lists every data file with its size and the start of its SHA-256: the
//    offline panel's sizes, and how the service worker tells which kept files an update changed.
// 2. src/sw.ts is bundled into dist/sw.js, with the list of the app's own files to keep when it
//    installs (PRECACHE). No other data file, and no download, is kept until it is fetched.
// 3. licenses.txt gains the license notices of the packages bundled into sw.js (scripts/notices.mjs).
// Usage: node scripts/sw.mjs [DIST]   (default dist)
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { addNotices, packageDir } from "./notices.mjs";

/** The app's own files, kept when the service worker installs, as patterns under dist/. */
export const PRECACHE = [
  "**/*.html",
  "_astro/**/*",
  "fonts/*.woff2",
  "icons/*.png",
  "boot.js",
  "manifest.webmanifest",
  "version.json",
  "data-files.json",
  "data/catalog.json",
  "data/treebank/lexicon.json",
  "data/treebank/greek-lexicon.json",
  "data/treebank/course.json",
  "content/**/*",
];

/** Every file under `dir`, in path order, with its size and the first 16 hex digits of its SHA-256. */
export function dataFiles(dir) {
  const out = [];
  const walk = (at) => {
    for (const name of readdirSync(at)) {
      const path = join(at, name);
      if (statSync(path).isDirectory()) walk(path);
      else out.push(relative(dir, path).split(sep).join("/"));
    }
  };
  walk(dir);
  return out.sort().map((path) => {
    const bytes = readFileSync(join(dir, path));
    return { path, size: bytes.length, hash: createHash("sha256").update(bytes).digest("hex").slice(0, 16) };
  });
}

async function main(dist) {
  const app = resolve(fileURLToPath(import.meta.url), "../..");
  const files = dataFiles(join(dist, "data"));
  writeFileSync(join(dist, "data-files.json"), JSON.stringify(files));
  const { build } = await import("esbuild");
  const { injectManifest } = await import("workbox-build");
  const tmp = mkdtempSync(join(tmpdir(), "iskoni-sw-"));
  try {
    const { metafile } = await build({
      absWorkingDir: app,
      entryPoints: [join(app, "src/sw.ts")],
      outfile: join(tmp, "sw.js"),
      bundle: true,
      format: "iife",
      target: "es2020",
      minify: true,
      define: { "process.env.NODE_ENV": '"production"' },
      banner: { js: "/*! Iskoni's service worker (GPL-3.0). It includes Workbox, Copyright 2018 Google LLC, MIT License: https://github.com/GoogleChrome/workbox */" },
      logLevel: "warning",
      metafile: true,
    });
    addNotices(join(dist, "licenses.txt"), Object.keys(metafile.inputs).map((input) => packageDir(input, app)).filter(Boolean));
    const { count, size, warnings } = await injectManifest({
      swSrc: join(tmp, "sw.js"),
      swDest: join(dist, "sw.js"),
      globDirectory: dist,
      globPatterns: PRECACHE,
      // Astro's file names already change with their contents
      dontCacheBustURLsMatching: /^_astro\//,
      maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
    });
    for (const warning of warnings) console.warn(`sw: ${warning}`);
    console.log(`sw: the app keeps ${count} files of its own (${(size / 1e6).toFixed(1)} MB); data-files.json lists ${files.length}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const app = resolve(fileURLToPath(import.meta.url), "../..");
  await main(resolve(process.argv[2] ?? join(app, "dist")));
}
