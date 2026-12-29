import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL || "http://127.0.0.1:5089",
    channel: process.env.CI ? "chromium" : "chrome",
    viewport: { width: 1440, height: 980 },
  },
});
