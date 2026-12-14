// The reading screen's switches: the spelling, Today's text and Interlinear (all three kept in the
// settings), and, where a chapter has two manuscripts, which one to read from (kept in the address).
import type { Settings } from "../lib/settings";
import type { Manuscript } from "../lib/types";

type Props = {
  spelling: Settings["spelling"];
  today: boolean;
  interlinear: boolean;
  onChange: (patch: Partial<Pick<Settings, "spelling" | "today" | "interlinear">>) => void;
  /** The chapter's manuscripts with their titles; the choice appears only when there are two. */
  manuscripts: { id: Manuscript; title: string }[];
  ms?: Manuscript;
  onMs: (ms: Manuscript | undefined) => void;
};

export default function Switches(p: Props) {
  return (
    <div class="bar">
      <span class="seg" role="group" aria-label="Spelling">
        <button type="button" aria-pressed={p.spelling === "reading"} onClick={() => p.onChange({ spelling: "reading" })}>
          Reading spelling
        </button>
        <button type="button" aria-pressed={p.spelling === "manuscript"} onClick={() => p.onChange({ spelling: "manuscript" })}>
          Manuscript
        </button>
      </span>
      <button type="button" class="tog" aria-pressed={p.today} onClick={() => p.onChange({ today: !p.today })}>
        Today's text
      </button>
      <button type="button" class="tog" aria-pressed={p.interlinear} onClick={() => p.onChange({ interlinear: !p.interlinear })}>
        Interlinear
      </button>
      {p.manuscripts.length > 1 && (
        <label class="pick">
          <span>Read from</span>
          <select
            aria-label="Read from"
            value={p.ms ?? ""}
            onChange={(e) => p.onMs(((e.currentTarget as HTMLSelectElement).value || undefined) as Manuscript | undefined)}
          >
            <option value="">Main text</option>
            {p.manuscripts.map((m) => (
              <option key={m.id} value={m.id}>{m.title}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
