import { defineConfig } from "@playwright/test";

const port = Number(process.env.SMOKE_PORT || 3000);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/smoke",
  reporter: "list",
  workers: 1,
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  use: {
    baseURL,
    headless: true,
    // CI uses Playwright's bundled Chromium; set CHROME_PATH to reuse a local Chrome.
    ...(process.env.CHROME_PATH ? { launchOptions: { executablePath: process.env.CHROME_PATH } } : {}),
  },
  webServer: {
    command: `pnpm exec next start -p ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
