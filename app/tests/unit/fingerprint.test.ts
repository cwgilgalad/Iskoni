// The fingerprint that ties a check record to the item it checked. The pipeline computes the same one in Python
// (pipeline/src/iskoni_data/fingerprint.py), so both read the same vectors.
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { canonical, fingerprint } from "../../scripts/fingerprint.mjs";
import { vectors } from "./helpers";

test("the fingerprint leaves out status and checked, and ignores the order of keys", () =>
  expect(fingerprint({ status: "draft", a: 1, b: ["ѫ"] })).toBe(
    fingerprint({ b: ["ѫ"], a: 1, status: "ai-checked", checked: { by: "ai", refs: ["x"], date: "2027-01-01", hash: "0" } }),
  ));

test("any change to what was checked changes the fingerprint", () => {
  expect(fingerprint({ a: 1 })).not.toBe(fingerprint({ a: 2 }));
  expect(fingerprint({ a: [1, 2] })).not.toBe(fingerprint({ a: [2, 1] }));
  expect(fingerprint({ a: { status: "x" } })).not.toBe(fingerprint({ a: { status: "y" } }));
});

test("canonical JSON sorts keys by code point, writes no spaces and keeps non-ASCII raw", () => {
  // U+FF21 sorts after U+10000 by UTF-16 units, but before it by code point.
  expect(canonical({ "\u{10000}": 1, "Ａ": 2, b: "ѫ", a: [null, true] })).toBe('{"a":[null,true],"b":"ѫ","Ａ":2,"\u{10000}":1}');
});

test("the fingerprint matches the vectors shared with the pipeline", () => {
  const all = vectors("fingerprint.json");
  expect(all.length).toBeGreaterThanOrEqual(6);
  for (const { item, canonical: text, fingerprint: fp } of all) {
    expect(fp).toMatch(/^[0-9a-f]{16}$/);
    expect(fingerprint(item)).toBe(fp);
    expect(createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16)).toBe(fp);
  }
});
