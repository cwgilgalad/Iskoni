// The note on a word of today's text. Until today's words are checked (Plan 4), it shows the printed
// word, its written-out form where that is checked, and its source.
import { todayWrittenOut } from "../lib/shown";
import type { Catalog, ElisWord } from "../lib/types";
import Cu from "./Cu";

export default function TodayNote({ word, texts }: { word: ElisWord; texts: Catalog["texts"] }) {
  const written = todayWrittenOut(word);
  const elis = texts.elis;
  return (
    <>
      {written && (
        <p class="dict">
          written out: <Cu text={written} />
        </p>
      )}
      <p class="src">
        {elis ? `${elis.title}, ${elis.date}` : "Elizabeth Bible, 1751"} (Ponomar project, {elis?.license ?? "GPL-3.0"})
      </p>
      <p class="soft">A full note on this word will appear once it has been checked.</p>
    </>
  );
}
