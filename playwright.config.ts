import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:4175/frameparity/",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      // iPhone 13 viewport and touch, rendered with Chromium.
      name: "iphone-13",
      use: { ...devices["iPhone 13"], browserName: "chromium" },
    },
    // Safari's and Firefox's engines, for the comparison page. CI installs them;
    // set ALL_BROWSERS=1 to run them locally.
    ...(process.env.CI || process.env.ALL_BROWSERS
      ? [
          { name: "iphone-13-webkit", testMatch: "compare.spec.ts", use: { ...devices["iPhone 13"] } },
          { name: "desktop-firefox", testMatch: "compare.spec.ts", use: { ...devices["Desktop Firefox"] } },
        ]
      : []),
  ],
  webServer: {
    command: "npm run build && npm run preview -- --host 127.0.0.1 --port 4175 --strictPort",
    url: "http://127.0.0.1:4175/frameparity/",
    reuseExistingServer: !process.env.CI,
  },
});
