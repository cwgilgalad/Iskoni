// Builds the copy of Iskoni that is one HTML file: download it, double-click it, and it works with no
// server, no install and no internet. It is the folder copy (scripts/standalone.mjs) packed whole:
// every page is a <template>, every style sheet a <style> with its fonts inside, every JSON and
// license file a script that holds the file's bytes, gzipped and in base64, and app.js and boot.js
// are inline. At run time app.js shows the page the address asks for ("?page=read&c=MATT.6"),
// and reads each file from its part, so each link is a query on the file itself.
// Usage: node scripts/single.mjs   (run by `npm run single`; ISKONI_VERSION names the release, as in
// iskoni-v0.1.0.html; ISKONI_DATA names the data folder, as for check-licenses.mjs)
// Writes single/iskoni-<version>.html (single/iskoni-preview.html with no release).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gunzipSync, gzipSync } from "fflate";
import { findMixing } from "./check-licenses.mjs";
import { noticeText, packageDir } from "./notices.mjs";
import { appDefines, files, folderName, withoutLoaders } from "./standalone.mjs";

/** GitHub warns about a file past this size. */
const LIMIT = 50e6;

/** The file a release's copy is: iskoni-v0.1.0.html, or iskoni-preview.html with no release. */
export function singleName(version) {
  return `${folderName(version)}.html`;
}

/** An attribute's value, escaped for double quotes. */
const attr = (text) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

/**
 * A file as the part that carries it: the base64 of the gzip of its exact bytes, under its path.
 * The same bytes pack the same each time (the gzip header holds no date).
 */
