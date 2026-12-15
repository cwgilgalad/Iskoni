// A chapter's lesson: its blocks (headings, paragraphs, lists, tables and examples from the readings), what its record
// says about how it was checked, "Report a mistake", and "Done". A lesson that isn't written, or is a draft outside the
// review build, is "being written".
import { isShown, statusNote } from "../lib/status";
import { pageUrl } from "../lib/refs";
import type { Settings } from "../lib/settings";
import type { Catalog, CourseChapter, LessonBlock } from "../lib/types";
import Inline from "./Inline";
import Passage from "./Passage";
import ReportLinks from "./ReportLinks";

type Props = {
  n: number;
  file: CourseChapter | null;
  title: string;
  catalog: Catalog;
  spelling: Settings["spelling"];
  done: boolean;
  onDone: () => void;
};

function Block({ b, catalog, spelling }: { b: LessonBlock; catalog: Catalog; spelling: Settings["spelling"] }) {
  if ("h" in b) return <h3><Inline text={b.h} /></h3>;
  if ("p" in b) return <p><Inline text={b.p} /></p>;
  if ("ul" in b) {
    return (
      <ul>
        {b.ul.map((item, i) => (
          <li key={i}>
            <Inline text={item} />
          </li>
        ))}
      </ul>
    );
  }
  if ("table" in b) {
    const t = b.table;
    return (
      <table>
        {t.caption && (
          <caption>
            <Inline text={t.caption} />
          </caption>
        )}
        <thead>
          <tr>
            {t.head.map((h, i) => (
              <th key={i} scope="col">
                <Inline text={h} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>
                  <Inline text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  return (
    <figure class="example">
      <Passage passage={b.example} catalog={catalog} spelling={spelling} />
      {b.note && (
        <figcaption>
          <Inline text={b.note} />
        </figcaption>
      )}
    </figure>
  );
}

export default function Lesson({ n, file, title, catalog, spelling, done, onDone }: Props) {
  const lesson = file?.lesson;
  if (!lesson || !isShown(lesson)) return <p>This lesson is being written.</p>;
  return (
    <div class="lesson">
      {lesson.blocks.map((b, i) => (
        <Block key={i} b={b} catalog={catalog} spelling={spelling} />
      ))}
      <p class="status soft">
        {statusNote(lesson)} · <a href={pageUrl("sources/#checked")}>How the course is checked</a>
      </p>
      <ReportLinks
        report={{
          what: "lesson",
          where: `Chapter ${n}, lesson`,
          ids: [`content/course/${String(n).padStart(2, "0")}.json`],
          shown: title,
          page: location.href,
        }}
      />
      {done ? (
        <p class="soft">You've done this step.</p>
      ) : (
        <button type="button" class="primary" onClick={onDone}>
          Done
        </button>
      )}
    </div>
  );
}
