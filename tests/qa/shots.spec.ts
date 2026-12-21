import { test, expect, loadExperiences, type Experience } from '../ar/support/fixtures';
import type { ArPage } from '../ar/support/arPage';
import { contentFor } from '../ar/support/content';
import { CAROUSEL } from '../ar/support/carousel';
import { SHOTS_DIR, writeFragment, type Fragment } from './qaShots';

const PHONE = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
const DESKTOP = { width: 1280, height: 800 };
const FRONT_YAW = 0, ANGLE_YAW = -35; // degrees; the carousel's own spin is stopped so runs compare

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Collects shots and failures for one test; a failed capture is recorded and the test carries on. */
function recorder(slug: string, part: string, page: ArPage['page']) {
  const f: Fragment = { slug, part, shots: [], failures: [], problems: [] };
  const attempt = async (what: string, fn: () => Promise<void>) => {
    try { await fn(); } catch (e) { f.failures.push(`${what}: ${String((e as Error).message).split('\n')[0]}`); }
  };
  const shot = (name: string) => attempt(`shot ${name}`, async () => {
    const file = `${name}.png`;
    await page.screenshot({ path: `${SHOTS_DIR}/${file}` });
    f.shots.push({ name, file });
  });
  /** Writes the fragment, then fails the test if anything failed (after the data is saved). */
  const finish = (ar?: ArPage) => {
    if (ar) f.problems = ar.problems();
    writeFragment(f);
    expect(f.failures, 'capture failures').toEqual([]);
  };
  return { f, attempt, shot, finish };
}

/** Stops the spin and sets a fixed yaw on every carousel model, then lets the renderer settle. */
const pose = (page: ArPage['page'], yaw: number) => page.evaluate(([yaw, sel]) => {
  document.querySelectorAll(sel).forEach((e: any) => {
    e.removeAttribute('animation');
    e.setAttribute('rotation', `0 ${yaw} 0`);
  });
  return new Promise(r => setTimeout(r, 700));
}, [yaw, CAROUSEL.spin] as const);

/** Waits for the marker and for the experience's content to be really there. */
async function waitReady(ar: ArPage, e: Experience, attempt: (what: string, fn: () => Promise<void>) => Promise<void>) {
  await ar.markerFound();
  await attempt('content loads', () => contentFor(e).loaded(ar, e));
  await attempt('content works', async () => { await contentFor(e).works?.(ar, e); });
}

test('home', async ({ page }) => {
  const r = recorder('home', 'home', page);
  await page.setViewportSize(DESKTOP);
  await r.attempt('load home', async () => { await page.goto('/', { waitUntil: 'load' }); });
  await r.shot('home');
  r.finish();
});

for (const e of loadExperiences()) {
  const isCarousel = e.experienceType === '3d-carousel';

  test(`${e.slug}: splash`, async ({ page }) => {
    const r = recorder(e.slug, 'splash', page);
    await page.setViewportSize(DESKTOP);
    await r.attempt('load splash', async () => {
      await page.goto(`/${e.slug}/splash`, { waitUntil: 'load' });
      await page.locator('#splash-qrcode img, #splash-qrcode canvas').first().waitFor();
    });
    await r.shot(`${e.slug}--splash`);
    r.finish();
  });

  test(`${e.slug}: phone and per-model shots`, async ({ page, ar }) => {
    const r = recorder(e.slug, 'ar', page);
    await page.setViewportSize(PHONE);
    await ar.openExperience(e.slug);
    await waitReady(ar, e, r.attempt);
    if (isCarousel) await pose(page, FRONT_YAW);

    await r.shot(`${e.slug}--phone`);
    await r.attempt('measure', async () => {
      r.f.sizeInMarkers = await ar.sizeInMarkers(contentFor(e).selector);
      r.f.enterVrButton = await ar.enterVrButtonDisplay();
    });

    if (isCarousel) {
      // Step through the carousel with its own buttons; the same ones a user taps.
      for (const m of e.models) {
        const id = slugify(m.name);
        await r.attempt(`pose ${id}`, async () => {
          await pose(page, FRONT_YAW);
          await r.shot(`${e.slug}--${id}--front`);
          await pose(page, ANGLE_YAW);
          await r.shot(`${e.slug}--${id}--angle`);
          await page.click(CAROUSEL.next);
        });
      }
    }
    r.finish(ar);
  });

  // Each variant is its own page load: the fake camera picks its orientation when the page opens.
  const variants = [
    { name: 'flat', viewport: PHONE, query: { position: 'flat' } },
    { name: 'landscape', viewport: LANDSCAPE, query: undefined },
  ];
  for (const v of variants) {
    test(`${e.slug}: ${v.name}`, async ({ page, ar }) => {
      const r = recorder(e.slug, v.name, page);
      await page.setViewportSize(v.viewport);
      await ar.openExperience(e.slug, { query: v.query });
      await waitReady(ar, e, r.attempt);
      if (isCarousel) await pose(page, ANGLE_YAW);
      await r.shot(`${e.slug}--${v.name}`);
      r.finish(ar);
    });
  }
}
