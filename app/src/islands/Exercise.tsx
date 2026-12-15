// One exercise or check question at a time, after the approved mockup (docs/design/site/mockups/chapter-review-v1.html):
// how far along it is, the prompt, the verses it is about, and the way to answer it: options as buttons, a box with the
// letter keyboard, the words of the verses to tap, or an English box whose text is compared with the model answer.
// Every answer, right or wrong, is explained in a polite live region, with "Report a mistake" for the item and "Next".
// Series asks a list of them in turn and gives the results at the end.
import { Fragment, type ComponentChildren } from "preact";
import { useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { findWord } from "../lib/cards";
import { plainText } from "../lib/course";
import { checkChoice, checkFind, checkTyped, selfGrade, type Feedback } from "../lib/exercise";
import { pageUrl } from "../lib/refs";
import type { Settings } from "../lib/settings";
import { oldShown } from "../lib/shown";
import { statusNote } from "../lib/status";
import type { Catalog, Exercise as Item, OldChapter } from "../lib/types";
import Cu from "./Cu";
import Inline from "./Inline";
import Keyboard from "./Keyboard";
import Passage from "./Passage";
import ReportLinks from "./ReportLinks";

/** An item, and the chapter whose file it comes from. */
export type Asked = { item: Item; n: number };

type Common = {
  /** What an item is called: "Exercise 2 of 6", "Question 2 of 10". */
  noun: "Exercise" | "Question";
  /** The part of its chapter an item belongs to, which a report names. */
  part: "exercises" | "check";
  catalog: Catalog;
  spelling: Settings["spelling"];
};

/** An answer: its result and explanation, and the option or word picked. */
type Answered = Feedback & { pick?: number | string };

type Props = Common & {
  asked: Asked;
  at: number;
  of: number;
  /** Whether the item takes focus as it is drawn: every item after the first, and a first one a button started. */
  focus: boolean;
  last: boolean;
  onNext: (right: boolean) => void;
};

export default function Exercise({ asked, at, of, noun, part, catalog, spelling, focus, last, onNext }: Props) {
  const { item, n } = asked;
  const [answered, setAnswered] = useState<Answered>();
  // The verses' chapter, once the passage has it: a find exercise names its answers from it
  const [ch, setCh] = useState<OldChapter>();
  const q = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const promptId = useId();

  useLayoutEffect(() => {
    if (focus) q.current?.focus();
  }, []);
  useLayoutEffect(() => {
    if (answered) next.current?.focus();
  }, [answered]);

  const answer = (a: Answered) => {
    if (!answered) setAnswered(a);
  };
  const pick =
    item.kind === "find"
      ? {
          onPick: (t: string) => answer({ ...checkFind(item, t), pick: t }),
          answered: answered && { picked: String(answered.pick), right: item.answers },
        }
      : undefined;

  return (
    <div class="exercise">
      <div class="q" tabIndex={-1} ref={q}>
        <p class="count">
          {noun} {at} of {of}
        </p>
        <p class="prompt" id={promptId}>
          <Inline text={item.prompt} />
        </p>
      </div>
      {item.show && (
        <div class="example">
          <Passage passage={item.show} catalog={catalog} spelling={spelling} pick={pick} onReady={setCh} />
        </div>
      )}
      {(item.kind === "choose" || item.kind === "grammar" || item.kind === "greek") && (
        <div class="opts" role="group" aria-labelledby={promptId}>
          {item.options.map((o, i) => (
            <button
              key={i}
              type="button"
              class={answered && o.right ? "opt right" : answered?.pick === i ? "opt wrong" : "opt"}
              disabled={!!answered}
              onClick={() => answer({ ...checkChoice(item, i), pick: i })}
            >
              <Inline text={o.text} />
            </button>
          ))}
        </div>
      )}
      {item.kind === "type" && <Typed answered={!!answered} onCheck={(text) => answer(checkTyped(item, text))} />}
      {item.kind === "translate" && <Translate model={item.model} answered={!!answered} onGrade={(same) => answer(selfGrade(item, same))} />}
      <div class={answered ? `fb ${answered.right ? "right" : "wrong"}` : "fb"} role="status">
        {answered && (
          <>
            <strong>{answered.right ? "Right." : "Not quite."}</strong> <Inline text={answered.why} />
            {!answered.right && <TheAnswer item={item} ch={ch} spelling={spelling} />}
          </>
        )}
      </div>
      <p class="status soft">
        {statusNote(item)} · <a href={pageUrl("sources/#checked")}>How the course is checked</a>
      </p>
      {answered && (
        <>
          <ReportLinks
            report={{
              what: part === "check" ? "check question" : "exercise",
              where: `Chapter ${n}, ${part === "check" ? "chapter check" : "exercises"}`,
              ids: [`content/course/${String(n).padStart(2, "0")}.json`, item.id],
              shown: plainText(item.prompt),
              page: location.href,
            }}
          />
          <p class="go">
            <button type="button" class="primary" ref={next} onClick={() => onNext(answered.right)}>
              {last ? "See how you did" : "Next"}
            </button>
          </p>
        </>
      )}
    </div>
  );
}

/** The right answer, after a wrong one: the right options, the first accepted form, or the words to tap. A translation
 * has none: the model answer is shown already. */
function TheAnswer({ item, ch, spelling }: { item: Item; ch: OldChapter | undefined; spelling: Settings["spelling"] }) {
  let answers: ComponentChildren[] = [];
  if (item.kind === "choose" || item.kind === "grammar" || item.kind === "greek") {
    answers = item.options.filter((o) => o.right).map((o) => <Inline text={o.text} />);
  } else if (item.kind === "type") {
    answers = item.answers.slice(0, 1).map((a) => <Inline text={a} />);
  } else if (item.kind === "find" && ch) {
    answers = item.answers.flatMap((t) => {
      const found = findWord(ch, item.show.ms, t);
      return found ? [<Cu text={oldShown(found.words[found.at], spelling)} />] : [];
    });
  }
  if (!answers.length) return null;
  return (
    <span class="answer">
      {" "}
      {answers.length > 1 ? "The answers: " : "The answer: "}
      {answers.map((a, i) => (
        <Fragment key={i}>
          {i > 0 && ", "}
          {a}
        </Fragment>
      ))}
      .
    </span>
  );
}

/** A form typed in Slavonic, with the letters a keyboard lacks a tap away. Enter checks it. */
function Typed({ answered, onCheck }: { answered: boolean; onCheck: (text: string) => void }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  const submit = (e: Event) => {
    e.preventDefault();
    if (!answered && text.trim()) onCheck(text);
  };
  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };
  return (
    <form class="typed" onSubmit={submit}>
      <label for={id}>Your answer</label>
      <div class="box">
        <input
          id={id}
          ref={box}
          value={text}
          onInput={(e) => setText(e.currentTarget.value)}
          readOnly={answered}
          autocomplete="off"
          spellcheck={false}
          enterKeyHint="done"
        />
        {!answered && (
          <button
            type="button"
            ref={toggle}
            class="letters-toggle"
            aria-expanded={open}
            aria-controls={open ? `${id}-letters` : undefined}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setOpen((o) => !o)}
          >
            Slavonic letters
          </button>
        )}
        <button type="submit" class="secondary" disabled={answered || !text.trim()}>
          Check
        </button>
      </div>
      {open && !answered && box.current && <Keyboard id={`${id}-letters`} target={box.current} onClose={close} />}
    </form>
  );
}

