// Builds the copy of Iskoni that opens from its folder: unzip it, open index.html, and it works with
// no server, no install and no internet. A browser reading files from disk runs no module scripts,
// fetches no files and keeps no service worker, so this copy differs from the site in four ways:
// each page is a file (read.html), one classic script (app.js) brings each page's island to life,
// each JSON file is read from a script of the same name that hands its bytes, whole, to the page,
// and there is no service worker or web-app manifest. Everything else is the site's own build.
// Usage: node scripts/standalone.mjs   (run by `npm run standalone`; ISKONI_VERSION names the
// release, as in iskoni-v0.1.0; ISKONI_DATA names the data folder, as for check-licenses.mjs)
// Writes standalone/iskoni-<version>/ and standalone/iskoni-<version>.zip.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { zipSync } from "fflate";
import { findMixing } from "./check-licenses.mjs";
import { noticeText, packageDir } from "./notices.mjs";

/** The folder (and zip) a release's copy is named: iskoni-v0.1.0, or iskoni-preview with no release. */
export function folderName(version) {
  if (version === undefined) return "iskoni-preview";
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(version)) throw new Error(`standalone: ${JSON.stringify(version)} is no release name`);
  return `iskoni-${version}`;
}

/**
 * A JSON file as the script that carries it: the file's bytes, whole, handed to the page under the
 * script's path. An object literal reads a "__proto__" key otherwise than JSON does, so one is refused.
 */
export function dataScript(key, json) {
  if (/"__proto__"\s*:/.test(json)) throw new Error(`standalone: ${key} has a "__proto__" key`);
  return `__iskoniData(${JSON.stringify(key)},${json});\n`;
}

