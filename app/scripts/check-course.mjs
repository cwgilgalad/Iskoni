// The build's check of our course content (content/course): each file against its schema and against the data,
// as `npm test` checks it (tests/unit/course-content.test.ts). The build runs it before it makes any page, so neither
// the site nor the copy that opens from its folder is built from content that fails it. Without the data that test
// checks the schema alone, so here the data must be there.
// Usage: node scripts/check-course.mjs
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Why the course can't be checked against the data in the folder `data`, or "" when it can. */
export function missingData(data) {
  return existsSync(join(data, "catalog.json")) ? "" : `No data to check the course against in ${data}: run npm run data first.`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const app = resolve(fileURLToPath(import.meta.url), "../..");
  const why = missingData(join(app, "public/data"));
  if (why) {
    console.error(`check-course: ${why}`);
    process.exit(1);
  }
  const vitest = join(app, "node_modules/vitest/vitest.mjs");
  const run = spawnSync(process.execPath, [vitest, "run", "tests/unit/course-content.test.ts"], { cwd: app, stdio: "inherit" });
  process.exit(run.status ?? 1);
}
