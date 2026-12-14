// A file loaded the first time it is wanted and then kept; after a failure, retry loads it again.
import { useEffect, useState } from "preact/hooks";

export type Lazy<T> = { value?: T; error?: unknown; retry: () => void };

export function useLazy<T>(load: () => Promise<T>, wanted: boolean): Lazy<T> {
  const [value, setValue] = useState<T>();
  const [error, setError] = useState<unknown>();
  const [attempt, setAttempt] = useState(0);
  const has = value !== undefined;
  useEffect(() => {
    if (!wanted || has) return;
    let live = true;
    setError(undefined);
    load().then(
      (v) => live && setValue(() => v),
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
  }, [wanted, has, attempt]);
  return { value, error, retry: () => setAttempt((a) => a + 1) };
}
