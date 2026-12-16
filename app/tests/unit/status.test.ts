import { expect, test } from "vitest";
import { isShown, statusNote, stepNote, type Status } from "../../src/lib/status";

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
