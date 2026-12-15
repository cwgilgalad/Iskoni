// Builds the open data downloads: one zip for each license folder of the data (treebank, ponomar,
// public), holding that folder alone with the file that gives its terms, so no download mixes
// licenses. The catalog is downloaded on its own. Astro copies public/downloads/ into the site.
// Usage: node scripts/zips.mjs [DATA [OUT]]   (defaults: public/data and public/downloads)
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { zipSync } from "fflate";

/** Each download's folder, and the file in it that gives its terms. */
export const NOTICES = { treebank: "LICENSE.txt", ponomar: "LICENSE.txt", public: "README.txt" };

/**
 * One date for every file, so the same data always makes the same bytes. A zip stores local time,
 * so the date is given in local time, which makes it the same in every time zone.
 */
const MTIME = new Date(2026, 0, 1);

/** The files under `dir`, as sorted paths relative to it with "/" separators. */
function files(dir) {
  const out = [];
  const walk = (at) => {
    for (const name of readdirSync(at)) {
      const path = join(at, name);
      if (statSync(path).isDirectory()) walk(path);
      else out.push(relative(dir, path).split(sep).join("/"));
    }
  };
  walk(dir);
  return out.sort();
}

/** The zip of `data/<folder>`, its paths starting with "<folder>/"; refused without its notice. */
export function zipFolder(data, folder) {
  const notice = `${folder}/${NOTICES[folder]}`;
  if (!existsSync(join(data, notice))) throw new Error(`zips: ${notice} is missing`);
  const entries = {};
  for (const rel of files(join(data, folder))) {
    entries[`${folder}/${rel}`] = [readFileSync(join(data, folder, rel)), { mtime: MTIME }];
  }
  return zipSync(entries, { level: 9 });
}

function main(data, out) {
  mkdirSync(out, { recursive: true });
  for (const folder of Object.keys(NOTICES)) {
    const zip = zipFolder(data, folder);
    writeFileSync(join(out, `iskoni-data-${folder}.zip`), zip);
    console.log(`zips: iskoni-data-${folder}.zip, ${(zip.length / 1e6).toFixed(1)} MB`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const app = resolve(fileURLToPath(import.meta.url), "../..");
  main(resolve(process.argv[2] ?? join(app, "public/data")), resolve(process.argv[3] ?? join(app, "public/downloads")));
}