/** A translation, compared with the model answer by the learner: there is no one right wording to check it against. */
function Translate({ model, answered, onGrade }: { model: string; answered: boolean; onGrade: (same: boolean) => void }) {
  const [text, setText] = useState("");
  const [compared, setCompared] = useState(false);
  const shown = useRef<HTMLParagraphElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    if (compared) shown.current?.focus();
  }, [compared]);
  return (
    <div class="translate">
      <label for={id}>Your translation</label>
      <textarea id={id} rows={3} value={text} onInput={(e) => setText(e.currentTarget.value)} readOnly={compared} />
      {compared ? (
        <>
          <p class="model" tabIndex={-1} ref={shown}>
            The model answer: <Inline text={model} />
          </p>
          <div class="opts">
            <button type="button" class="secondary" disabled={answered} onClick={() => onGrade(true)}>
              Mine says the same
            </button>
            <button type="button" class="secondary" disabled={answered} onClick={() => onGrade(false)}>
              Mine differs
            </button>
          </div>
        </>
      ) : (
        <p class="go">
          <button type="button" class="secondary" disabled={!text.trim()} onClick={() => setCompared(true)}>
            Compare with the model
          </button>
        </p>
      )}
    </div>
  );
}

type SeriesProps = Common & {
  items: Asked[];
  /** Whether the first item takes focus as it is drawn: it does when a button started the series. */
  focus: boolean;
  onEnd: (results: boolean[]) => void;
};

/** The items one at a time, each answered and explained before the next; at the end, whether each was right. */
export function Series({ items, focus, onEnd, ...common }: SeriesProps) {
  const [results, setResults] = useState<boolean[]>([]);
  const at = results.length;
  const asked = items[at];
  const next = (right: boolean) => {
    const all = [...results, right];
    setResults(all);
    if (all.length === items.length) onEnd(all);
  };
  if (!asked) return null;
  return (
    <Exercise
      key={at}
      asked={asked}
      at={at + 1}
      of={items.length}
      focus={focus || at > 0}
      last={at === items.length - 1}
      onNext={next}
      {...common}
    />
  );
}
