import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run against the built site with real data (npm run data first).
// Every test also runs at phone width ("do all of it at phone width").
const port = 4321;
const base = (process.env.ISKONI_BASE ?? "/").replace(/\/?$/, "/");

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // The app works without its service worker, and every spec but offline.spec.ts runs it without
  // one: a page route then sees every request, and no test waits on another's cache
  use: { baseURL: `http://127.0.0.1:${port}${base}`, serviceWorkers: "block" },
  webServer: {
    // --ignore-lock keeps the server in the foreground, where Playwright can stop it: Astro moves
    // `astro preview` into the background when it thinks a coding agent runs it
    command: `npm run build && npx astro preview --port ${port} --host 127.0.0.1 --ignore-lock`,
    url: `http://127.0.0.1:${port}${base}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
});
