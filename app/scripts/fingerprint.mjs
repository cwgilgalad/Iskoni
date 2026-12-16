// The fingerprint of one of our content items: the first 16 hex digits of the SHA-256 of its canonical JSON, leaving
// out the item's own "status" and "checked". A check record keeps it, so an item edited after it was checked no longer
// matches its record. Only tests and scripts import this, never the app. The pipeline computes the same fingerprint
// in Python (pipeline/src/iskoni_data/fingerprint.py); pipeline/tests/vectors/fingerprint.json holds the cases both read.
import { createHash } from "node:crypto";

/** Unicode code point order, which JavaScript's default string sort (UTF-16 units) is not. */
const byCodePoint = (a, b) => {
  const x = Array.from(a, (c) => c.codePointAt(0));
  const y = Array.from(b, (c) => c.codePointAt(0));
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i];
  return x.length - y.length;
};

/** JSON with object keys sorted by code point, no spaces, and non-ASCII written as it is. Items hold no floats. */
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value).sort(byCodePoint);
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** An item as fingerprinted: without its own top-level "status" and "checked". */
export function fingerprinted(item) {
  const { status, checked, ...rest } = item;
  return rest;
}

/** The fingerprint of an item: 16 hex digits. */
export function fingerprint(item) {
  return createHash("sha256").update(canonical(fingerprinted(item)), "utf8").digest("hex").slice(0, 16);
}
