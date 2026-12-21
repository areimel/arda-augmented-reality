import { defineConfig } from '@playwright/test';
import { CHROME_ARGS, DEFAULT_VIEWPORT, TIMEOUTS } from './tests/ar/support/constants';

/** Set AR_BASE_URL to test an already-running server (e.g. `npm run dev`); skips build + preview. */
const external = process.env.AR_BASE_URL;
const PORT = 4399; // not the dev default 4321

export default defineConfig({
  testDir: 'tests',
  timeout: TIMEOUTS.test,
  expect: { timeout: TIMEOUTS.expect },
  workers: 3, // each page runs TensorFlow.js and WebGL in software
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: external ?? `http://localhost:${PORT}`,
    channel: 'chrome', // the installed Google Chrome; no Playwright browser download
    viewport: DEFAULT_VIEWPORT,
    deviceScaleFactor: 1,
    launchOptions: { args: CHROME_ARGS },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Pass/fail tests: `npm run test:ar`.
    { name: 'ar', testIgnore: 'qa/**' },
    // Screenshots for visual review: `npm run qa:shots`. clean.setup wipes qa-shots/ first;
    // outputDir is separate so a concurrent `npm run test:ar` doesn't wipe this run's traces.
    // report.teardown writes qa-shots/index.html + report.json afterwards.
    { name: 'qa-shots', outputDir: 'test-results-qa', testMatch: 'qa/shots.spec.ts', dependencies: ['qa-clean'], teardown: 'qa-report' },
    { name: 'qa-clean', outputDir: 'test-results-qa', testMatch: 'qa/clean.setup.ts' },
    { name: 'qa-report', outputDir: 'test-results-qa', testMatch: 'qa/report.teardown.ts' },
  ],
  webServer: external ? undefined : {
    command: `npm run build && npm run preview -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 600_000,
  },
});
