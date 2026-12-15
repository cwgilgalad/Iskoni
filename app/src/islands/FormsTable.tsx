// One table of a dictionary word's forms: each cell lists the spellings found, the commonest first,
// each with how often it occurs. A table wider than the screen scrolls on its own.
import { useId } from "preact/hooks";
import type { FormTable } from "../lib/forms";
import Cu from "./Cu";
import TableWrap from "./TableWrap";

export default function FormsTable({ table }: { table: FormTable }) {
  const headed = table.cols.some(Boolean);
  const caption = useId();
  return (
    <TableWrap labelledBy={caption}>
      <table class="forms">
        <caption id={caption}>{table.title}</caption>
        {headed && (
          <thead>
            <tr>
              <td />
              {table.cols.map((c) => (
                <th scope="col">{c}</th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {table.rows.map((row, i) => (
            <tr>
              <th scope="row">{row}</th>
              {table.cells[i].map((cell) => (
                <td>
                  {cell.map(([form, n]) => (
                    <span class="f">
                      <Cu text={form} /> <span class="n">{n}</span>
                    </span>
                  ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}
