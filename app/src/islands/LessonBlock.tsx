// One block of a lesson, or of a section of the story of the language: a heading, a paragraph, a list, a table, or an
// example from a reading.
import type { Settings } from "../lib/settings";
import type { Catalog, LessonBlock } from "../lib/types";
import Inline from "./Inline";
import Passage from "./Passage";

export default function LessonBlockView({ b, catalog, spelling }: { b: LessonBlock; catalog: Catalog; spelling: Settings["spelling"] }) {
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
