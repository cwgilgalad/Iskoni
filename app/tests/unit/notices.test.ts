import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { addNotices, noticeText, packageDir } from "../../scripts/notices.mjs";

const APP = fileURLToPath(new URL("../../", import.meta.url));
const NM = join(APP, "node_modules");
const version = (name: string) => JSON.parse(readFileSync(join(NM, name, "package.json"), "utf8")).version as string;

test("a bundled module's package is found from its path; the app's own code has none", () => {
  expect(packageDir(`${NM}/preact/hooks/dist/hooks.mjs`, APP)).toBe(join(NM, "preact"));
  expect(packageDir(`${NM}/@preact/signals-core/dist/signals-core.module.js`, APP)).toBe(join(NM, "@preact/signals-core"));
  // a package inside another's node_modules is that inner package
  expect(packageDir("/x/node_modules/a/node_modules/@b/c/index.js", APP)).toBe(resolve("/x/node_modules/a/node_modules/@b/c"));
  // esbuild names its inputs relative to the app
  expect(packageDir("node_modules/workbox-core/_version.js", APP)).toBe(join(NM, "workbox-core"));
  // Vite's helpers are Vite's code
  expect(packageDir("\0vite/preload-helper.js", APP)).toBe(join(NM, "vite"));
  expect(packageDir(join(APP, "src/islands/Word.tsx"), APP)).toBeUndefined();
  expect(packageDir("\0virtual:astro:renderers", APP)).toBeUndefined();
});

test("the notices give each package's name, version and license, then its license file in full", () => {
  const text: string = noticeText([join(NM, "vite"), join(NM, "preact"), join(NM, "preact")]);
  expect(text).toContain(`Package: preact ${version("preact")} (MIT)\n\n${readFileSync(join(NM, "preact/LICENSE"), "utf8").trim()}\n`);
  // in name order, each once
  expect(text.match(/^Package: .*$/gm)).toEqual([`Package: preact ${version("preact")} (MIT)`, `Package: vite ${version("vite")} (MIT)`]);
  // Vite's license file goes on to list the licenses of the code bundled into Vite's own files, which
  // the site doesn't include
  expect(text).toContain("Copyright (c) 2019-present, VoidZero Inc. and Vite contributors");
  expect(text).not.toContain("Licenses of bundled dependencies");
  expect(text).toMatch(/^Iskoni includes code from the projects below/);
});

test("a package without a license file is refused", () => {
  const root = mkdtempSync(join(tmpdir(), "iskoni-notices-"));
  mkdirSync(join(root, "node_modules/quiet"), { recursive: true });
  writeFileSync(join(root, "node_modules/quiet/package.json"), '{"name":"quiet","version":"1.0.0","license":"MIT"}');
  expect(() => noticeText([join(root, "node_modules/quiet")])).toThrow("quiet has no license file");
});

test("adding notices keeps those already in the file, each package once", () => {
  const file = join(mkdtempSync(join(tmpdir(), "iskoni-notices-")), "licenses.txt");
  addNotices(file, [join(NM, "preact")]);
  addNotices(file, [join(NM, "workbox-core"), join(NM, "preact")]);
  const text = readFileSync(file, "utf8");
  expect(text.match(/^Package: .*$/gm)).toEqual([
    `Package: preact ${version("preact")} (MIT)`,
    `Package: workbox-core ${version("workbox-core")} (MIT)`,
  ]);
  expect(text).toBe(noticeText([join(NM, "preact"), join(NM, "workbox-core")]));
});

test("a package's NOTICE file follows its license file, as the Apache License asks", () => {
  const text: string = noticeText([join(NM, "dexie")]);
  const license = readFileSync(join(NM, "dexie/LICENSE"), "utf8").trim();
  const notice = readFileSync(join(NM, "dexie/NOTICE"), "utf8").trim();
  expect(text).toContain(`Package: dexie ${version("dexie")} (Apache-2.0)\n\n${license}\n\nNOTICE\n\n${notice}\n`);
  // a package with none has its license file alone
  expect(noticeText([join(NM, "preact")])).not.toContain("NOTICE");
});
