// The letters a keyboard lacks, as buttons that type into a box where its caret is. A tap or click
// leaves focus in the box, so typing goes on. From the keyboard the letters are one Tab stop: the
// arrow keys move along them, Enter types one and goes back to the box, and Escape closes them.
import { useRef, useState } from "preact/hooks";
import { LETTERS } from "../lib/search";

const TITLO = "҃";

// Each letter's name, said before it: "yat ѣ"
const NAMES: Readonly<Record<string, string>> = {
  "ѣ": "yat",
  "ѫ": "big yus",
  "ѧ": "little yus",
  "ѩ": "iotated little yus",
  "ѭ": "iotated big yus",
  "ꙗ": "iotated a",
  "ѥ": "iotated e",
  "ъ": "back yer",
  "ь": "front yer",
  "ꙑ": "yery",
  "і": "dotted i",
  "ѵ": "izhitsa",
  "ѳ": "fita",
  "ѯ": "ksi",
  "ѱ": "psi",
  "ѡ": "omega",
  "ꙋ": "uk",
  "ѕ": "zelo",
  [TITLO]: "titlo",
};

type Box = HTMLInputElement | HTMLTextAreaElement;
type Props = { target: Box; id?: string; onClose?: () => void };

/** Types text into the box in place of its selection, as typing would, and returns where the caret is now. */
export function typeInto(box: Box, text: string): number {
  const start = box.selectionStart ?? box.value.length;
  const end = box.selectionEnd ?? start;
  box.setRangeText(text, start, end, "end");
  box.dispatchEvent(new Event("input", { bubbles: true }));
  return start + text.length;
}

export default function Keyboard({ target, id, onClose }: Props) {
  const [current, setCurrent] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const go = (i: number) => {
    setCurrent(i);
    buttons.current[i]?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const last = LETTERS.length - 1;
    if (e.key === "ArrowRight") go(current === last ? 0 : current + 1);
    else if (e.key === "ArrowLeft") go(current === 0 ? last : current - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(last);
    else if (e.key === "Escape" && onClose) onClose();
    else return;
    e.preventDefault();
  };
  const type = (i: number) => {
    setCurrent(i);
    const caret = typeInto(target, LETTERS[i]);
    target.focus();
    target.setSelectionRange(caret, caret);
  };
  return (
    <div id={id} class="letters" role="toolbar" aria-label="Slavonic letters" onKeyDown={onKeyDown}>
      {LETTERS.map((letter, i) => (
        <button
          key={letter}
          type="button"
          ref={(b) => {
            buttons.current[i] = b;
          }}
          tabIndex={i === current ? 0 : -1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => type(i)}
        >
          <span class="name">{NAMES[letter]}</span> <span class="letter" lang="cu">{letter === TITLO ? `◌${letter}` : letter}</span>
        </button>
      ))}
    </div>
  );
}
