// Copies the built data and our content into public/, unchanged, and writes
// public/version.json: the app's commit and a hash of the data, for reports and caching.
// ISKONI_DATA names the data folder (default ../build/data).
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const app = resolve(fileURLToPath(import.meta.url), "../..");
const data = resolve(app, process.env.ISKONI_DATA ?? "../build/data");
const content = resolve(app, "../content");
if (!existsSync(join(data, "catalog.json"))) {
  console.error(`link-data: no data at ${data}; build it first (iskoni-data build) or set ISKONI_DATA`);
  process.exit(1);
}

/** sha256 over each file's relative path and bytes, in path order: the first 8 hex digits. */
function hashDir(root) {
  const hash = createHash("sha256");
  const walk = (dir) => readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [relative(root, path).split(sep).join("/")];
  });
  for (const rel of walk(root).sort()) {
    hash.update(`${rel}\n`);
    hash.update(readFileSync(join(root, rel)));
    hash.update("\n");
  }
  return hash.digest("hex").slice(0, 8);
}

function commit() {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: app, encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

for (const [from, to] of [[data, "public/data"], [content, "public/content"]]) {
  rmSync(join(app, to), { recursive: true, force: true });
  cpSync(from, join(app, to), { recursive: true });
}
const version = { app: commit(), data: hashDir(data) };
writeFileSync(join(app, "public/version.json"), JSON.stringify(version) + "\n");
console.log(`link-data: copied ${data} and content; app ${version.app}, data ${version.data}`);
