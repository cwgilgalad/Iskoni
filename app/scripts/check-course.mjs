// The build's check of our course content (content/course): each file against its schema and against the data,
// as `npm test` checks it (tests/unit/course-content.test.ts). The build runs it before it makes any page, so neither
// the site nor the copy that opens from its folder is built from content that fails it. Without the data that test
// checks the schema alone, so here the data must be there.
// It also prints the report of how much of the open chapters' content has passed (tests/unit/course-gate.test.ts), so
// every build reports the share of notes checked. The outline's `open` says how many chapters are open to learners.
// With --gate it fails on any gap in those, so a release can't carry an unfinished one; --gate 1-3 gates chapters 1 to
// 3 only, --gate 1-13 those and a chapter not yet open, and --gate story the story alone. The story counts in every gate.
// Usage: node scripts/check-course.mjs [--gate [1-3 | 4 | story]]
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Why the course can't be checked against the data in the folder `data`, or "" when it can. */
export function missingData(data) {
  return existsSync(join(data, "catalog.json")) ? "" : `No data to check the course against in ${data}: run npm run data first.`;
}

const outline = JSON.parse(readFileSync(new URL("../../content/course/outline.json", import.meta.url), "utf8"));
const LAST = outline.chapters.length;
const GATE_WORDS = `takes chapters 1 to ${LAST} as 1-3, a chapter as 4, or story`;

/** The chapters a gate value names: `{from, to}`, or null for the story alone. A bad value throws. */
export function parseGate(value) {
  if (value === "story") return null;
  const m = /^([1-9]\d?)(?:-([1-9]\d?))?$/.exec(value);
  const from = m && Number(m[1]);
  const to = m && Number(m[2] ?? m[1]);
  if (!m || from > to || to > LAST) throw new Error(`--gate ${GATE_WORDS}, not "${value}"`);
  return { from, to };
}

export const USAGE = "usage: node scripts/check-course.mjs [--gate [1-3 | 4 | story]]";

/**
 * The value of the gate the arguments ask for, the open chapters ("1-12") for a bare --gate, or undefined for no gate. Only no arguments,
 * `--gate`, or `--gate <range|story>` are accepted: anything else throws, so a typo can't skip the gate.
 */
export function gateValue(argv) {
  if (argv.length === 0) return undefined;
  if (argv[0] !== "--gate" || argv.length > 2 || argv[1]?.startsWith("--")) throw new Error(USAGE);
  const value = argv[1] ?? `1-${outline.open}`;
  parseGate(value);
  return value;
}

/** The test files to run, and the environment that tells the gate test to report and what to gate. */
export function testRun(argv) {
  const gate = gateValue(argv);
  return {
    files: ["tests/unit/course-content.test.ts", "tests/unit/course-gate.test.ts"],
    env: { ISKONI_REPORT: "1", ...(gate ? { ISKONI_GATE: gate } : {}) },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const app = resolve(fileURLToPath(import.meta.url), "../..");
  const why = missingData(join(app, "public/data"));
  if (why) {
    console.error(`check-course: ${why}`);
    process.exit(1);
  }
  let plan;
  try {
    plan = testRun(process.argv.slice(2));
  } catch (e) {
    console.error(`check-course: ${e.message}`);
    process.exit(2);
  }
  const vitest = join(app, "node_modules/vitest/vitest.mjs");
  const run = spawnSync(process.execPath, [vitest, "run", ...plan.files], { cwd: app, stdio: "inherit", env: { ...process.env, ...plan.env } });
  process.exit(run.status ?? 1);
}
