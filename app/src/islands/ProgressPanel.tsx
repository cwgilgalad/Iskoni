// "Your progress", on the settings page: saving progress to a file and loading it from one, on this device or
// another, and where progress is kept. The file is downloaded through a Blob link, which works in the copy that opens
// from its folder too.
import { useEffect, useRef, useState } from "preact/hooks";
import { backupName, importBackup, makeBackup, readBackup, type ReadBackup } from "../lib/backup";
import { openProgress, PAGE_ONLY, type Progress } from "../lib/progress";
import { loadVersion } from "../lib/report";
import { readSettings, settingsStore, type Settings } from "../lib/settings";

const NEWER = "This file was made by a newer Iskoni. Reload Iskoni to get the newest version, then load the file again.";
const NOT_ISKONI = "This file isn't an Iskoni progress file. Nothing was changed.";
const IPHONE =
  "On an iPhone, Safari can clear a site's data after about a week without a visit. Adding Iskoni to your Home Screen keeps it, and saving to a file keeps a copy.";
/** Far more than any learner's progress: a file this large was chosen by mistake, and isn't read. */
const LARGEST = 20 * 1024 * 1024;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function loaded(n: { cards: number; chapters: number }, skipped: number): string {
  const done = `Loaded ${plural(n.cards, "card")} and ${plural(n.chapters, "chapter")}.`;
  if (!skipped) return done;
  return `${done} ${skipped === 1 ? "One entry in the file was damaged, and was left out." : `${skipped} entries in the file were damaged, and were left out.`}`;
}

/** Downloads the text as a file of the name given. */
function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  // a browser may read the file after the click has returned
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export default function ProgressPanel({ onSettings }: { onSettings: (s: Settings) => void }) {
  const [store, setStore] = useState<Progress>();
  const [persisted, setPersisted] = useState<boolean>();
  const [said, setSaid] = useState("");
  const busy = useRef(false);
  const [working, setWorking] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void openProgress().then(async (p) => {
      setStore(p);
      setPersisted(await p.meta<boolean>("persisted").catch(() => undefined));
    });
  }, []);

  /** Runs one save or load at a time. */
  const run = async (work: (p: Progress) => Promise<string>) => {
    if (!store || busy.current) return;
    busy.current = true;
    setWorking(true);
    try {
      setSaid(await work(store));
    } catch {
      setSaid("That didn't work on this device. Try again.");
    } finally {
      busy.current = false;
      setWorking(false);
    }
  };

  const save = () =>
    run(async (p) => {
      const now = new Date();
      let text: string;
      try {
        const { app } = await loadVersion();
        text = JSON.stringify(await makeBackup(p, readSettings(settingsStore()), now, app), null, 1);
      } catch {
        return "Your progress couldn't be read, so no file was saved. Reload the page and try again.";
      }
      const name = backupName(now);
      download(text, name);
      await p.setMeta("exported", now.getTime()).catch(() => undefined);
      return `Saved as ${name}.`;
    });

  const load = (chosen: File) =>
    run(async (p) => {
      let read: ReadBackup;
      try {
        read = chosen.size > LARGEST ? { ok: false, why: "not-iskoni" } : readBackup(await chosen.text());
      } catch {
        return "The file couldn't be read. Nothing was changed.";
      }
      if (!read.ok) return read.why === "newer" ? NEWER : NOT_ISKONI;
      try {
        const n = await importBackup(p, read.backup);
        onSettings(read.backup.settings);
        return loaded(n, read.skipped);
      } catch {
        // loading again is safe: a file merges into the same progress however often it is loaded
        return "The file couldn't be loaded on this device. Try again.";
      }
    });

  const off = !store || working;
  return (
    <section class="your-progress" id="your-progress" aria-labelledby="your-progress-heading">
      <h2 id="your-progress-heading">Your progress</h2>
      <p>Save your review cards, the chapter steps you've done and these settings to a file, to keep a copy or to load them on another device.</p>
      {store && (
        <p>
          {store.kept === "page" ? PAGE_ONLY : "Your progress is kept in this browser, on this device."}
          {persisted === true && " The browser has agreed to keep it."}
          {persisted === false && " The browser hasn't agreed to keep it, so it may clear it when the device runs short of space."}
        </p>
      )}
      <p class="note soft">{IPHONE}</p>
      <div class="actions">
        <button type="button" aria-disabled={off} onClick={() => void save()}>
          Save my progress to a file
        </button>
        <button type="button" aria-disabled={off} onClick={() => !off && file.current?.click()}>
          Load progress from a file
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const input = e.currentTarget;
            const chosen = input.files?.[0];
            input.value = ""; // so that choosing the same file again loads it again
            if (chosen) void load(chosen);
          }}
        />
      </div>
      <p class="said" role="status">
        {said}
      </p>
    </section>
  );
}