/** A built page without its module scripts and Astro's inline loaders, which a file can't run. */
export function withoutLoaders(html) {
  return html
    .replace(/<script type="module"[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<script>([\s\S]*?)<\/script>/g, (all, body) => (/astro/i.test(body) ? "" : all));
}

/**
 * A built page as the copy needs it: without the module scripts and Astro's inline loaders, which a
 * file can't run, with Astro's files reached from beside the page, and with app.js.
 */
export function pageHtml(html) {
  return withoutLoaders(html)
    .replaceAll('="/_astro/', '="_astro/')
    .replace("</head>", '<script src="app.js" defer></script></head>');
}

/** A style sheet in _astro/, its site paths ("/fonts/…") made relative to it. */
export function styleSheet(css) {
  return css.replace(/url\((["']?)\/(?!\/)/g, "url($1../");
}

/**
 * The build settings app.js is given: the app reads each through import.meta.env, which a script bundled for a page
 * opened as a file doesn't have. Drafts show only in a review build (PUBLIC_ISKONI_DRAFTS=1), as on the site.
 * `content` lists the files of our content the copy carries, by their paths under content/ (see carries()).
 */
export function appDefines(env, content = []) {
  return {
    "import.meta.env.PUBLIC_ISKONI_STANDALONE": '"1"',
    "import.meta.env.PUBLIC_ISKONI_DRAFTS": env.PUBLIC_ISKONI_DRAFTS === "1" ? '"1"' : '""',
    "import.meta.env.PUBLIC_ISKONI_SINGLE": env.PUBLIC_ISKONI_SINGLE === "1" ? '"1"' : '""',
    "import.meta.env.PUBLIC_ISKONI_CONTENT": JSON.stringify(JSON.stringify(content)),
    "import.meta.env.BASE_URL": '"/"',
    "import.meta.env.PROD": "true",
    "import.meta.env.DEV": "false",
    "process.env.NODE_ENV": '"production"',
  };
}

/** The README.txt of the folder called `name`. */
export const readme = (name) => `Iskoni: the oldest Slavonic manuscripts of the Gospels and the Psalter, with help on every word.

To read, open index.html in this folder with your web browser (double-click it). Everything is in
this folder: it needs no internet, no server and no install. Keep the folder whole, as the pages
read the files beside them.

The settings you choose are kept by your browser for this folder.

${name}, published by Varangian Forge. The app is free software (GPL-3.0): https://github.com/cwgilgalad/Iskoni
Its texts, data, typefaces and code each keep their own licenses: open sources.html, or read
licenses.txt and the license files in data/, content/ and fonts/.
Report a mistake: https://github.com/cwgilgalad/Iskoni/issues
`;

/** Every file under `root`, as sorted paths relative to it with "/" separators. */
export function files(root) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else out.push(relative(root, path).split(sep).join("/"));
    }
  };
  walk(root);
  return out.sort();
}

/** Turns the JSON files under `site/<dir>` into the scripts that carry them; data/catalog.json stays too, as Sources links it. */
function dataScripts(site, dir) {
  for (const rel of files(join(site, dir)).filter((r) => r.endsWith(".json"))) {
    const path = `${dir}/${rel}`;
    const key = path.replace(/\.json$/, ".js");
    writeFileSync(join(site, key), dataScript(key, readFileSync(join(site, path), "utf8")));
    if (path !== "data/catalog.json") rmSync(join(site, path));
  }
}

/** Files of `source` (under the copy's `dir`) that the copy lacks or holds otherwise than as their bytes or their data scripts. */
function notCopied(site, source, dir) {
  return files(source).filter((rel) => {
    const bytes = readFileSync(join(source, rel));
    const copy = join(site, dir, rel);
    if (!rel.endsWith(".json") || `${dir}/${rel}` === "data/catalog.json") return !existsSync(copy) || !readFileSync(copy).equals(bytes);
    const script = join(site, dir, rel.replace(/\.json$/, ".js"));
    return !existsSync(script) || readFileSync(script, "utf8") !== dataScript(`${dir}/${rel.replace(/\.json$/, ".js")}`, bytes.toString("utf8"));
  });
}

/** One date for every file, so the same copy always makes the same zip (as in zips.mjs). */
const MTIME = new Date(2026, 0, 1);

async function main() {
  const app = resolve(fileURLToPath(import.meta.url), "../..");
  const name = folderName(process.env.ISKONI_VERSION || undefined);
  const out = join(app, "standalone");
  const site = join(out, name);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);

  // the site's own build, its pages as files, its links made by refs.ts for this copy
  process.env.PUBLIC_ISKONI_STANDALONE = "1";
  const { build: astro } = await import("astro");
  await astro({ root: app, outDir: site, base: "/", trailingSlash: "ignore", build: { format: "file" }, logLevel: "warn" });

  for (const rel of files(join(site, "_astro"))) {
    const path = join(site, "_astro", rel);
    if (rel.endsWith(".js")) rmSync(path);
    else if (rel.endsWith(".css")) writeFileSync(path, styleSheet(readFileSync(path, "utf8")));
  }
  for (const rel of files(site).filter((r) => !r.includes("/") && r.endsWith(".html"))) {
    const page = pageHtml(readFileSync(join(site, rel), "utf8"));
    if (/<script type="module"|="\/(?!\/)/.test(page)) throw new Error(`standalone: ${rel} still has a module script or a path from the site's root`);
    writeFileSync(join(site, rel), page);
  }
  dataScripts(site, "data");
  const content = files(join(site, "content")).filter((rel) => rel.endsWith(".json"));
  dataScripts(site, "content");
  writeFileSync(join(site, "version.js"), dataScript("version.js", readFileSync(join(site, "version.json"), "utf8")));
  for (const gone of ["version.json", "data-files.json", "manifest.webmanifest"]) rmSync(join(site, gone), { force: true });

  const { build: esbuild } = await import("esbuild");
  const { metafile } = await esbuild({
    absWorkingDir: app,
    entryPoints: [join(app, "src/standalone-app.tsx")],
    outfile: join(site, "app.js"),
    bundle: true,
    format: "iife",
    target: "es2020",
    minify: true,
    define: appDefines(process.env, content),
    banner: { js: "/*! Iskoni (GPL-3.0): https://github.com/cwgilgalad/Iskoni. It includes other projects' code, each under its own license: see licenses.txt. */" },
    logLevel: "warning",
    metafile: true,
  });
  // the only code this copy runs is app.js and boot.js (Iskoni's own), so the notices are app.js's
  const dirs = Object.keys(metafile.inputs).map((input) => packageDir(input, app)).filter(Boolean);
  writeFileSync(join(site, "licenses.txt"), noticeText([...new Set(dirs)], "in app.js"));
  writeFileSync(join(site, "README.txt"), readme(name));

  const data = resolve(app, process.env.ISKONI_DATA ?? "../build/data");
  const problems = [
    ...findMixing(site).map((rel) => `${rel} carries data`),
    ...notCopied(site, data, "data").map((rel) => `data/${rel} is not copied exactly`),
    ...notCopied(site, resolve(app, "../content"), "content").map((rel) => `content/${rel} is not copied exactly`),
  ];
  if (problems.length) throw new Error(`standalone:\n${problems.join("\n")}`);

  const entries = {};
  for (const rel of files(site)) entries[`${name}/${rel}`] = [readFileSync(join(site, rel)), { mtime: MTIME }];
  const zip = zipSync(entries, { level: 9 });
  writeFileSync(join(out, `${name}.zip`), zip);
  console.log(`standalone: ${Object.keys(entries).length} files in standalone/${name}/, zipped to standalone/${name}.zip (${(zip.length / 1e6).toFixed(1)} MB)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
