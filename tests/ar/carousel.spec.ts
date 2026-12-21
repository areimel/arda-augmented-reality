import { test, expect, getExperience } from './support/fixtures';
import { CAROUSEL, carouselState, errorBoxShown, spinAngle } from './support/carousel';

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

  test.describe('a model that fails to load is skipped', () => {
    const fail = (ar: any, ...broken: typeof models) =>
      Promise.all(broken.map(m => ar.page.route(`**${m.src}`, (route: any) => route.fulfill({ status: 404 }))));
    /** problems() holds only the 404s and the fallback's error for the broken files, nothing else. */
    const expectOnlyBrokenReported = (ar: any, ...broken: typeof models) => {
      const problems: string[] = ar.problems();
      for (const m of broken) {
        expect(problems.some(p => p.startsWith('http 404') && p.endsWith(m.src))).toBe(true);
        expect(problems.some(p => p.includes('AR asset missing (model)') && p.includes(m.src))).toBe(true);
      }
      expect(problems.filter(p => !broken.some(m => p.includes(m.src)) && !/Failed to load resource/.test(p))).toEqual([]);
      expect(problems.some(p => p.startsWith('pageerror'))).toBe(false);
    };

    test('a middle model is never shown and the counter counts the others', async ({ ar }) => {
      const broken = models[1];
      const working = names.filter(n => n !== broken.name);
      await fail(ar, broken);
      await ar.openExperience(SLUG);
      await ar.markerFound();
      await ar.modelsLoaded(models.length - 1);

      for (const direction of [CAROUSEL.next, CAROUSEL.previous]) {
        // Start from the first working model; go all the way round and back to it
        await expect.poll(async () => (await carouselState(ar.page)).shown).toEqual([working[0]]);
        const seen: string[] = [];
        for (let i = 0; i < working.length; i++) {
          await ar.page.click(direction);
          const state = await carouselState(ar.page);
          expect(state.shown).toHaveLength(1);
          expect(state.shown[0]).not.toBe(broken.name);
          expect(state.text).not.toContain(broken.name);
          expect(state.text).toContain(`${working.indexOf(state.shown[0]) + 1} / ${working.length}`);
          seen.push(state.shown[0]);
        }
        expect([...seen].sort()).toEqual([...working].sort());
        expect(seen.at(-1)).toBe(working[0]); // wrapped back to where it began
      }
      expectOnlyBrokenReported(ar, broken);
    });

    test('the first model failing shows the second one, not the ERROR box', async ({ ar }) => {
      await fail(ar, models[0]);
      await ar.openExperience(SLUG);
      await ar.markerFound();
      await ar.modelsLoaded(models.length - 1);
      await expect.poll(async () => (await carouselState(ar.page)).shown).toEqual([names[1]]);
      const state = await carouselState(ar.page);
      expect(state.text).toContain(names[1]);
      expect(state.text).toContain(`1 / ${models.length - 1}`);
      expect(await errorBoxShown(ar.page)).toBe(false);
      expectOnlyBrokenReported(ar, models[0]);
    });

    test('with one working model left the arrows and counter are hidden', async ({ ar }) => {
      const only = models[2];
      await fail(ar, ...models.filter(m => m !== only));
      await ar.openExperience(SLUG);
      await ar.markerFound();
      await ar.modelsLoaded(1);
      await expect.poll(async () => (await carouselState(ar.page)).shown).toEqual([only.name]);
      expect((await carouselState(ar.page)).text).toContain(only.name);
      await expect(ar.page.locator(CAROUSEL.next)).toBeHidden();
      await expect(ar.page.locator(CAROUSEL.previous)).toBeHidden();
      await expect(ar.page.locator(CAROUSEL.counter)).toBeHidden();
      expect(await errorBoxShown(ar.page)).toBe(false);
      expectOnlyBrokenReported(ar, ...models.filter(m => m !== only));
    });

    test('with every model failing the first shows its ERROR box and no arrows', async ({ ar }) => {
      await fail(ar, ...models);
      await ar.openExperience(SLUG);
      await ar.markerFound();
      await expect.poll(() => errorBoxShown(ar.page)).toBe(true);
      const state = await carouselState(ar.page);
      expect(state.shown).toEqual([names[0]]);
      expect(state.text).toContain(names[0]);
      await expect(ar.page.locator(CAROUSEL.next)).toBeHidden();
      await expect(ar.page.locator(CAROUSEL.previous)).toBeHidden();
      await expect(ar.page.locator(CAROUSEL.counter)).toBeHidden();
      expectOnlyBrokenReported(ar, ...models);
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
