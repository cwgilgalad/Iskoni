// "Read offline", on the settings page. Every chapter opened is kept already; here a whole
// collection is downloaded at once: the Gospels, the Psalter, or the dictionary with search.
import { useEffect, useState } from "preact/hooks";
import { loadCatalog } from "../lib/data";
import { collections, formatSize, keptPaths, loadDataFiles, saveFiles, type Collection, type CollectionName } from "../lib/offline";
import { STANDALONE } from "../lib/standalone";
import DataError from "./DataError";

const ORDER: CollectionName[] = ["gospels", "psalter", "dictionary"];
const NAMES: Record<CollectionName, string> = { gospels: "the Gospels", psalter: "the Psalter", dictionary: "the dictionary and search" };
const SAVED: Record<CollectionName, string> = {
  gospels: "The Gospels are saved for offline reading.",
  psalter: "The Psalter is saved for offline reading.",
  dictionary: "The dictionary and search are saved for offline reading.",
};
const OFFLINE_LIST = "The list of what can be downloaded isn't saved on this device yet. Connect to the internet to see it.";
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Loaded = { sets: Record<CollectionName, Collection>; kept: Set<string> };
type Running = { name: CollectionName; done: number; total: number };
type Failed = { name: CollectionName; failed: number; full: boolean };

export default function OfflinePanel() {
  return STANDALONE ? <Whole /> : <Downloads />;
}

/** In the copy that opens from its folder, everything is on the device already. */
function Whole() {
  return (
    <section class="offline" id="offline" aria-labelledby="offline-heading">
      <h2 id="offline-heading">Read offline</h2>
      <p>This copy of Iskoni is on your device, whole: every text, the dictionary and search work without the internet.</p>
    </section>
  );
}

function Downloads() {
  const [supported, setSupported] = useState<boolean>();
  const [loaded, setLoaded] = useState<Loaded>();
  const [error, setError] = useState<unknown>();
  const [attempt, setAttempt] = useState(0);
  const [running, setRunning] = useState<Running>();
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState<Failed>();

  useEffect(() => {
    if (!("caches" in window) || !("serviceWorker" in navigator)) {
      setSupported(false);
      return;
    }
    let live = true;
    setError(undefined);
    // a browser that has the cache but won't open it (some private windows) can't keep texts either
    keptPaths().then(
      (kept) => {
        if (!live) return;
        setSupported(true);
        Promise.all([loadCatalog(), loadDataFiles()]).then(
          ([catalog, files]) => live && setLoaded({ sets: collections(catalog, files), kept }),
          (e) => live && setError(e),
        );
      },
      () => live && setSupported(false),
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  const download = async (name: CollectionName) => {
    if (!loaded || running) return;
    // asks the browser not to clear what is saved when space runs low, or after weeks without a visit
    navigator.storage?.persist?.().catch(() => {});
    const missing = loaded.sets[name].paths.filter((p) => !loaded.kept.has(p));
    setFailed(undefined);
    setStatus(`Saving ${NAMES[name]}…`);
    setRunning({ name, done: 0, total: missing.length });
    let done = 0;
    const result = await saveFiles(missing, () => setRunning({ name, done: ++done, total: missing.length }));
    const kept = await keptPaths().catch(() => loaded.kept);
    setLoaded({ sets: loaded.sets, kept });
    setRunning(undefined);
    if (result.failed) {
      setStatus("");
      setFailed({ name, ...result });
    } else {
      setStatus(SAVED[name]);
      // its button is gone: the collection's line takes the focus
      document.getElementById(`offline-${name}`)?.focus();
    }
  };

  return (
    <section class="offline" id="offline" aria-labelledby="offline-heading">
      <h2 id="offline-heading">Read offline</h2>
      <p>
        Every chapter you open is kept on this device, so it opens again without the internet. To have a whole collection with
        you offline, download it.
      </p>
      {supported === false ? (
        <p>This browser can't keep texts for offline reading.</p>
      ) : error !== undefined ? (
        <DataError error={error} onRetry={() => setAttempt((a) => a + 1)} offlineText={OFFLINE_LIST} />
      ) : !loaded ? (
        <p class="soft">Loading…</p>
      ) : (
        <>
          <ul class="collections">
            {ORDER.map((name) => {
              const { paths, bytes } = loaded.sets[name];
              const have = paths.filter((p) => loaded.kept.has(p)).length;
              const all = have === paths.length;
              return (
                <li id={`offline-${name}`} tabIndex={-1} key={name}>
                  <span class="what">{capital(NAMES[name])}</span>{" "}
                  <span class="size soft">{formatSize(bytes)}</span>{" "}
                  <span class="state">{all ? "Saved for offline reading" : have ? `${have} of ${paths.length} files saved` : "Not saved"}</span>
                  {!all && (
                    <>
                      {" "}
                      <button type="button" aria-disabled={running ? "true" : undefined} onClick={() => void download(name)}>
                        Download {NAMES[name]}
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          <p class="soft note">Each size is the room it takes on this device. The download itself is smaller.</p>
          {running && (
            <p class="progress">
              <progress max={running.total} value={running.done} aria-label={`Saving ${NAMES[running.name]}`} />{" "}
              <span class="soft">
                {running.done} of {running.total} files
              </span>
            </p>
          )}
          <p role="status" class="done">
            {status}
          </p>
          {failed && (
            <div role="alert" class="failed">
              <p>
                {failed.failed === 1 ? "1 file couldn't be saved." : `${failed.failed} files couldn't be saved.`}{" "}
                {failed.full ? "This device may be out of room." : "Check the connection and try again."}
              </p>
              <button type="button" onClick={() => void download(failed.name)}>
                Try again
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
