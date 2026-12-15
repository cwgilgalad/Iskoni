// A table that may be wider than the screen. Its frame scrolls on its own, and while the table is
// wider than the frame, the frame takes the keyboard focus, named after the table, so a person
// without a mouse or a touch screen can scroll it with the arrow keys (WCAG 2.1.1). A table that
// fits is no stop on the way.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

type Props = { labelledBy: string; children: ComponentChildren };

export default function TableWrap({ labelledBy, children }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = frame.current!;
    const check = () => setScrolls(el.scrollWidth > el.clientWidth);
    check();
    // the frame changes with the screen, the table with its fonts and contents
    const watch = new ResizeObserver(check);
    watch.observe(el);
    for (const child of Array.from(el.children)) watch.observe(child);
    return () => watch.disconnect();
  }, []);
  return (
    <div
      ref={frame}
      class="table-wrap"
      tabIndex={scrolls ? 0 : undefined}
      role={scrolls ? "group" : undefined}
      aria-labelledby={scrolls ? labelledBy : undefined}
    >
      {children}
    </div>
  );
}
