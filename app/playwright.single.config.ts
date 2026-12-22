import { existsSync, readdirSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// End-to-end tests of the copy that is one HTML file (npm run single first): the file is opened by its
// file:// address, with no server. PW_ALL=1 adds Firefox, WebKit and WebKit as an iPhone, as CI runs them.
const out = new URL("./single/", import.meta.url);
const file = existsSync(out) ? readdirSync(out).find((name) => name.endsWith(".html")) : undefined;
if (!file) throw new Error("No copy to test: run npm run single first.");
const all = process.env.PW_ALL === "1";

export default defineConfig({
  testDir: "tests/single",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report-single" }]] : "list",
  use: { baseURL: new URL(file, out).href },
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
