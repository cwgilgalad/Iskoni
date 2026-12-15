// @ts-check
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import preact from "@astrojs/preact";
import { notices } from "./scripts/notices.mjs";

// Every page is a shell with one island; the islands fetch the data at run time. licenses.txt gives the
// license notices of the other projects' code that the pages include.
export default defineConfig({
  output: "static",
  base: process.env.ISKONI_BASE ?? "/",
  trailingSlash: "always",
  integrations: [preact()],
  vite: { plugins: [notices(fileURLToPath(new URL(".", import.meta.url)))] },
});
