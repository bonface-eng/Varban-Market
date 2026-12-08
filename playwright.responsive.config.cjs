const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests/responsive",
  testMatch: "**/*.spec.cjs",
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: {
    baseURL: process.env.BASE_URL,
    browserName: "chromium",
    headless: true,
    viewport: { width: 390, height: 844 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    actionTimeout: 10000,
    navigationTimeout: 30000,
  },
  outputDir: "test-results/responsive",
});
