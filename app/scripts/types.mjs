// Writes src/lib/types.gen.ts from pipeline/schemas/*.schema.json: one type per schema. The output
// is committed; run `node scripts/types.mjs` again when a schema changes. The schemas' titles are
// sentences, so each type is named from NAMES. Their $defs are written in place, so that only the
// top-level types are named here; src/lib/types.ts names the shapes inside them.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "json-schema-to-typescript";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCHEMAS = join(APP, "../pipeline/schemas");

const NAMES = {
  catalog: "Catalog",
  course: "CourseWords",
  differences: "DifferencesChapter",
  "differences-common": "DifferencesCommon",
  "differences-index": "DifferencesIndex",
  "course-chapter": "CourseChapter",
  "course-outline": "CourseOutline",
  elis: "ElisChapter",
  forms: "FormsShard",
  "greek-lexicon": "GreekLexicon",
  headwords: "Headwords",
  lexicon: "Lexicon",
  meanings: "Meanings",
  links: "LinksChapter",
  occurrences: "Occurrences",
  old: "OldChapter",
  public: "PublicChapter",
  search: "SearchShard",
  story: "Story",
  today: "TodayWork",
};

// Each {"$ref": "#/$defs/x"} replaced by a copy of $defs.x, and each 2020-12 tuple ("prefixItems")
// written in the older form json-schema-to-typescript reads ("items" as a list, nothing more).
function inline(node, defs) {
  if (Array.isArray(node)) return node.map((n) => inline(n, defs));
  if (!node || typeof node !== "object") return node;
  if (typeof node.$ref === "string") {
    const name = node.$ref.replace(/^#\/\$defs\//, "");
    if (!(name in defs)) throw new Error(`unknown $ref ${node.$ref}`);
    return inline(defs[name], defs);
  }
  const out = Object.fromEntries(Object.entries(node).filter(([key]) => key !== "$defs").map(([k, v]) => [k, inline(v, defs)]));
  if (out.prefixItems) {
    out.items = out.prefixItems;
    out.additionalItems = false;
    delete out.prefixItems;
  }
  return out;
}

const files = readdirSync(SCHEMAS).filter((f) => f.endsWith(".schema.json")).sort();
const out = ["// Written by scripts/types.mjs from pipeline/schemas. Do not edit."];
for (const file of files) {
  const id = file.replace(/\.schema\.json$/, "");
  const name = NAMES[id];
  if (!name) throw new Error(`types: no type name for ${file}; add it to NAMES`);
  const schema = JSON.parse(readFileSync(join(SCHEMAS, file), "utf8"));
  const flat = { ...inline(schema, schema.$defs ?? {}), title: name, description: `${schema.title}. ${schema.description ?? ""}`.trim() };
  out.push(await compile(flat, name, { bannerComment: "", additionalProperties: false, format: true, unknownAny: true, ignoreMinAndMaxItems: true }));
}
writeFileSync(join(APP, "src/lib/types.gen.ts"), `${out.join("\n")}`);
console.log(`types: wrote src/lib/types.gen.ts (${files.length} types)`);
