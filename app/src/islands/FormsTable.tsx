// One table of a dictionary word's forms: each cell lists the spellings found, the commonest first,
// each with how often it occurs. A table wider than the screen scrolls on its own.
import type { FormTable } from "../lib/forms";
import Cu from "./Cu";

export default function FormsTable({ table }: { table: FormTable }) {
  const headed = table.cols.some(Boolean);
  return (
    <div class="table-wrap">
      <table class="forms">
        <caption>{table.title}</caption>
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
    </div>
  );
}
