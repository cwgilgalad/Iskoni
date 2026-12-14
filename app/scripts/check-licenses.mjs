// Checks the built site against Iskoni's license rule: no file mixes material under two
// licenses. Data reaches the browser only as the files under data/ and content/, copied
// byte for byte; no code file (HTML, JS, CSS...) may carry data.
// Usage: node scripts/check-licenses.mjs DIST   (ISKONI_DATA names the data folder)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Ids that only data holds: dictionary words, old words, Greek words and today's words. */
const DATA_IDS = [
  /\bL[0-9a-f]{10}\b/,
  /\b(?:marianus|zogr|psal-sin|supr):[0-9]+/,
  /\bgreek-nt:[0-9]+/,
  /\b(?:MATT|MARK|LUKE|JOHN|PS)\.[0-9]+\.[0-9]+:[0-9]+/,
];
/** Folders that hold the data itself, under their own licenses. */
const DATA_DIRS = ["data", "content", "downloads"];
const TEXT = /\.(?:html|js|mjs|css|json|webmanifest|txt|svg|xml|map)$/;

/** Every file under `root`, as sorted paths relative to it with "/" separators. */
function files(root) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else out.push(relative(root, path).split(sep).join("/"));
    }
  };
  walk(root);
  return out.sort();
}

/** Code files under `dist` (outside the data folders) that carry a data id. */
export function findMixing(dist) {
  return files(dist).filter((rel) => !DATA_DIRS.includes(rel.split("/")[0]) && TEXT.test(rel)
    && DATA_IDS.some((id) => id.test(readFileSync(join(dist, rel), "utf8"))));
}

/** Files under `source` that are missing from `copy` or differ from it, by relative path. */
export function copiedExactly(copy, source) {
  return files(source).filter((rel) => {
    const copied = join(copy, rel);
    return !existsSync(copied) || !readFileSync(copied).equals(readFileSync(join(source, rel)));
  });
}

function main(dist) {
  const app = resolve(fileURLToPath(import.meta.url), "../..");
  const data = resolve(app, process.env.ISKONI_DATA ?? "../build/data");
  const mixing = findMixing(dist);
  const changed = [...copiedExactly(join(dist, "data"), data).map((rel) => `data/${rel}`),
                   ...copiedExactly(join(dist, "content"), resolve(app, "../content")).map((rel) => `content/${rel}`)];
  for (const rel of mixing) console.error(`check-licenses: ${rel} carries data`);
  for (const rel of changed) console.error(`check-licenses: ${rel} is not an exact copy`);
  if (mixing.length || changed.length) process.exit(1);
  console.log(`check-licenses: ${mixing.length} files mix licenses; data copied exactly`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (!process.argv[2]) {
    console.error("usage: node scripts/check-licenses.mjs DIST");
    process.exit(2);
  }
  main(resolve(process.argv[2]));
}
