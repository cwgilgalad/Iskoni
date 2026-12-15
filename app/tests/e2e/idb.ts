// The learner's progress as the end-to-end tests see it: the review cards in IndexedDB ("iskoni"), read and put
// directly, as on another visit. Not a spec: the specs import it.
import type { Page } from "@playwright/test";

export type SavedCard = { id: string; kind: string; lemma: string; from: string; ctx?: unknown; reps: number; state: number; due: number };

/** The review cards kept on the device, by id. */
export const cards = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, SavedCard>>((done, fail) => {
        const open = indexedDB.open("iskoni");
        open.onerror = () => fail(open.error);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains("cards")) {
            db.close();
            return done({});
          }
          const all = db.transaction("cards").objectStore("cards").getAll();
          all.onerror = () => fail(all.error);
          all.onsuccess = () => {
            db.close();
            done(Object.fromEntries(all.result.map((c) => [c.id, c])));
          };
        };
      }),
  );

/** Puts cards on the device, as if reviewed on another visit; false until a page has made the store. */
export const putCards = (page: Page, list: object[]) =>
  page.evaluate(
    (list) =>
      new Promise<boolean>((done, fail) => {
        const open = indexedDB.open("iskoni");
        open.onerror = () => fail(open.error);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains("cards")) {
            db.close();
            return done(false);
          }
          const tx = db.transaction("cards", "readwrite");
          for (const c of list) tx.objectStore("cards").put(c);
          tx.oncomplete = () => {
            db.close();
            done(true);
          };
          tx.onerror = () => fail(tx.error);
        };
      }),
    list,
  );
