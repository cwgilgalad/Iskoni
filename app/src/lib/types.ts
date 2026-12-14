// Names for the data's shapes. The top-level types are generated from the pipeline's schemas
// (types.gen.ts, by scripts/types.mjs); the shapes inside them are named here.
import type {
  Catalog,
  ElisChapter,
  FormsShard,
  GreekLexicon,
  Headwords,
  Lexicon,
  LinksChapter,
  Occurrences,
  OldChapter,
  PublicChapter,
  SearchShard,
} from "./types.gen";

export type {
  Catalog,
  ElisChapter,
  FormsShard,
  GreekLexicon,
  Headwords,
  Lexicon,
  LinksChapter,
  Occurrences,
  OldChapter,
  PublicChapter,
  SearchShard,
};

export type CatalogText = Catalog["texts"][string];
export type CatalogChapter = Catalog["chapters"][number];
export type Manuscript = CatalogChapter["old"][number];

export type OldGroup = OldChapter["manuscripts"][string][number];
export type OldWord = OldGroup["w"][number];
export type GreekToken = NonNullable<OldChapter["greek"]>[string];

export type ElisUnit = ElisChapter["units"][number];
export type ElisWord = ElisUnit["w"][number];

export type PublicVerse = PublicChapter["texts"][string][number];

export type LexiconEntry = Lexicon["entries"][string];
export type GreekMeaning = GreekLexicon["entries"][string];
