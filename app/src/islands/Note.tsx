// The frame every word note shares: a dialog named by the word, next to the word above 640 pixels and
// a sheet at the bottom of the screen at 640 or below. Focus moves into it; Escape, the close button
// or a tap outside closes it, and focus goes back to the word. It ends with "Report a mistake".
import type { ComponentChildren, RefObject } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { loadVersion, reportText, reportUrl, type Report, type Version } from "../lib/report";
import Cu from "./Cu";

export type NoteReport = Omit<Report, "app" | "data">;

type Props = {
  wordId: string; // the word's data-id in the passage
  kind: "old" | "today"; // which typeface its Slavonic takes
  within: RefObject<HTMLElement | null>; // the positioned element the note is placed in
  form: string; // the word as shown, which names the note
  report: NoteReport;
  onClose: (returnFocus: boolean) => void;
  children: ComponentChildren;
};

const SHEET = "(max-width: 640px)";
const GAP = 6; // between the word and the note
const MARGIN = 12; // between the note and the edge of the page

const wordEl = (root: HTMLElement | null, id: string) => root?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`) ?? null;

export default function Note({ wordId, kind, within, form, report, onClose, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState(() => matchMedia(SHEET).matches);
  const labelId = `note-${wordId.replace(/[^\w-]/g, "-")}`;

  // Next to the word, kept inside the page; a sheet needs no placing
  const place = () => {
    const el = box.current;
    const root = within.current;
    const word = wordEl(root, wordId);
    if (!el || !root || !word) return;
    if (sheet) {
      el.style.left = el.style.top = "";
      return;
    }
    const r = root.getBoundingClientRect();
    const w = word.getBoundingClientRect();
    const left = Math.max(MARGIN, Math.min(w.left - r.left, root.clientWidth - el.offsetWidth - MARGIN));
    el.style.left = `${left}px`;
    el.style.top = `${w.bottom - r.top + GAP}px`;
  };
  useLayoutEffect(place);

  useEffect(() => {
    const media = matchMedia(SHEET);
    const onMedia = () => setSheet(media.matches);
    media.addEventListener("change", onMedia);
    addEventListener("resize", place);
    return () => {
      media.removeEventListener("change", onMedia);
      removeEventListener("resize", place);
    };
  });

  // Focus moves into the note, which comes into view; a sheet makes room so the word stays visible
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (!sheet) {
      el.scrollIntoView({ block: "nearest" });
      return;
    }
    const word = wordEl(within.current, wordId)?.getBoundingClientRect();
    const room = innerHeight - el.offsetHeight - MARGIN;
    if (word && word.bottom > room) scrollBy({ top: word.bottom - room });
  }, [wordId]);

  // Escape, or a tap outside the note (a word's tap opens that word's note instead)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose(true);
    };
    const onClick = (e: MouseEvent) => {
      if (box.current && e.composedPath().includes(box.current)) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("button.w")) return;
      // focus goes back to the word unless the tap was on something that takes focus itself
      onClose(!target?.closest("a[href], button, input, select, textarea, [tabindex]"));
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [onClose]);

  return (
    <div class={`note ${kind}${sheet ? " sheet" : ""}`} role="dialog" aria-labelledby={labelId} tabIndex={-1} ref={box}>
      <div class="head">
        <h2 class="form" id={labelId}>
          <Cu text={form} />
        </h2>
        <button type="button" class="x" aria-label="Close" onClick={() => onClose(true)}>
          ×
        </button>
      </div>
      {children}
      <ReportLinks report={report} />
    </div>
  );
}

function ReportLinks({ report }: { report: NoteReport }) {
  const [version, setVersion] = useState<Version>();
  const [copied, setCopied] = useState<"yes" | "no">();
  useEffect(() => {
    let live = true;
    loadVersion().then((v) => live && setVersion(v));
    return () => {
      live = false;
    };
  }, []);
  const full: Report = { ...report, app: version?.app ?? "unknown", data: version?.data ?? "unknown" };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reportText(full));
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  };
  return (
    <div class="report">
      <a href={reportUrl(full)} target="_blank" rel="noopener noreferrer">
        Report a mistake
      </a>
      <button type="button" class="copy" onClick={copy}>
        Copy the report
      </button>
      <span class="soft" role="status">
        {copied === "yes" ? "Copied." : copied === "no" ? "Couldn't copy. Select the report below and copy it." : ""}
      </span>
      {copied === "no" && <textarea readOnly rows={7} aria-label="The report" value={reportText(full)} />}
    </div>
  );
}
