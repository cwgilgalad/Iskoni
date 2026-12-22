// Stage 1 as the data says it is, what of it has passed, and the gate. `node scripts/check-course.mjs` runs this with
// ISKONI_REPORT=1 to print the report, and with ISKONI_GATE=1-3 (chapters 1 to 3), 1-12 or story to fail on any gap.
import { expect, test } from "vitest";
import { parseGate } from "../../scripts/check-course.mjs";
import { formatReport, gateProblems, tally } from "../../src/lib/content-report";
import { contentFiles, realNeed } from "./check-data";
import { hasData } from "./helpers";

test.skipIf(!hasData)("Stage 1 is 12 chapters, 333 words, 63 units of today's words and 10 story sections", () => {
  const need = realNeed();
  expect(need.chapters.map((c) => c.n)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
  expect(need.chapters.flatMap((c) => c.words)).toHaveLength(333);
  expect(need.chapters.flatMap((c) => c.units)).toHaveLength(63);
  expect(need.story).toHaveLength(10);
});

test.skipIf(!hasData || !process.env.ISKONI_REPORT)("the report", () => {
  const need = realNeed();
  process.stdout.write(`\n${formatReport(tally(contentFiles(need), need))}\n`);
});

test.skipIf(!hasData || !process.env.ISKONI_GATE)("the gate: every item of the chapters asked for has passed", () => {
  const need = realNeed();
  expect(gateProblems(contentFiles(need), need, parseGate(process.env.ISKONI_GATE!))).toEqual([]);
});
