// The site's licenses.txt: the license notices of other projects' code that the site includes. The
// MIT and Apache licenses, under which they are, ask that their notices go with every copy (Apache's
// with the package's NOTICE file), and minifying drops the comments that carry them. The Vite plugin
// `notices` writes the file for the packages whose code the pages' scripts bundle, and for Astro, whose
// island loader is written into every page; scripts/sw.mjs then adds those bundled into the service worker.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const SITE = "in its pages and its service worker";
const head = (where) => `Iskoni includes code from the projects below, ${where}. Each is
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

/** A package's heading, and the text of its license file, then of its NOTICE file if it has one. */
function section(dir) {
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  const files = readdirSync(dir);
  const file = files.find((f) => /^licen[cs]e(\.(md|txt))?$/i.test(f));
  if (!file) throw new Error(`${pkg.name} has no license file`);
  const license = typeof pkg.license === "string" ? pkg.license : "license below";
  const notice = files.find((f) => /^notice(\.(md|txt))?$/i.test(f));
  const text = readFileSync(join(dir, file), "utf8").split(BUNDLED)[0].trim();
  return [`${MARK}${pkg.name} ${pkg.version} (${license})`,
    notice ? `${text}\n\nNOTICE\n\n${readFileSync(join(dir, notice), "utf8").trim()}` : text];
}

function render(sections, where = SITE) {
  const heads = [...sections.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return head(where) + heads.map((head) => `\n${head}\n\n${sections.get(head)}\n`).join("");
}

/**
 * The notices file for the packages in `dirs`: each package once, in name order, with its license
 * file in full. `where` says where Iskoni includes them, as the site's file does by default.
 */
export function noticeText(dirs, where = SITE) {
  return render(new Map([...dirs].map(section)), where);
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
