import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    // the course check reads the whole data, which takes over 5 seconds on a slow laptop's first run
    testTimeout: 30_000,
  },
});
