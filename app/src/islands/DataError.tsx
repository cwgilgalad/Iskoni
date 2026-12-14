// What a screen shows when a file it needs can't be loaded: which file, the reason when there is
// one, and a way to try again. Never a blank page or a spinner that never stops.
import { DataError as LoadError } from "../lib/data";

/** Offline and not saved: Task 12's offline reading makes this rare. */
export const OFFLINE_CHAPTER =
  "This chapter isn't saved for offline reading yet. Connect to the internet to open it, or download the Gospels or the Psalter for offline reading.";

type Props = { error: unknown; onRetry: () => void; offlineText?: string };

export default function DataError({ error, onRetry, offlineText = OFFLINE_CHAPTER }: Props) {
  const failed = error instanceof LoadError ? error : undefined;
  return (
    <div class="data-error" role="alert">
      {failed?.offline ? (
        <p>{offlineText}</p>
      ) : failed ? (
        <p>A file this page needs couldn't be loaded{failed.status ? ` (the server answered ${failed.status})` : ""}.</p>
      ) : (
        <p>Something went wrong while showing this page.</p>
      )}
      {failed && (
        <p class="soft">
          File: <code>{failed.path}</code>
        </p>
      )}
      <button type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
