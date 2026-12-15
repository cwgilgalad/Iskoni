// Which of our own course items a learner sees, and what each says about how it was checked.
// "Drafts never appear in the public app": a draft shows only in the review build, made with
// PUBLIC_ISKONI_DRAFTS=1. An item a second AI has checked against published sources shows, saying
// that no specialist has checked it yet (your choice of 15 December 2026); a specialist can mark it
// checked later. A note never claims more checking than its record shows.
import type { Checked, Status } from "./types";

export type { Checked, Status };

/** Whether this is the review build, which shows drafts. */
export const DRAFTS = import.meta.env.PUBLIC_ISKONI_DRAFTS === "1";

const PUBLIC: ReadonlySet<string> = new Set(["ai-checked", "checked"]);

export function isShown(item: { status: Status }, drafts: boolean = DRAFTS): boolean {
  return PUBLIC.has(item.status) || (drafts && item.status === "draft");
}

/** What an item says about its checking: "Not yet checked by a specialist", or who checked it against what. */
export function statusNote(item: { status: Status; checked?: Checked }): string {
  if (item.status === "draft") return "Draft: not checked";
  const c = item.checked;
  if (item.status === "ai-checked" || c?.by === "ai") return "Not yet checked by a specialist";
  return c?.name ? `Checked by ${c.name} against ${c.refs.join("; ")}` : "Checked by a specialist";
}

/** One line for a step, from the items it shows; nothing when it shows none. */
export function stepNote(items: readonly { status: Status }[], drafts: boolean = DRAFTS): string | undefined {
  const shown = items.filter((i) => isShown(i, drafts));
  if (!shown.length) return undefined;
  if (shown.some((i) => i.status === "draft")) return "Includes drafts";
  if (shown.some((i) => i.status === "ai-checked")) return "Not yet checked by a specialist";
  return "Checked by a specialist";
}
