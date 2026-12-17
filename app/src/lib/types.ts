// Names for the data's shapes. The top-level types are generated from the pipeline's schemas
// (types.gen.ts, by scripts/types.mjs); the shapes inside them are named here.
import type {
  Catalog,
  CourseChapter,
  CourseOutline,
  CourseWords,
  DifferencesChapter,
  DifferencesCommon,
  DifferencesIndex,
  ElisChapter,
  FormsShard,
  GreekLexicon,
  Headwords,
  Lexicon,
  LinksChapter,
  Meanings,
  Occurrences,
  OldChapter,
  PublicChapter,
  SearchShard,
  Story,
  TodayWork,
} from "./types.gen";

export type {
  Catalog,
  CourseChapter,
  CourseOutline,
  CourseWords,
  DifferencesChapter,
  DifferencesCommon,
  DifferencesIndex,
  ElisChapter,
  FormsShard,
  GreekLexicon,
  Headwords,
  Lexicon,
  LinksChapter,
  Meanings,
  Occurrences,
  OldChapter,
  PublicChapter,
  SearchShard,
  Story,
  TodayWork,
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

/** One of our meanings of a dictionary word: its short sense, a longer note if it needs one, and its status. */
export type MeaningEntry = Meanings["words"][string];
/** One unit of our hand work on today's words (data-src/treebank/today): its pairs, its tags and its status. */
export type TodayUnit = TodayWork["units"][string];
/** One section of the story of the language. */
export type StorySection = Story["sections"][number];
/** One difference of a verse, as the file holds it: its words, and either its own note or the id of a common one. */
export type DifferenceItem = DifferencesChapter["verses"][string][number];
/** A note of a difference: its type, its explanation, and the section of the story that accounts for it. */
export type DifferenceNote = DifferencesCommon["notes"][string];
export type DiffType = DifferenceNote["t"];
export type LexiconEntry = Lexicon["entries"][string];
export type GreekMeaning = GreekLexicon["entries"][string];

export type OutlineChapter = CourseOutline["chapters"][number];
export type Reading = OutlineChapter["readings"][number];
/** A word a chapter teaches: its lemma, and where in the chapter's readings it first comes, if it does. */
export type CourseWord = CourseWords["chapters"][string][number];
export type Status = CourseChapter["lesson"]["status"];
export type Checked = NonNullable<CourseChapter["lesson"]["checked"]>;
export type LessonBlock = CourseChapter["lesson"]["blocks"][number];
/** A table block of a lesson, and what its `forms` say its cells are. */
export type LessonTable = Extract<LessonBlock, { table: unknown }>["table"];
export type TableForms = NonNullable<LessonTable["forms"]>;
export type TableCell = NonNullable<NonNullable<TableForms["rows"]>[number]>;
/** A Slavonic word a file uses that the data's texts lack, with the reason. */
export type Cited = NonNullable<CourseChapter["cited"]>[number];
export type Exercise = CourseChapter["exercises"][number];
export type ExerciseKind = Exercise["kind"];
export type Passage = NonNullable<Exercise["show"]>;
export type ReviewRef = NonNullable<Exercise["review"]>;
/** A check item: an exercise that says what joins review when it is missed. */
export type CheckItem = Exercise & { review: ReviewRef };
/** Grammar in our words, by the names of the morphology's positions: {"case": "vocative"}. */
export type Grammar = NonNullable<Extract<Exercise, { kind: "find" }>["grammar"]>;

/** One guide note of a chapter file: a task on one of the chapter's readings. */
export type GuideNote = NonNullable<CourseChapter["guide"]>[number];
