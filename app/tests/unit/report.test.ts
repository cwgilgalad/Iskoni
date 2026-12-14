import { expect, test } from "vitest";
import { REPO, reportText, reportUrl, type Report } from "../../src/lib/report";

const r: Report = {
  what: "word note",
  where: "Matthew 6:9",
  ids: ["zogr:3523813"],
  shown: "Отьче",
  page: "http://localhost/read/?c=MATT.6&v=9",
  app: "abc1234",
  data: "0f1e2d3c",
};

test("a report names the word, where it is and the versions", () => {
  expect(reportText(r)).toBe("What: word note\nWhere: Matthew 6:9 (zogr:3523813)\nShown: Отьче\n" +
    "Page: http://localhost/read/?c=MATT.6&v=9\nApp: abc1234 · Data: 0f1e2d3c\n\nWhat's wrong:\n");
  const url = new URL(reportUrl(r));
  expect(url.origin + url.pathname).toBe("https://github.com/cwgilgalad/Iskoni/issues/new");
  expect(url.searchParams.get("title")).toBe("Mistake: Отьче, Matthew 6:9");
  expect(url.searchParams.get("body")).toBe(reportText(r));
});

test("a report on a place without ids names only the place, and its address encodes every part", () => {
  expect(reportText({ ...r, ids: [] })).toContain("\nWhere: Matthew 6:9\n");
  expect(reportText({ ...r, ids: ["a:1", "b:2"] })).toContain("\nWhere: Matthew 6:9 (a:1, b:2)\n");
  const href = reportUrl(r);
  expect(href.startsWith(`${REPO}/issues/new?title=`)).toBe(true);
  expect(href).toContain("zogr%3A3523813");
  expect(href).not.toMatch(/[ \n]/);
});
