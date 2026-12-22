// The way on from a finished step of a chapter: a link to the step after it. The button that finished the step goes when
// it is pressed, so focus then moves to this line (`focus`), and not to the link itself: Enter held down would follow it.
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Step } from "../lib/course";
import { chapterUrl } from "../lib/refs";

const TO = { words: "the new words", reading: "the reading", exercises: "the exercises", check: "the chapter check" };

export default function WayOn({ n, to, focus }: { n: number; to: Exclude<Step, "lesson">; focus?: boolean }) {
  const line = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (focus) line.current?.focus();
  }, [focus]);
  return (
    <p class="go" tabIndex={-1} ref={line}>
      <a href={chapterUrl(n, to)}>Go on to {TO[to]}</a>
    </p>
  );
}
