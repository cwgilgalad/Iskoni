import { unzipSync } from "fflate";
import { afterEach, expect, test, vi } from "vitest";
import { zipFolder } from "../../scripts/zips.mjs";
import { tmpDir } from "./helpers";

afterEach(() => void vi.useRealTimers());

test("a data download holds its folder alone, the same bytes each time", () => {
  const root = tmpDir({
    "treebank/LICENSE.txt": "CC BY-NC-SA 4.0",
    "treebank/old/MATT/6.json": "{}",
    "ponomar/LICENSE.txt": "GPL-3.0",
  });
  const zip = zipFolder(root, "treebank");
  const files = unzipSync(zip);
  expect(Object.keys(files).sort()).toEqual(["treebank/LICENSE.txt", "treebank/old/MATT/6.json"]);
  expect(new TextDecoder().decode(files["treebank/LICENSE.txt"])).toBe("CC BY-NC-SA 4.0");
  // made again on another day, the download is byte for byte the same
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2031-05-05T12:00:00Z"));
  expect(Buffer.from(zipFolder(root, "treebank")).equals(Buffer.from(zip))).toBe(true);
});

test("a folder without its license or notice is refused", () => {
  const root = tmpDir({ "public/text/MATT/6.json": "{}" });
  expect(() => zipFolder(root, "public")).toThrow(/public\/README\.txt/);
});
