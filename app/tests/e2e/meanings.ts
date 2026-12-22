// Our meanings as the end-to-end tests serve them: the fixture in place of content/meanings.json, or no file at
// all. Not a spec: the specs import it. A check that a meaning is absent is only worth making once the file has been
// answered (or has failed) and the page has drawn: an absent meaning also reads as absent before the file arrives.
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

export const FILE = "**/content/meanings.json";
export const FATHER = "L18ab257755"; // отьць
export const MEANINGS = JSON.parse(readFileSync(new URL("./fixtures/meanings.json", import.meta.url), "utf8"));
export const NOT_CHECKED = "Not yet checked by a specialist";
export const DODSON = "Dodson's Greek–English lexicon, not yet checked";

/** Serves the fixture of our meanings in place of the site's file. */
export const serveMeanings = (page: Page, body: object = MEANINGS) => page.route(FILE, (route) => route.fulfill({ json: body }));

/**
 * Serves our meanings file with no meanings in it, as before any of ours was checked: for the tests about a word without one,
 * whatever the course has checked since.
 */
export const noMeanings = (page: Page) => serveMeanings(page, { ...MEANINGS, words: {} });

/** Makes the meanings file unreachable, as when it isn't saved on this device. */
export const failMeanings = (page: Page) => page.route(FILE, (route) => route.abort());

/** Resolves when the meanings request has been answered. Start it before the action that makes the request. */
export const answered = (page: Page) => page.waitForResponse(FILE);

/** Resolves when the meanings request has failed. Start it before the action that makes the request. */
export const failed = (page: Page) => page.waitForEvent("requestfailed", (r) => r.url().includes("/content/meanings.json"));

/** Lets what the page does after a file arrives run: its promises, then two frames and a timer. */
export const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50)))));
