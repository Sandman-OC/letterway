import { defineConfig, devices } from '@playwright/test';

// Safari on the iPad runs Apple's WebKit engine, so journeys run in
// Playwright's WebKit at an iPad's size, with touch, against the built app.
export default defineConfig({
  testDir: 'e2e',
  outputDir: process.env.E2E_OUTPUT_DIR ?? 'test-results',
  workers: 1,
  reporter: 'list',
  timeout: 60_000,
  use: {
    ...devices['iPad Pro 11 landscape'],
    baseURL: 'http://localhost:4173',
    locale: 'en-AU',
    timezoneId: 'Australia/Sydney',
  },
  projects: [{ name: 'ipad-webkit', use: { browserName: 'webkit' } }],
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
  },
});
