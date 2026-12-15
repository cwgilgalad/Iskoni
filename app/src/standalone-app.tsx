// The one script of the copy that opens from its folder (scripts/standalone.mjs bundles it into
// app.js). The site's pages bring their island to life with Astro's module loader, which a browser
// reading files from disk won't run; this does what that loader does, for every island of the page.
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

const ISLANDS: Record<string, ComponentType> = { Chapter, Course, Dictionary, Handout, Home, Reader, Review, Search, Settings, Sources };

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
