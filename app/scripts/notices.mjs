// The site's licenses.txt: the license notices of other projects' code that the site includes. The
// MIT License, under which they all are, asks that its notice go with every copy, and minifying drops
// the comments that carry it. The Vite plugin `notices` writes the file for the packages whose code
// the pages' scripts bundle, and for Astro, whose island loader is written into every page;
// scripts/sw.mjs then adds those bundled into the service worker.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const HEAD = `Iskoni includes code from the projects below, in its pages and its service worker. Each is
under the license that follows its name. Iskoni itself is free software under the GNU General
Public License, version 3: https://github.com/cwgilgalad/Iskoni
`;

const MARK = "Package: ";
/** Where a license file goes on to list the licenses of code bundled into the package's own files (Vite's), which the site doesn't include. */
const BUNDLED = /\n#+ Licenses of bundled dependencies/;

/** The folder of the npm package a bundled module comes from, or undefined for the app's own code. Vite's helpers are Vite's. */
export function packageDir(id, root) {
  if (id.startsWith("\0vite/")) return join(root, "node_modules", "vite");
  const path = id.replace(/^\0/, "").replaceAll("\\", "/");
  const at = path.lastIndexOf("node_modules/");
  if (at < 0) return undefined;
  const [scope, name] = path.slice(at + "node_modules/".length).split("/");
  return resolve(root, path.slice(0, at), "node_modules", scope.startsWith("@") ? `${scope}/${name}` : scope);
}

/** A package's heading and the text of its license file. */
function section(dir) {
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  const file = readdirSync(dir).find((f) => /^licen[cs]e(\.(md|txt))?$/i.test(f));
  if (!file) throw new Error(`${pkg.name} has no license file`);
  const license = typeof pkg.license === "string" ? pkg.license : "license below";
  return [`${MARK}${pkg.name} ${pkg.version} (${license})`, readFileSync(join(dir, file), "utf8").split(BUNDLED)[0].trim()];
}

function render(sections) {
  const heads = [...sections.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return HEAD + heads.map((head) => `\n${head}\n\n${sections.get(head)}\n`).join("");
}

/** The notices file for the packages in `dirs`: each package once, in name order, with its license file in full. */
export function noticeText(dirs) {
  return render(new Map([...dirs].map(section)));
}

/** Adds the notices of the packages in `dirs` to the notices file `file`, keeping those it already gives. */
export function addNotices(file, dirs) {
  const sections = new Map();
  if (existsSync(file)) {
    for (const part of readFileSync(file, "utf8").split(new RegExp(`\n(?=${MARK})`)).slice(1)) {
      const head = part.slice(0, part.indexOf("\n"));
      sections.set(head, part.slice(head.length + 2).trimEnd());
    }
  }
  for (const [head, text] of [...dirs].map(section)) sections.set(head, text);
  writeFileSync(file, render(sections));
}

/**
 * The Vite plugin that writes licenses.txt into the built site, for the client build's packages and Astro's.
 * @param {string} root the app's folder
 * @returns {import("vite").Plugin}
 */
export function notices(root) {
  return {
    name: "iskoni-notices",
    apply: "build",
    generateBundle(_, bundle) {
      if (this.environment?.name !== "client") return;
      const dirs = new Set([join(root, "node_modules", "astro")]);
      for (const out of Object.values(bundle)) {
        if (out.type !== "chunk") continue;
        for (const id of out.moduleIds) {
          const dir = packageDir(id, root);
          if (dir) dirs.add(dir);
        }
      }
      this.emitFile({ type: "asset", fileName: "licenses.txt", source: noticeText(dirs) });
    },
  };
}
