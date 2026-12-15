// One word of the passage: a button in Slavonic. Its name is the word as shown, so a person using
// speech input can say what they see (WCAG 2.5.3), then the word in Latin letters, which screen
// readers can pronounce. It is out of the Tab order: the reader keeps one word of the passage in
// it, and the arrow keys move between words. An old word's dots fade as the learner learns it.
import { wordClass, type Level } from "../lib/levels";
import { translit } from "../lib/translit";

type Props = { id: string; text: string; selected: boolean; level?: Level; onOpen: () => void };

export default function Word({ id, text, selected, level = "new", onOpen }: Props) {
  return (
    <button
      type="button"
      class={wordClass(level, selected)}
      data-id={id}
      lang="cu"
      aria-label={`${text} (${translit(text)})`}
      tabIndex={-1}
      onClick={onOpen}
    >
      {text}
    </button>
  );
}
