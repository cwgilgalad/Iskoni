import { expect, test } from "vitest";
import { copiedExactly, findMixing } from "../../scripts/check-licenses.mjs";
import { tmpDir } from "./helpers";

test("code files never carry data", () => {
  const dist = tmpDir({"_astro/a.js": 'x="L18ab257755"', "read/index.html": "<p>MATT.6.9:5</p>",
                       "data/treebank/lexicon.json": '{"L18ab257755":1}', "_astro/b.js": "ok"});
  expect(findMixing(dist).sort()).toEqual(["_astro/a.js", "read/index.html"]);
});

test("each kind of id counts as data, and only as a whole id", () => {
  const dist = tmpDir({"a.js": "zogr:3523813", "b.js": "greek-nt:269717", "c.js": "psal-sin:3581514",
                       "d.html": "PS.50.3:1", "e.js": "XL18ab2577551", "f.js": "L18ab25775",
                       "content/grammar/wording.json": "MATT.6.9:5", "downloads/x.txt": "zogr:1"});
  expect(findMixing(dist).sort()).toEqual(["a.js", "b.js", "c.js", "d.html"]);
});

test("data is copied byte for byte", () => {
  expect(copiedExactly(tmpDir({"catalog.json": "{}"}), tmpDir({"catalog.json": "{ }", "lexicon.json": "{}"})))
    .toEqual(["catalog.json", "lexicon.json"]);
});
