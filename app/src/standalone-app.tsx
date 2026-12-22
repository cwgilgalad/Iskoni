// The one script of the copy that opens from its folder (scripts/standalone.mjs bundles it into
// app.js). The site's pages bring their island to life with Astro's module loader, which a browser
// reading files from disk won't run; this does what that loader does, for every island of the page.
// In the one-file copy (scripts/single.mjs) it first puts the page the address names into the body.
import { h, hydrate, type ComponentType } from "preact";
import Chapter from "./islands/Chapter";
import Course from "./islands/Course";
import Dictionary from "./islands/Dictionary";
import Handout from "./islands/Handout";
import Home from "./islands/Home";
import Reader from "./islands/Reader";
import Review from "./islands/Review";
import Search from "./islands/Search";
import Settings from "./islands/Settings";
import Sources from "./islands/Sources";
import Story from "./islands/Story";
import { readEmbeddedText, SINGLE } from "./lib/standalone";

const ISLANDS: Record<string, ComponentType> = { Chapter, Course, Dictionary, Handout, Home, Reader, Review, Search, Settings, Sources, Story };

/** Makes a style sheet of the one-file copy count (the file keeps each one off until a page asks for it). */
function turnOn(files: string[]) {
  for (const file of files) for (const sheet of document.querySelectorAll<HTMLStyleElement>("style[data-css]")) if (sheet.dataset.css === file) sheet.media = "all";
}

/** The one-file copy's own page for a file it carries: a link back to Sources, the path and the file's text. */
async function showFile(path: string) {
  const sources = document.querySelector<HTMLTemplateElement>('template[data-page="sources"]');
  turnOn((sources?.dataset.css ?? "").split(" "));
  document.title = `${path} · Iskoni`;
  const main = document.createElement("main");
  const back = document.createElement("a");
  back.href = "?page=sources";
  back.textContent = "Sources and licenses";
  const heading = document.createElement("h1");
  heading.textContent = path;
  const text = document.createElement("pre");
  text.style.whiteSpace = "pre-wrap";
  text.textContent = await readEmbeddedText(path).catch(() => "This file isn't in this copy.");
  main.append(back, heading, text);
  document.body.prepend(main);
}

/** The one-file copy holds every page as a template: the query's page goes into the body, which has none yet. */
function showPage(): boolean {
  if (typeof DecompressionStream === "undefined") {
    document.body.prepend(Object.assign(document.createElement("p"), { textContent: "This copy of Iskoni needs a newer browser: yours can't unpack the files it holds." }));
    return false;
  }
  const query = new URLSearchParams(location.search);
  if (query.get("page") === "file") {
    void showFile(query.get("f") ?? "");
    return false;
  }
  const name = query.get("page") ?? "index";
  const pages = [...document.querySelectorAll<HTMLTemplateElement>("template[data-page]")];
  const template = pages.find((t) => t.dataset.page === name) ?? pages.find((t) => t.dataset.page === "index");
  if (!template) throw new Error("app.js: this copy holds no pages");
  document.title = template.dataset.title ?? "Iskoni";
  turnOn((template.dataset.css ?? "").split(" "));
  document.body.prepend(template.content.cloneNode(true));
  return true;
}

if (!SINGLE || showPage()) {
  for (const element of document.querySelectorAll("astro-island")) {
    const name = (JSON.parse(element.getAttribute("opts") ?? "{}") as { name?: string }).name ?? "";
    const island = ISLANDS[name];
    if (!island) throw new Error(`app.js: no island named "${name}"`);
    const child = h(island, {});
    // @astrojs/preact seeds each island's ids (useId) from its island id, as the page was rendered
    const id = element.getAttribute("data-preact-island-id");
    const mask = [id !== null && !Number.isNaN(Number.parseInt(id, 10)) ? Number.parseInt(id, 10) : element.getAttribute("uid"), 0];
    Object.assign(child, { _mask: mask, __m: mask });
    hydrate(child, element);
  }
}
