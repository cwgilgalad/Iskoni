import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

// The twelve texts of the catalog, with their licenses.
const TEXTS = [
  ["Codex Marianus", "CC BY-NC-SA 4.0"],
  ["Codex Zographensis", "CC BY-NC-SA 4.0"],
  ["Sinai Psalter (Psalterium Sinaiticum)", "CC BY-NC-SA 4.0"],
  ["Codex Suprasliensis", "CC BY-NC-SA 4.0"],
  ["Greek New Testament (Tischendorf, 1869)", "CC BY-NC-SA 4.0"],
  ["Patriarchal Text (Antoniades)", "Public domain"],
  ["Brenton's Greek Septuagint", "Public domain"],
  ["Elizabeth Bible", "GPL-3.0"],
  ["King James Version", "Public domain (under Crown copyright in the UK only)"],
  ["World English Bible", "Public domain"],
  ["Brenton's English Septuagint", "Public domain"],
  ["Brenton's English Septuagint, updated (LXX2012)", "Public domain"],
] as const;

const LINKS = [
  ["Treebank data", "downloads/iskoni-data-treebank.zip"],
  ["Ponomar data", "downloads/iskoni-data-ponomar.zip"],
  ["Public-domain data", "downloads/iskoni-data-public.zip"],
  ["The catalog", "data/catalog.json"],
  ["treebank license", "data/treebank/LICENSE.txt"],
  ["Ponomar license", "data/ponomar/LICENSE.txt"],
  ["public-domain notice", "data/public/README.txt"],
  ["content license", "content/LICENSE.txt"],
] as const;

test("the sources page credits every text in the catalog", async ({ page, request }) => {
  const catalog = await (await request.get("data/catalog.json")).json();
  expect(Object.keys(catalog.texts)).toHaveLength(TEXTS.length);
  await page.goto("sources/");
  await expect(page).toHaveTitle("Sources and licenses · Iskoni");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sources and licenses");
  const entries = page.locator(".text");
  await expect(entries).toHaveCount(TEXTS.length);
  for (const [title, license] of TEXTS) {
    await expect(entries.filter({ has: page.getByRole("heading", { name: title, exact: true }) })).toContainText(license);
  }
  // the people who made the treebank's texts
  const marianus = entries.filter({ has: page.getByRole("heading", { name: "Codex Marianus", exact: true }) });
  await expect(marianus).toContainText("Vatroslav Jagić");
  await expect(marianus).toContainText("Hanne Eckhoff (editor)");
  // Today's text is the Elizabeth Bible, and the page says so
  const elis = entries.filter({ has: page.getByRole("heading", { name: "Elizabeth Bible", exact: true }) });
  await expect(elis).toContainText("Today's text: the Church Slavonic Bible in its 1751 revision.");
  // the other sources, the typefaces, the app's license and ours
  const main = page.locator("main");
  for (const name of ["Robinson–Pierpont", "Dodson's Greek–English lexicon", "Monomakh", "Noto Serif", "Gentium Plus", "SIL Open Font License", "GPL-3.0", "CC BY-SA 4.0"]) {
    await expect(main).toContainText(name);
  }
  // and who publishes it, on the page and in its head
  await expect(main).toContainText("Iskoni is published by Varangian Forge.");
  await expect(page.locator('meta[name="publisher"]')).toHaveAttribute("content", "Varangian Forge");
});

test("the sources page links to the license files and the downloads", async ({ page, request }) => {
  await page.goto("sources/");
  for (const [name, path] of LINKS) {
    await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute("href", new RegExp(`/${path.replace(/\./g, "\\.")}$`));
    expect((await request.get(path)).status(), path).toBe(200);
  }
});

test("each data download holds its own folder, whole, with its license", async ({ request }, info) => {
  test.skip(info.project.name !== "chromium", "the files are the same for every device");
  const data = fileURLToPath(new URL("../../dist/data/", import.meta.url));
  for (const [folder, notice] of [["treebank", "LICENSE.txt"], ["ponomar", "LICENSE.txt"], ["public", "README.txt"]]) {
    const response = await request.get(`downloads/iskoni-data-${folder}.zip`);
    expect(response.status()).toBe(200);
    const files = unzipSync(new Uint8Array(await response.body()));
    const served = readdirSync(join(data, folder), { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => relative(data, join(e.parentPath, e.name)).split(sep).join("/"));
    expect(Object.keys(files).sort()).toEqual(served.sort());
    expect(Buffer.from(files[`${folder}/${notice}`]).equals(await (await request.get(`data/${folder}/${notice}`)).body())).toBe(true);
  }
});

test.describe("at 320 pixels wide", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("the sources page fits", async ({ page }) => {
    await page.goto("sources/");
    await expect(page.locator(".text")).toHaveCount(TEXTS.length);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});

test("the sources page links the license notices of the code the app includes", async ({ page, request }) => {
  await page.goto("sources/");
  const link = page.getByRole("link", { name: "the licenses of the code it includes" });
  const response = await request.get(new URL((await link.getAttribute("href"))!, page.url()).href);
  expect(response.status()).toBe(200);
  const text = await response.text();
  // the pages' scripts, the loader Astro writes into each page, and the service worker
  for (const name of [
    "preact", "@preact/signals", "@preact/signals-core", "@astrojs/preact", "@astrojs/preact-renderer", "vite", "astro",
    "workbox-core", "workbox-precaching", "workbox-routing", "workbox-strategies",
  ]) {
    expect(text).toMatch(new RegExp(`^Package: ${name} \\S+ \\(MIT\\)$`, "m"));
  }
  expect(text).toContain("The above copyright notice and this permission notice shall be included");
});

test("the Sources page names the sources the second AI checks against", async ({ page }) => {
  await page.goto("sources/");
  const checked = page.locator("main");
  await expect(checked.getByRole("link", { name: "Slovník jazyka staroslověnského" })).toHaveAttribute("href", /gorazd\.org/);
  await expect(checked.getByRole("link", { name: "Православная энциклопедия" })).toHaveAttribute("href", /pravenc\.ru/);
  await expect(checked.getByRole("link", { name: "Православная энциклопедия" })).toHaveAttribute("lang", "ru");
  await expect(checked.getByRole("link", { name: /the second AI's brief/ })).toHaveAttribute("href", /\/docs\/checking\/ai-check\.md$/);
});
