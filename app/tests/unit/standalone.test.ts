import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { scriptPath, standalonePath } from "../../src/lib/standalone";
import { appDefines, dataScript, folderName, pageHtml, readme, styleSheet } from "../../scripts/standalone.mjs";

test("in the copy that opens from its folder, each page is a file beside the others", () => {
  expect(standalonePath("")).toBe("index.html");
  expect(standalonePath("search/")).toBe("search.html");
  expect(standalonePath("read/?c=MATT.6&v=9")).toBe("read.html?c=MATT.6&v=9");
  expect(standalonePath("word/?l=L18ab257755#forms")).toBe("word.html?l=L18ab257755#forms");
  expect(standalonePath("?q=x")).toBe("index.html?q=x");
  // files keep their paths
  expect(standalonePath("licenses.txt")).toBe("licenses.txt");
  expect(standalonePath("fonts/Monomakh-OFL.txt")).toBe("fonts/Monomakh-OFL.txt");
  expect(standalonePath("downloads/iskoni-data-treebank.zip")).toBe("downloads/iskoni-data-treebank.zip");
});

test("a JSON file is read there from a script of the same name", () => {
  expect(scriptPath("data/catalog.json")).toBe("data/catalog.js");
  expect(scriptPath("data/treebank/old/MATT/6.json")).toBe("data/treebank/old/MATT/6.js");
  expect(scriptPath("version.json")).toBe("version.js");
});

test("a data script holds the JSON file's bytes whole, handed to the page under its own path", () => {
  const json = '{"schema":1,"entries":{"a":[1,2]}}\n';
  const script = dataScript("data/catalog.js", json);
  expect(script).toBe(`__iskoniData("data/catalog.js",${json});\n`);
  const seen: unknown[] = [];
  new Function("__iskoniData", script)((key: string, value: unknown) => seen.push(key, value));
  expect(seen).toEqual(["data/catalog.js", { schema: 1, entries: { a: [1, 2] } }]);
  // an object literal would read "__proto__" otherwise than JSON does
  expect(() => dataScript("data/x.js", '{"__proto__":1}')).toThrow(/__proto__/);
});

test("a page loses the scripts a file can't load and gets the app's own", () => {
  const html =
    '<html><head><link rel="icon" href="icons/192.png"><script src="boot.js"></script>' +
    '<script type="module" src="/_astro/Base.astro_astro_type_script_index_0_lang.BhUOySxB.js"></script>' +
    '<link rel="stylesheet" href="/_astro/read.DQoVVtrs.css">' +
    "<style>astro-island,astro-slot,astro-static-slot{display:contents}</style>" +
    "<script>(function(){(self.Astro||(self.Astro={})).load=e})();</script>" +
    '</head><body><astro-island uid="ZhA9Ir" component-url="/_astro/Reader.DCjjYfVS.js" props="{}" ssr client="load">' +
    "<p>Loading…</p></astro-island></body></html>";
  const page = pageHtml(html);
  expect(page).not.toContain('type="module"');
  expect(page).not.toContain("self.Astro");
  expect(page).toContain('<script src="boot.js"></script>');
  expect(page).toContain('<link rel="stylesheet" href="_astro/read.DQoVVtrs.css">');
  expect(page).toContain("<style>astro-island,astro-slot,astro-static-slot{display:contents}</style>");
  expect(page).toContain('<script src="app.js" defer></script></head>');
  expect(page).toContain("<p>Loading…</p></astro-island>");
});

test("a style sheet in _astro/ reaches the fonts from beside the pages", () => {
  expect(styleSheet('@font-face{src:url("/fonts/Monomakh.woff2") format("woff2")}')).toBe(
    '@font-face{src:url("../fonts/Monomakh.woff2") format("woff2")}',
  );
  expect(styleSheet("a{background:url(/icons/x.png)}")).toBe("a{background:url(../icons/x.png)}");
  expect(styleSheet('b{src:url("data:font/woff2;base64,AA")}')).toBe('b{src:url("data:font/woff2;base64,AA")}');
});

test("the folder is named for the release", () => {
  expect(folderName("v0.1.0")).toBe("iskoni-v0.1.0");
  expect(folderName(undefined)).toBe("iskoni-preview");
  expect(() => folderName("../x")).toThrow(/release name/);
});

test("the folder's README names the release, its publisher and its license", () => {
  expect(readme("iskoni-v1.0")).toContain("\niskoni-v1.0, published by Varangian Forge. The app is free software (GPL-3.0): https://github.com/cwgilgalad/Iskoni\n");
});

test("the copy's notices say its other projects' code is in app.js", async () => {
  const { noticeText } = await import("../../scripts/notices.mjs");
  const dir = fileURLToPath(new URL("../../node_modules/preact", import.meta.url));
  expect(noticeText([dir], "in app.js")).toMatch(/^Iskoni includes code from the projects below, in app\.js\. Each is\n/);
  expect(noticeText([dir])).toMatch(/^Iskoni includes code from the projects below, in its pages and its service worker\. Each is\n/);
});

test("the copy's script is given every build setting the app reads, and its drafts follow the build's", () => {
  const src = fileURLToPath(new URL("../../src/", import.meta.url));
  const read = new Set<string>();
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, e.name);
      if (e.isDirectory()) walk(path);
      else if (/\.tsx?$/.test(e.name)) for (const m of readFileSync(path, "utf8").matchAll(/import\.meta\.env\.([A-Z_]+)/g)) read.add(m[1]!);
    }
  };
  walk(src);
  expect(read.size).toBeGreaterThan(3);
  const given = appDefines({});
  for (const name of read) expect(given, name).toHaveProperty([`import.meta.env.${name}`]);
  expect(given["import.meta.env.PUBLIC_ISKONI_DRAFTS"]).toBe('""');
  expect(appDefines({ PUBLIC_ISKONI_DRAFTS: "1" })["import.meta.env.PUBLIC_ISKONI_DRAFTS"]).toBe('"1"');
  // the content files the copy carries, as a string of JSON, as the site's own variables are strings
  expect(given["import.meta.env.PUBLIC_ISKONI_CONTENT"]).toBe('"[]"');
  const listed = appDefines({}, ["course/01.json", "course/outline.json"])["import.meta.env.PUBLIC_ISKONI_CONTENT"];
  expect(JSON.parse(JSON.parse(listed))).toEqual(["course/01.json", "course/outline.json"]);
});
