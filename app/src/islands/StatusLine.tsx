// One line saying how an item was checked: its note, then where the course's checking is explained, and, for a
// draft in the review build, the file to correct. Every kind of note of ours uses it.
import { statusParts, type Checked, type Status } from "../lib/status";

type Props = { item: { status: Status; checked?: Checked }; path: string };

export default function StatusLine({ item, path }: Props) {
  const { note, how, fix } = statusParts(item, path);
  return (
    <p class="status soft">
      {note}
      {how && (
        <>
          {" · "}
          <a href={how}>How the course is checked</a>
        </>
      )}
      {fix && (
        <>
          {" · Correct it in "}
          <a href={fix.href}>{fix.path}</a>
        </>
      )}
    </p>
  );
}
