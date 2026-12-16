import { defineConfig, devices } from '@playwright/test';

// Safari on the iPad runs Apple's WebKit engine, so journeys run in
// Playwright's WebKit at an iPad's size, with touch, against the built app.
// Another copy of the app (an iPad trial, or a second checkout's tests) may
// already hold the usual port; E2E_PORT moves these journeys aside.
const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
  testDir: 'e2e',
  outputDir: process.env.E2E_OUTPUT_DIR ?? 'test-results',
  workers: 1,
  reporter: 'list',
  timeout: 60_000,
  use: {
    ...devices['iPad Pro 11 landscape'],
    baseURL: `http://localhost:${port}`,
    locale: 'en-AU',
    timezoneId: 'Australia/Sydney',
    // A reward game covers the trace screen after every finished letter, so
    // journeys about tracing start on a device whose tracing with no child
    // chosen has games off. games.spec.ts starts from a fresh device instead.
    storageState: { cookies: [], origins: [{ origin: `http://localhost:${port}`, localStorage: [{ name: 'settings', value: '{"games":false}' }] }] },
  },
  projects: [
    { name: 'ipad-webkit', use: { browserName: 'webkit' }, testIgnore: /(recording|sound)\.spec\.ts$/ },
    // Playwright's WebKit on Windows has no MediaRecorder or Web Audio, so
    // recording the OT's voice and the sound journeys run in Chromium, with
    // its stand-in microphone playing a test tone into the real MediaRecorder.
    {
      name: 'ipad-chromium-recording',
      testMatch: /(recording|sound)\.spec\.ts$/,
      use: {
        browserName: 'chromium',
        permissions: ['microphone'],
        launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
      },
    },
  ],
  webServer: {
    command: `npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
