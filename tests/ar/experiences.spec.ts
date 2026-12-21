import { test, expect, loadExperiences } from './support/fixtures';
import { contentFor } from './support/content';
import { fallbackState } from './support/fallback';

/**
 * Allowed range for the largest dimension of the visible content, in marker widths (see
 * ArPage.sizeInMarkers). Content should roughly cover its marker: well-behaved experiences measure
 * about 0.8 to 1.3, or twice that with 'scale: large'. Below 0.25 the content is too small to see;
 * at 3 a model filled the whole phone screen, so the limit is 2.5.
 */
const SANE_SIZE = { min: 0.25, max: 2.5 };

for (const exp of loadExperiences()) {
  test.describe(exp.slug, () => {
    test.beforeEach(async ({ ar }) => {
      await ar.openExperience(exp.slug);
    });

    test(`${exp.slug}: marker is found and ${exp.experienceType ?? 'video'} content loads without errors`, async ({ ar }) => {
      const content = contentFor(exp);
      await ar.markerFound();
      await content.loaded(ar, exp);
      await content.works?.(ar, exp);
      expect(ar.problems()).toEqual([]);
      expect(await fallbackState(ar.page), 'no missing-asset stand-ins or error marks').toEqual({ fallbacks: [], errors: [] });
    });

    test(`${exp.slug}: enter-VR button is not visible`, async ({ ar }) => {
      await ar.markerFound();
      expect(['none', 'none in DOM']).toContain(await ar.enterVrButtonDisplay());
    });

    test(`${exp.slug}: content is a sane size on the marker`, async ({ ar }) => {
      const content = contentFor(exp);
      await ar.markerFound();
      await content.loaded(ar, exp); // measuring needs the mesh, not working playback
      const largest = Math.max(...(await ar.sizeInMarkers(content.selector)));
      test.info().annotations.push({ type: 'size', description: `${largest.toFixed(3)} marker widths` });
      expect(largest).toBeGreaterThanOrEqual(SANE_SIZE.min);
      expect(largest).toBeLessThanOrEqual(SANE_SIZE.max);
    });
  });
}
