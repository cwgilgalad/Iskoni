import { existsSync, readdirSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// End-to-end tests of the copy that opens from its folder (npm run standalone first): its pages are
// opened as files, by file:// addresses, with no server. PW_ALL=1 adds Firefox, WebKit and WebKit as
// an iPhone, as CI runs them.
const out = new URL("./standalone/", import.meta.url);
const folder = existsSync(out) ? readdirSync(out, { withFileTypes: true }).find((e) => e.isDirectory())?.name : undefined;
if (!folder) throw new Error("No copy to test: run npm run standalone first.");
const all = process.env.PW_ALL === "1";

export default defineConfig({
  testDir: "tests/standalone",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report-standalone" }]] : "list",
  use: { baseURL: new URL(`${folder}/`, out).href },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
    ...(all
      ? [
          { name: "firefox", use: { ...devices["Desktop Firefox"] } },
          { name: "webkit", use: { ...devices["Desktop Safari"] } },
          { name: "iphone", use: { ...devices["iPhone 13"] } },
        ]
      : []),
  ],
});
