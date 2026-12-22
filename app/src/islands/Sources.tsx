// The catalog's texts on the sources page, each with what it gives, its date, its license and the
// credits of its source file. The rest of the page is fixed, in sources.astro.
import { loadCatalog } from "../lib/data";
import { pageUrl } from "../lib/refs";
import { creditLines, licenseFile, textGroups } from "../lib/sources";
import DataError from "./DataError";
import { useLazy } from "./useLazy";

const OFFLINE_LIST = "The list of texts isn't saved for offline reading yet. Connect to the internet to see it.";

export default function Sources() {
  const catalog = useLazy(loadCatalog, true);
  if (catalog.error !== undefined) return <DataError error={catalog.error} onRetry={catalog.retry} offlineText={OFFLINE_LIST} />;
  if (!catalog.value) return <p class="soft">Loading the list of texts…</p>;
  return (
    <>
      {textGroups(catalog.value.texts).map((g) => (
        <section key={g.name} class="text-group">
          <h2>{g.name}</h2>
          <ul class="texts">
            {g.texts.map(([id, t]) => {
              const file = licenseFile(t.license);
              const lines = t.credits ? creditLines(t.credits) : [];
              return (
                <li key={id} class="text">
                  <h3>{t.title}</h3>
                  <p>{/[.!?]$/.test(t.role) ? t.role : `${t.role}.`}</p>
                  <p class="soft">
                    {t.date} · {file ? <a href={pageUrl(`data/${file}`)}>{t.license}</a> : t.license}
                  </p>
                  {lines.length > 0 && (
                    <dl class="credits">
                      {lines.map((l) => (
                        <div key={l.what}>
                          <dt>{l.what}</dt>
                          <dd>{l.text}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
