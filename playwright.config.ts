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
  webServer: external ? undefined : {
    command: `npm run build && npm run preview -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 600_000,
  },
});
