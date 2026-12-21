import { test, expect, getExperience } from './support/fixtures';
import { CAROUSEL, carouselState, spinAngle } from './support/carousel';

const SLUG = 'm5stack-product-demo';
const { models } = getExperience(SLUG);
const names = models.map(m => m.name);

test.describe(`${SLUG} carousel`, () => {
  test('bar is hidden before the marker is found and visible after', async ({ ar }) => {
    await ar.openExperience(SLUG);
    await ar.page.locator(CAROUSEL.bar).waitFor({ state: 'attached' });
    expect((await carouselState(ar.page)).bar).toBe('false');
    await ar.markerFound();
    await expect.poll(async () => (await carouselState(ar.page)).bar).toBe('true');
  });

  test('shows exactly one model at a time and the bar names it', async ({ ar }) => {
    await ar.openExperience(SLUG);
    await ar.markerFound();
    await ar.modelsLoaded(models.length);
    const state = await carouselState(ar.page);
    expect(state.shown).toEqual([names[0]]);
    expect(state.text).toContain(names[0]);
    expect(state.text).toContain(`1 / ${models.length}`);
  });

  test('next steps through every model and wraps to the first', async ({ ar }) => {
    await ar.openExperience(SLUG);
    await ar.markerFound();
    await ar.modelsLoaded(models.length);
    for (const [i, name] of names.entries()) {
      const state = await carouselState(ar.page);
      expect(state.shown, `step ${i}`).toEqual([name]);
      expect(state.text, `step ${i}`).toContain(name);
      await ar.page.click(CAROUSEL.next);
    }
    expect((await carouselState(ar.page)).shown).toEqual([names[0]]);
  });

  test('previous wraps from the first model back to the last', async ({ ar }) => {
    await ar.openExperience(SLUG);
    await ar.markerFound();
    await ar.modelsLoaded(models.length);
    await ar.page.click(CAROUSEL.previous);
    const state = await carouselState(ar.page);
    expect(state.shown).toEqual([names.at(-1)]);
    expect(state.text).toContain(names.at(-1)!);
  });

  test('hiding the marker hides the bar and showing it again brings it back', async ({ ar }) => {
    await ar.openExperience(SLUG);
    await ar.markerFound();
    await ar.hideMarker();
    await ar.markerLost();
    await expect.poll(async () => (await carouselState(ar.page)).bar).toBe('false');
    const { found } = await ar.counts();
    await ar.showMarker();
    await ar.markerFound(found + 1);
    await expect.poll(async () => (await carouselState(ar.page)).bar).toBe('true');
  });

  test('models spin by default', async ({ ar }) => {
    await ar.openExperience(SLUG);
    await ar.markerFound();
    await ar.modelsLoaded(models.length);
    const before = await spinAngle(ar.page);
    await ar.page.waitForTimeout(600); // the spin is 14 s per turn; a real wait is the only way to see it move
    expect(await spinAngle(ar.page)).not.toBe(before);
  });

  test.describe('a model that fails to load', () => {
    const broken = models[1];

    test('is shown empty, does not break the carousel, and is reported', async ({ ar }) => {
      await ar.page.route(`**${broken.src}`, route => route.fulfill({ status: 404 }));
      await ar.openExperience(SLUG);
      await ar.markerFound();
      await ar.modelsLoaded(models.length - 1);

      // arCarousel.ts does not skip it: it is selectable, just without a mesh. Every other model still works.
      await ar.page.click(CAROUSEL.next);
      expect((await carouselState(ar.page)).shown).toEqual([broken.name]);
      expect(await ar.page.evaluate(() => (document.querySelector('[data-carousel-item="1"] a-gltf-model') as any)
        ?.getObject3D('mesh') ?? null)).toBeNull();
      for (let i = 2; i < models.length; i++) {
        await ar.page.click(CAROUSEL.next);
        expect((await carouselState(ar.page)).shown).toEqual([names[i]]);
      }
      await ar.page.click(CAROUSEL.next);
      expect((await carouselState(ar.page)).shown).toEqual([names[0]]);

      // The failure shows up in problems(), and nothing else does.
      const problems = ar.problems();
      expect(problems.some(p => p.startsWith('http 404') && p.endsWith(broken.src))).toBe(true);
      expect(problems.filter(p => !p.includes(broken.src) && !/Failed to load resource|could not load model/.test(p))).toEqual([]);
      expect(problems.some(p => p.startsWith('pageerror'))).toBe(false);
    });
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('models face the viewer and do not spin', async ({ ar }) => {
      await ar.openExperience(SLUG);
      await ar.markerFound();
      await ar.modelsLoaded(models.length);
      expect(await spinAngle(ar.page)).toBe(0);
      await ar.page.waitForTimeout(600);
      expect(await spinAngle(ar.page)).toBe(0);
    });
  });

  test.describe('?position=flat on a small phone', () => {
    test.use({ viewport: { width: 320, height: 568 } });

    test('loads and keeps the bar inside the viewport', async ({ ar }) => {
      await ar.openExperience(SLUG, { query: { position: 'flat' } });
      await ar.markerFound();
      await ar.modelsLoaded(models.length);
      await expect.poll(async () => (await carouselState(ar.page)).bar).toBe('true');
      const vp = ar.page.viewportSize()!;
      // Poll: the bar slides in over 0.25 s, so its box is only final once the transition ends.
      await expect.poll(async () => {
        const b = await ar.page.locator(CAROUSEL.bar).boundingBox();
        return !!b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height;
      }).toBe(true);
    });
  });

  test.describe('phone held sideways', () => {
    test.use({ viewport: { width: 844, height: 390 } });

    test('the bar sits beside the model, not over it', async ({ ar }) => {
      await ar.openExperience(SLUG);
      await ar.markerFound();
      await ar.modelsLoaded(models.length);
      await expect.poll(async () => (await carouselState(ar.page)).bar).toBe('true');
      const vp = ar.page.viewportSize()!;
      // The marker (and so the model) is in the middle of the camera frame, about as wide as the
      // viewport is tall. Poll: the bar slides in, so its box is only final once the transition ends.
      await expect.poll(async () => {
        const b = await ar.page.locator(CAROUSEL.bar).boundingBox();
        return !!b && b.x >= vp.width / 2 + vp.height / 2 && b.x + b.width <= vp.width && b.y >= 0 && b.y + b.height <= vp.height;
      }).toBe(true);
    });
  });
});
