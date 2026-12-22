// A guide note on a reading: a small task about the verses it follows. It sits in a box on the reading screen, right
// after the row of its last verse, and says "Guide:" and the task. A note with answers has "Show the answer", which
// lists the answer words in the learner's spelling, with why.
import { useState } from "preact/hooks";
import { findWord } from "../lib/cards";
import { chapterFile, plainText } from "../lib/course";
import { refLabel } from "../lib/refs";
import type { Row } from "../lib/rows";
import type { Settings } from "../lib/settings";
import { oldShown } from "../lib/shown";
import type { GuideNote, Manuscript, OldChapter } from "../lib/types";
import Cu from "./Cu";
import Inline from "./Inline";
import ReportLinks from "./ReportLinks";
import StatusLine from "./StatusLine";

/** A guide note with its number in the chapter file, counting from 1, as the checks and the verdicts name it. */
export type Numbered = { note: GuideNote; num: number };

const msOf = (t: string) => t.slice(0, t.indexOf(":")) as Manuscript;

/**
 * The notes to show after each row of the reading screen: for each note of this chapter and the manuscript on
 * screen, the row of its last verse, or of the chapter's last verse when it names none. A note whose last verse the
 * manuscript on screen lacks has no row, and so no box.
 */
export function placeGuides(rows: readonly Row[], notes: readonly Numbered[], chapter: string): Map<number, Numbered[]> {
  const at = new Map<number, Numbered[]>();
  for (const n of notes) {
    if (n.note.c !== chapter) continue;
    const ref = `${chapter}.${n.note.to ?? n.note.from}`;
    let row = -1;
    rows.forEach((r, i) => {
      if (r.old?.ms === n.note.ms && r.refs.includes(ref)) row = i;
    });
    if (row >= 0) at.set(row, [...(at.get(row) ?? []), n]);
  }
  return at;
}

type Props = { n: number; note: Numbered; old: OldChapter | undefined; spelling: Settings["spelling"]; page: string };

export default function Guide({ n, note: { note, num }, old, spelling, page }: Props) {
  const [open, setOpen] = useState(false);
  const id = `guide-answer-${n}-${num}`;
  const answers = note.answers?.flatMap((t) => {
    const found = old && findWord(old, msOf(t), t);
    return found ? [{ id: t, text: oldShown(found.words[found.at], spelling) }] : [];
  });
  return (
    <div class="guide" role="group" aria-label="Guide">
      <p>
        <strong>Guide:</strong> <Inline text={note.text} />
      </p>
      {answers && note.why && (
        <>
          <button type="button" class="secondary" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
            Show the answer
          </button>
          <div id={id} hidden={!open}>
            <ul class="answers">
              {answers.map((a) => (
                <li key={a.id}>
                  <Cu text={a.text} />
                </li>
              ))}
            </ul>
            <p>
              <Inline text={note.why} />
            </p>
          </div>
        </>
      )}
      <StatusLine item={note} path={chapterFile(n)} />
      <ReportLinks
        report={{
          what: "guide note",
          where: `Chapter ${n}, guide note on ${refLabel(`${note.c}.${note.from}`)}${note.to !== undefined && note.to !== note.from ? `–${note.to}` : ""}`,
          ids: [chapterFile(n), `guide:${num}`],
          shown: plainText(note.text),
          page,
        }}
      />
    </div>
  );
}
