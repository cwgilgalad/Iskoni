import { expect, test } from "vitest";
import { fold, markKey } from "../../src/lib/fold";
import { vectors } from "./helpers";

test("fold matches the pipeline's vectors", () => {
  for (const [form, folded, marks] of vectors("fold.json")) {
    expect(fold(form), form).toBe(folded);
    expect(markKey(form), form).toBe(marks);
  }
});
