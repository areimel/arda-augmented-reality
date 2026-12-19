import { test, expect, loadExperiences } from './support/fixtures';
import { contentFor } from './support/content';

/**
 * Allowed range for the largest dimension of the visible content, in marker widths (see
 * ArPage.sizeInMarkers). Content should roughly cover its marker: well-behaved experiences measure
 * about 0.5 to 1.5. Below 0.25 the content is too small to see, above 4 it fills the screen.
 */
const SANE_SIZE = { min: 0.25, max: 4 };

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
