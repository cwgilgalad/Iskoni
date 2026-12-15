// "Report a mistake": a prefilled GitHub issue naming what is wrong and where, with the versions of
// the app and the data, so a report can be matched to what the reader saw. Reports go to GitHub
// issues only; the same text can be copied instead.
import { pageUrl } from "./refs";
import { readByScript, STANDALONE } from "./standalone";

export const REPO = "https://github.com/cwgilgalad/Iskoni";

export type Report = {
  what: string; // "word note"
  where: string; // "Matthew 6:9"
  ids: string[]; // the data's ids for what is reported
  shown: string; // the text as the reader saw it
  page: string; // the page's address
  app: string; // version.json's commit
  data: string; // version.json's data hash
};

export function reportText(r: Report): string {
  const where = r.ids.length ? `${r.where} (${r.ids.join(", ")})` : r.where;
  return `What: ${r.what}\nWhere: ${where}\nShown: ${r.shown}\nPage: ${r.page}\nApp: ${r.app} · Data: ${r.data}\n\nWhat's wrong:\n`;
}

export function reportUrl(r: Report): string {
  const title = `Mistake: ${r.shown}, ${r.where}`;
  return `${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(reportText(r))}`;
}

export type Version = { app: string; data: string };
const UNKNOWN: Version = { app: "unknown", data: "unknown" };
let version: Promise<Version> | undefined;

/** The app's and the data's versions (public/version.json), fetched once; "unknown" if they can't be read. */
export function loadVersion(): Promise<Version> {
  version ??= (STANDALONE ? (readByScript("version.json") as Promise<Partial<Version>>) : fetch(pageUrl("version.json"))
    .then((r): Promise<Partial<Version>> | Partial<Version> => (r.ok ? r.json() : {})))
    .then((v) => ({ app: v.app ?? UNKNOWN.app, data: v.data ?? UNKNOWN.data }))
    .catch(() => UNKNOWN);
  return version;
}
