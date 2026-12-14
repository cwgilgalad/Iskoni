// @ts-check
import { defineConfig } from "astro/config";
import preact from "@astrojs/preact";

// Every page is a shell with one island; the islands fetch the data at run time.
export default defineConfig({
  output: "static",
  base: process.env.ISKONI_BASE ?? "/",
  trailingSlash: "always",
  integrations: [preact()],
});
