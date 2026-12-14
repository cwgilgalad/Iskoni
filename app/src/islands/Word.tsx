// One word of the passage: a button in Slavonic that names itself in Latin letters for screen
// readers. It is out of the Tab order: the reader keeps one word of the passage in it, and the arrow
// keys move between words.
import { translit } from "../lib/translit";

type Props = { id: string; text: string; selected: boolean; onOpen: () => void };

export default function Word({ id, text, selected, onOpen }: Props) {
  return (
    <button
      type="button"
      class={selected ? "w sel" : "w"}
      data-id={id}
      lang="cu"
      aria-label={translit(text)}
      tabIndex={-1}
      onClick={onOpen}
    >
      {text}
    </button>
  );
}
