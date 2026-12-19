import { test, expect } from './support/fixtures';

test('m5stack-product-demo: marker found and 5 models load', async ({ ar }) => {
  await ar.openExperience('m5stack-product-demo');
  await ar.markerFound();
  expect(await ar.modelsLoaded(5)).toBeGreaterThanOrEqual(5);
});
