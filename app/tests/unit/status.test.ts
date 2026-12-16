import { expect, test } from "vitest";
import { pageUrl } from "../../src/lib/refs";
import { fileUrl, isShown, statusNote, statusParts, stepNote, type Status } from "../../src/lib/status";

test("a draft shows only in the review build", () => {
  expect(isShown({ status: "draft" }, false)).toBe(false);
  expect(isShown({ status: "draft" }, true)).toBe(true);
  expect(isShown({ status: "ai-checked" }, false)).toBe(true);
  expect(isShown({ status: "checked" }, false)).toBe(true);
  expect(isShown({ status: "approved" as Status }, true)).toBe(false);
});

test("the public build shows no drafts by default", () => {
  expect(isShown({ status: "draft" })).toBe(false);
});

test("an AI-checked item says a specialist hasn't checked it yet", () => {
  expect(statusNote({ status: "ai-checked" })).toBe("Not yet checked by a specialist");
  expect(statusNote({ status: "ai-checked", checked: { by: "ai", refs: ["Lunt 2001, §4.2"], date: "2026-12-20", hash: "0123456789abcdef" } }))
    .toBe("Not yet checked by a specialist");
});

test("a checked item names who checked it and against what", () => {
  expect(statusNote({ status: "checked", checked: { by: "specialist", name: "A. Reviewer", refs: ["Lunt 2001, §6.3"], date: "2027-01-10", hash: "0123456789abcdef" } }))
    .toBe("Checked by A. Reviewer against Lunt 2001, §6.3");
  expect(statusNote({ status: "checked", checked: { by: "specialist", name: "A. Reviewer", refs: ["Lunt 2001, §6.3", "SJS"], date: "2027-01-10", hash: "0123456789abcdef" } }))
    .toBe("Checked by A. Reviewer against Lunt 2001, §6.3; SJS");
  expect(statusNote({ status: "checked" })).toBe("Checked by a specialist");
  // a record that says only an AI checked it never reads as a specialist's check
  expect(statusNote({ status: "checked", checked: { by: "ai", refs: ["Lunt 2001"], date: "2026-12-20", hash: "0123456789abcdef" } }))
    .toBe("Not yet checked by a specialist");
});

test("a draft says it is a draft", () => {
  expect(statusNote({ status: "draft" })).toBe("Draft: not checked");
});

test("a step's note sums up its items", () => {
  expect(stepNote([{ status: "ai-checked" }, { status: "checked" }], false)).toBe("Not yet checked by a specialist");
  expect(stepNote([{ status: "checked" }, { status: "checked" }], false)).toBe("Checked by a specialist");
  expect(stepNote([{ status: "draft" }, { status: "checked" }], false)).toBe("Checked by a specialist");
  expect(stepNote([{ status: "draft" }, { status: "checked" }], true)).toBe("Includes drafts");
  expect(stepNote([{ status: "draft" }], false)).toBeUndefined();
  expect(stepNote([], false)).toBeUndefined();
});

test("a draft in the review build links to the file to correct", () =>
  expect(statusParts({ status: "draft" }, "content/course/03.json", true)).toEqual({
    note: "Draft: not checked",
    fix: { href: "https://github.com/cwgilgalad/Iskoni/blob/main/content/course/03.json", path: "content/course/03.json" },
  }));

test("a draft outside the review build has no link to a file", () =>
  expect(statusParts({ status: "draft" }, "content/course/03.json", false)).toEqual({ note: "Draft: not checked" }));

test("a checked item links to how the course is checked, and to no file", () => {
  expect(statusParts({ status: "ai-checked" }, "content/course/03.json", true)).toEqual({
    note: "Not yet checked by a specialist",
    how: pageUrl("sources/#checked"),
  });
  expect(statusParts({ status: "checked" }, "content/course/03.json", false)).toEqual({
    note: "Checked by a specialist",
    how: pageUrl("sources/#checked"),
  });
});

test("a file's address is its place on the main branch", () =>
  expect(fileUrl("docs/checking/ai-check.md")).toBe("https://github.com/cwgilgalad/Iskoni/blob/main/docs/checking/ai-check.md"));
