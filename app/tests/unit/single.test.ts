import { expect, test } from "vitest";
import { singlePath } from "../../src/lib/standalone";
import { appDefines } from "../../scripts/standalone.mjs";
import { tmpDir } from "./helpers";
import { filePart, fileParts, inlineFonts, notFaithful, pageParts, pageTemplate, singleName } from "../../scripts/single.mjs";

test("in the one-file copy, each page is a query on the file itself", () => {
  expect(singlePath("")).toBe("?page=index");
  expect(singlePath("search/")).toBe("?page=search");
  expect(singlePath("read/?c=MATT.6&v=9")).toBe("?page=read&c=MATT.6&v=9");
  // a hash stays at the end
  expect(singlePath("read/?c=MATT.6#v9")).toBe("?page=read&c=MATT.6#v9");
  expect(singlePath("story/#checked")).toBe("?page=story#checked");
  expect(singlePath("word/?l=L18ab257755#forms")).toBe("?page=word&l=L18ab257755#forms");
  expect(singlePath("?q=x")).toBe("?page=index&q=x");
  expect(singlePath("search/?")).toBe("?page=search");
});

test("in the one-file copy, a text file it carries is shown by the file page", () => {
  for (const path of ["data/catalog.json", "data/treebank/LICENSE.txt", "data/ponomar/LICENSE.txt", "data/public/README.txt", "content/LICENSE.txt", "licenses.txt", "fonts/Ponomar-OFL.txt", "fonts/GentiumPlus-OFL.txt"]) {
    expect(singlePath(path), path).toBe(`?page=file&f=${encodeURIComponent(path)}`);
  }
  expect(singlePath("data/treebank/LICENSE.txt")).toBe("?page=file&f=data%2Ftreebank%2FLICENSE.txt");
});

test("in the one-file copy, any other path is left as it is", () => {
  expect(singlePath("downloads/iskoni-data-treebank.zip")).toBe("downloads/iskoni-data-treebank.zip");
  expect(singlePath("icons/192.png")).toBe("icons/192.png");
  expect(singlePath("manifest.webmanifest")).toBe("manifest.webmanifest");
});

test("the one-file copy is told it is the one-file copy", () => {
  expect(appDefines({})["import.meta.env.PUBLIC_ISKONI_SINGLE"]).toBe('""');
  expect(appDefines({ PUBLIC_ISKONI_SINGLE: "1" })["import.meta.env.PUBLIC_ISKONI_SINGLE"]).toBe('"1"');
});

test("the file is named for the release", () => {
  expect(singleName(undefined)).toBe("iskoni-preview.html");
  expect(singleName("v0.1.0")).toBe("iskoni-v0.1.0.html");
  expect(() => singleName("../x")).toThrow(/release name/);
});

test("a file part holds the file's exact bytes, packed, and comes back whole", () => {
  const bytes = Buffer.from('{"a":"Отьче нашь","n":[1,2,3]}\n', "utf8");
  const part = filePart("data/treebank/old/MATT/6.json", bytes);
  expect(part).toMatch(/^<script type="text\/x-iskoni-file" data-path="data\/treebank\/old\/MATT\/6\.json">[A-Za-z0-9+/=]+<\/script>$/);
  const back = fileParts(`<head>${part}${filePart("licenses.txt", Buffer.from("MIT"))}</head>`);
  expect([...back.keys()]).toEqual(["data/treebank/old/MATT/6.json", "licenses.txt"]);
  expect(back.get("data/treebank/old/MATT/6.json")!.equals(bytes)).toBe(true);
  expect(back.get("licenses.txt")!.toString()).toBe("MIT");
  // the same bytes pack the same each time
  expect(filePart("licenses.txt", Buffer.from("MIT"))).toBe(filePart("licenses.txt", Buffer.from("MIT")));
  expect(() => filePart('a"b.json', bytes)).toThrow(/single/);
});

const PAGE =
  '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Read · Iskoni</title>' +
  '<link rel="icon" type="image/png" href="icons/192.png"><script src="boot.js"></script>' +
  '<script type="module" src="/_astro/Base.astro_astro_type_script_index_0_lang.zKkDOpNP.js"></script>' +
  '<link rel="stylesheet" href="/_astro/DataError.BEWT_5TW.css"><link rel="stylesheet" href="/_astro/read.CHLMY7_2.css"></head>' +
  '<body><a href="index.html">Read</a><main id="main"><style>astro-island{display:contents}</style>' +
  "<script>(function(){(self.Astro||(self.Astro={})).load=e})();</script>" +
  '<astro-island uid="Z" component-url="/_astro/Read.js" renderer-url="/_astro/client.js" ssr client="load"><p>Loading…</p></astro-island></main></body></html>';