export function filePart(path, bytes) {
  if (!/^[^\s"<>&\u0000-\u001f]+$/u.test(path)) throw new Error(`single: ${JSON.stringify(path)} is no path to carry`);
  const packed = gzipSync(bytes, { level: 9, mtime: 0 });
  return `<script type="text/x-iskoni-file" data-path="${path}">${Buffer.from(packed).toString("base64")}</script>`;
}

/** The files a document carries, by path, as their exact bytes. */
export function fileParts(html) {
  const out = new Map();
  for (const [, path, base64] of html.matchAll(/<script type="text\/x-iskoni-file" data-path="([^"]*)">([^<]*)<\/script>/g)) {
    out.set(path, Buffer.from(gunzipSync(Buffer.from(base64, "base64"))));
  }
  return out;
}

/**
 * A built page cut into what the file needs of it: its name, its title, the style sheets it links
 * (by file name) and the inside of its body, without the scripts the file doesn't run (boot.js,
 * app.js, the module loader and Astro's inline scripts). Any other script is refused.
 */
export function pageParts(html, name) {
  const stripped = withoutLoaders(html).replace(/<script src="(?:boot|app)\.js"[^>]*><\/script>/g, "");
  if (/<script/i.test(stripped)) throw new Error(`single: ${name} has a script besides boot.js and app.js`);
  // the module loader's own files, which app.js stands in for, are named by each island
  const island = stripped.replace(/ (?:component|renderer)-url="\/_astro\/[^"]*"/g, "");
  const title = /<title>([\s\S]*?)<\/title>/.exec(stripped)?.[1];
  const body = /<body[^>]*>([\s\S]*)<\/body>/.exec(island)?.[1];
  if (title === undefined || body === undefined) throw new Error(`single: ${name} has no title or no body`);
  const css = [...stripped.matchAll(/<link rel="stylesheet" href="\/_astro\/([^"]+\.css)">/g)].map((m) => m[1]);
  return { name, title, css, body };
}

/** A page as the template that holds it. */
export function pageTemplate(page) {
  return `<template data-page="${page.name}" data-title="${attr(page.title)}" data-css="${page.css.join(" ")}">${page.body}</template>`;
}

/** A style sheet with each font it names ("/fonts/X.woff2") as a data URL, which a file opened from disk may read. Any other root path is refused. */
export function inlineFonts(css, readFont) {
  const out = css.replace(/url\((["']?)\/fonts\/([A-Za-z0-9._-]+\.woff2)\1\)/g, (_, quote, name) => `url(${quote}data:font/woff2;base64,${Buffer.from(readFont(name)).toString("base64")}${quote})`);
  const left = /url\((["']?)\/(?!\/)[^)]*\)/.exec(out);
  if (left) throw new Error(`single: a style sheet reaches ${left[0]}, which the file doesn't hold`);
  return out;
}

/** Code for a <script>, with what would end it or open a comment written another way (valid in a string or a regular expression). */
const script = (code) => code.replaceAll("</script", "<\\/script").replaceAll("<!--", "<\\!--");

/** A style sheet for a <style>: refuses what would end it. */
function style(css, file) {
  if (/<\/style/i.test(css)) throw new Error(`single: ${file} holds a closing tag`);
  return css;
}

const COMMENT = `<!--
Iskoni: the oldest Slavonic manuscripts of the Gospels and the Psalter, with help on every word.

This is the whole of Iskoni in one file. To use it, open it with your web browser (double-click it).
It needs no internet, no server and no install. Each link on a page reloads this file.

The file holds separate parts, each kept whole with its own license text:
  - the app (this file's pages and its script): GPL-3.0, https://github.com/cwgilgalad/Iskoni
  - data/treebank: CC BY-NC-SA 4.0
  - data/ponomar: GPL-3.0
  - data/public: public domain
  - content (our course and grammar): CC BY-SA 4.0
  - the typefaces: SIL Open Font License 1.1
  - the notices of other projects' code that the app includes: licenses.txt
Each part's license is one of the <script type="text/x-iskoni-file"> parts below, under its path
(data/treebank/LICENSE.txt, ...), and is shown on the Sources and licenses page. A part holds a file's
bytes, gzipped and in base64.
-->`;

/** Every JSON file and notice the file carries, by path: the paths under `work` that pages read or link. */
function carried(work) {
  const json = ["data", "content"].flatMap((dir) => files(join(work, dir)).filter((rel) => rel.endsWith(".json")).map((rel) => `${dir}/${rel}`));
  const notices = [
    ...files(join(work, "data")).filter((rel) => /^[a-z]+\/(?:LICENSE|README)\.txt$/.test(rel)).map((rel) => `data/${rel}`),
    "content/LICENSE.txt",
    ...files(join(work, "fonts")).filter((rel) => /-OFL\.txt$/.test(rel)).map((rel) => `fonts/${rel}`),
    "licenses.txt",
  ];
  return [...json, "version.json", ...notices].sort();
}

/** Files of `source` (under `dir` in the file) that the file lacks or doesn't hold as exactly its bytes. */
export function notEmbedded(parts, source, dir) {
  return files(source).filter((rel) => {
    const held = parts.get(`${dir}/${rel}`);
    return !held || !held.equals(readFileSync(join(source, rel)));
  });
}

/**
 * What is wrong with the files the file embeds, by comparison with their sources, whatever their kind: each one
 * from data/, content/ or fonts/ must be its source's exact bytes (`roots` names the three source folders), and each
 * file of data/ or content/ that a page links (`linked`) must be embedded. version.json and licenses.txt are made
 * by the build and have no source.
 */
export function notFaithful(parts, roots, linked) {
  const problems = [];
  for (const [path, bytes] of parts) {
    const [dir, ...rest] = path.split("/");
    if (!Object.hasOwn(roots, dir)) continue;
    const source = join(roots[dir], ...rest);
    if (!existsSync(source)) problems.push(`${path} has no source`);
    else if (!readFileSync(source).equals(bytes)) problems.push(`${path} is not its source's bytes`);
  }
  for (const path of linked) if (/^(?:data|content)\//.test(path) && !parts.has(path)) problems.push(`${path} is linked but not in the file`);
  return problems.sort();
}

/** The paths the pages link to the file page ("?page=file&f=…"), decoded. */
export function linkedFiles(bodies) {
  return [...new Set(bodies.flatMap((body) => [...body.matchAll(/href="\?page=file&(?:amp;)?f=([^"]*)"/g)].map((m) => decodeURIComponent(m[1]))))];
}

async function main() {
  const app = resolve(fileURLToPath(import.meta.url), "../..");
  const name = singleName(process.env.ISKONI_VERSION || undefined);
  const out = join(app, "single");
  const work = join(out, "work");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);

  // the site's own build, its pages as files, its links made by refs.ts for this copy
  process.env.PUBLIC_ISKONI_STANDALONE = "1";
  process.env.PUBLIC_ISKONI_SINGLE = "1";
  const { build: astro } = await import("astro");
  await astro({ root: app, outDir: work, base: "/", trailingSlash: "ignore", build: { format: "file" }, logLevel: "warn" });

  const content = files(join(work, "content")).filter((rel) => rel.endsWith(".json"));
  const { build: esbuild } = await import("esbuild");
  const { metafile } = await esbuild({
    absWorkingDir: app,
    entryPoints: [join(app, "src/standalone-app.tsx")],
    outfile: join(work, "app.js"),
    bundle: true,
    format: "iife",
    target: "es2020",
    minify: true,
    define: appDefines(process.env, content),
    banner: { js: "/*! Iskoni (GPL-3.0): https://github.com/cwgilgalad/Iskoni. It includes other projects' code, each under its own license: see licenses.txt. */" },
    logLevel: "warning",
    metafile: true,
  });
  const dirs = Object.keys(metafile.inputs).map((input) => packageDir(input, app)).filter(Boolean);
  writeFileSync(join(work, "licenses.txt"), noticeText([...new Set(dirs)], "in app.js"));

  const problems = [...findMixing(work).map((rel) => `${rel} carries data`)];
  const pages = files(work)
    .filter((rel) => !rel.includes("/") && rel.endsWith(".html"))
    .map((rel) => pageParts(readFileSync(join(work, rel), "utf8"), rel.replace(/\.html$/, "")));
  for (const page of pages) if (/="\/(?!\/)/.test(page.body)) problems.push(`${page.name} has a path from the site's root`);

  const sheets = [...new Set(pages.flatMap((page) => page.css))];
  const styles = sheets.map((file) => `<style data-css="${file}" media="not all">${style(inlineFonts(readFileSync(join(work, "_astro", file), "utf8"), (font) => readFileSync(join(work, "fonts", font))), file)}</style>`);
  const favicon = `data:image/png;base64,${readFileSync(join(work, "icons", "192.png")).toString("base64")}`;
  const paths = carried(work);
  const html = [
    "<!DOCTYPE html>",
    COMMENT,
    '<html lang="en">',
    `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Iskoni</title><link rel="icon" type="image/png" href="${favicon}"><script>${script(readFileSync(join(work, "boot.js"), "utf8"))}</script>`,
    ...styles,
    ...pages.map(pageTemplate),
    ...paths.map((path) => filePart(path, readFileSync(join(work, path)))),
    `</head><body><script>${script(readFileSync(join(work, "app.js"), "utf8"))}</script></body></html>`,
    "",
  ].join("\n");

  const parts = fileParts(html);
  const linked = linkedFiles(pages.map((page) => page.body));
  const data = resolve(app, process.env.ISKONI_DATA ?? "../build/data");
  problems.push(
    ...notEmbedded(parts, data, "data").filter((rel) => rel.endsWith(".json")).map((rel) => `data/${rel} is not in the file exactly`),
    ...notEmbedded(parts, resolve(app, "../content"), "content").filter((rel) => rel.endsWith(".json")).map((rel) => `content/${rel} is not in the file exactly`),
    ...notFaithful(parts, { data, content: resolve(app, "../content"), fonts: join(app, "public/fonts") }, linked),
  );
  const size = Buffer.byteLength(html);
  if (size >= LIMIT) problems.push(`the file is ${(size / 1e6).toFixed(1)} MB, past the ${LIMIT / 1e6} MB GitHub warns at`);
  if (problems.length) throw new Error(`single:\n${problems.join("\n")}`);

  writeFileSync(join(out, name), html);
  rmSync(work, { recursive: true, force: true });
  console.log(`single: ${pages.length} pages and ${parts.size} files in single/${name} (${(size / 1e6).toFixed(1)} MB)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
