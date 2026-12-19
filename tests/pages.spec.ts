import fs from 'node:fs';
import path from 'node:path';
import { test, expect, loadExperiences } from './ar/support/fixtures';

/** Deployed origin used by splash QR codes in production builds (`live` in astro.config.mjs). */
const LIVE_ORIGIN = /live:\s*'([^']+)'/.exec(fs.readFileSync(path.resolve(import.meta.dirname, '../astro.config.mjs'), 'utf8'))?.[1];

test('home page has a card for every experience, linking to its AR and splash pages', async ({ page, ar }) => {
  await page.goto('/');
  for (const { slug } of loadExperiences()) {
    await expect(page.locator(`a[href="/${slug}"]`), `AR link for ${slug}`).toHaveCount(1);
    await expect(page.locator(`a[href="/${slug}/splash"]`), `splash link for ${slug}`).toHaveCount(1);
  }
  expect(ar.problems()).toEqual([]);
});

for (const { slug, markerImage } of loadExperiences()) {
  test(`${slug}: splash page shows QR code, marker and links to the AR page`, async ({ page, ar }) => {
    await page.goto(`/${slug}/splash`);

    await expect(page.locator('#splash-qrcode img, #splash-qrcode canvas').first()).toBeVisible();
    // The QR link text is the same URL the code encodes (see QRCode.astro / environmentUtils).
    const qrLink = page.locator('.qr-code-panel a[href*="http"]');
    await expect(qrLink).toHaveCount(1);
    const url = new URL((await qrLink.getAttribute('href'))!);
    expect(url.pathname).toBe(`/${slug}`);
    expect(url.searchParams.get('position')).toBe('wall');
    // Dev servers encode the LAN address instead; only production builds use the deployed origin.
    if (!process.env.AR_BASE_URL) expect(url.origin).toBe(LIVE_ORIGIN);

    if (markerImage) {
      const marker = page.locator(`main img[src="${markerImage}"]`);
      await expect(marker).toBeVisible();
      expect(await marker.evaluate((i: HTMLImageElement) => i.naturalWidth), 'marker image decoded').toBeGreaterThan(0);
    }
    expect(ar.problems()).toEqual([]);
  });
}