test("a page's title, style sheets and body are read from the built page", () => {
  const page = pageParts(PAGE, "read");
  expect(page.name).toBe("read");
  expect(page.title).toBe("Read · Iskoni");
  expect(page.css).toEqual(["DataError.BEWT_5TW.css", "read.CHLMY7_2.css"]);
  expect(page.body).toBe('<a href="index.html">Read</a><main id="main"><style>astro-island{display:contents}</style><astro-island uid="Z" ssr client="load"><p>Loading…</p></astro-island></main>');
  expect(pageTemplate(page)).toBe(
    `<template data-page="read" data-title="Read · Iskoni" data-css="DataError.BEWT_5TW.css read.CHLMY7_2.css">${page.body}</template>`,
  );
});

test("a page with a script of its own is refused", () => {
  expect(() => pageParts(PAGE.replace("</main>", "<script>alert(1)</script></main>"), "read")).toThrow(/single: read.*script/);
  expect(() => pageParts(PAGE.replace("</main>", '<script src="x.js"></script></main>'), "read")).toThrow(/single: read.*script/);
  // the app's own two scripts are stripped, not refused
  expect(pageParts(PAGE.replace("</main>", '<script src="app.js" defer></script></main>'), "read").body).not.toContain("<script");
});

test("a style sheet's fonts become data URLs, and any other root path is refused", () => {
  const css = '@font-face{src:url(/fonts/Monomakh.woff2) format("woff2")}@font-face{src:url("/fonts/Ponomar.woff2")}';
  const out = inlineFonts(css, (name: string) => Buffer.from(`font:${name}`));
  const b64 = (s: string) => Buffer.from(s).toString("base64");
  expect(out).toBe(`@font-face{src:url(data:font/woff2;base64,${b64("font:Monomakh.woff2")}) format("woff2")}@font-face{src:url("data:font/woff2;base64,${b64("font:Ponomar.woff2")}")}`);
  expect(() => inlineFonts("a{background:url(/icons/x.png)}", () => Buffer.alloc(0))).toThrow(/single/);
});

test("a file the one-file copy embeds must equal its source, whatever its kind, and a linked one must be embedded", () => {
  const roots = {
    data: tmpDir({ "treebank/LICENSE.txt": "CC BY-NC-SA 4.0", "treebank/a.json": "{}" }),
    content: tmpDir({ "LICENSE.txt": "CC BY-SA 4.0" }),
    fonts: tmpDir({ "Ponomar-OFL.txt": "OFL 1.1" }),
  };
  const held = (entries: Record<string, string>) => new Map(Object.entries(entries).map(([k, v]) => [k, Buffer.from(v)]));
  const good = held({ "data/treebank/LICENSE.txt": "CC BY-NC-SA 4.0", "data/treebank/a.json": "{}", "content/LICENSE.txt": "CC BY-SA 4.0", "fonts/Ponomar-OFL.txt": "OFL 1.1", "version.json": "{}", "licenses.txt": "x" });
  const linked = ["data/treebank/LICENSE.txt", "content/LICENSE.txt", "licenses.txt"];
  expect(notFaithful(good, roots, linked)).toEqual([]);
  // a stale notice, a stale font license and a notice with no source
  const stale = held({ "data/treebank/LICENSE.txt": "old", "content/LICENSE.txt": "CC BY-SA 4.0", "fonts/Ponomar-OFL.txt": "old", "data/treebank/extra.txt": "?" });
  expect(notFaithful(stale, roots, linked)).toEqual([
    "data/treebank/LICENSE.txt is not its source's bytes",
    "data/treebank/extra.txt has no source",
    "fonts/Ponomar-OFL.txt is not its source's bytes",
  ]);
  // a linked file of the data that the file lacks
  expect(notFaithful(held({ "content/LICENSE.txt": "CC BY-SA 4.0" }), roots, linked)).toEqual(["data/treebank/LICENSE.txt is linked but not in the file"]);
});
