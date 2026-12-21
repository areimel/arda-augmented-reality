import { test as base, expect } from '@playwright/test';
import { createArPage, type ArPage } from './arPage';

/**
 * `ar` fixture: an ArPage bound to the test's `page` (so `test.use({ viewport, reducedMotion })` and
 * `page.route(...)` all apply; set routes before ar.openExperience). Uses the config's baseURL.
 */
export const test = base.extend<{ ar: ArPage }>({
  ar: async ({ page, baseURL }, use) => {
    await use(createArPage(page, { baseURL: baseURL! }));
  },
});

export { expect };
export * from './constants';
export * from './experiences';
