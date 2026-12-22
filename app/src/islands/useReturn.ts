// A page may be left open while the learner goes on elsewhere: Back can bring it back just as it was left, and a tab
// may stay open for days. When it shows again, it reads again what it shows of the saved progress and settings.
import { useEffect, useRef } from "preact/hooks";

/** Calls `again` each time the page shows again after being hidden, or is brought back by Back or Forward. */
export function useReturn(again: () => void): void {
  const latest = useRef(again);
  latest.current = again;
  useEffect(() => {
    const shown = () => {
      if (document.visibilityState === "visible") latest.current();
    };
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) latest.current();
    };
    document.addEventListener("visibilitychange", shown);
    window.addEventListener("pageshow", back);
    return () => {
      document.removeEventListener("visibilitychange", shown);
      window.removeEventListener("pageshow", back);
    };
  }, []);
}
