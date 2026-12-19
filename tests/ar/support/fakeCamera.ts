// Type-only import: no runtime dependency on the test runner.
import type { Page } from '@playwright/test';
import { DEFAULT_MARKER, GLOBALS, TARGET_SELECTOR } from './constants';

export interface FakeCameraOptions {
  /** Root-relative URL of the marker image to show to the "camera" (resolved against the page origin). */
  marker?: string;
}

/**
 * Replaces navigator.mediaDevices.getUserMedia with a canvas stream so Mind-AR sees a real marker in
 * headless Chrome (no camera exists, and a canvas stream needs no permission prompt). The canvas is
 * 480x640 portrait, a grey "wall" with the marker on a white card, captured at 15 fps like a phone.
 *
 * Page globals (names in GLOBALS): `__showMarker` (boolean, set false to hide the marker, which
 * eventually fires targetLost), `__found` / `__lost` (cumulative targetFound / targetLost counts).
 *
 * Depends only on the Playwright Page API, so plain node scripts using `playwright` can call it.
 * Must be called BEFORE page.goto.
 */
export async function installFakeCamera(page: Page, { marker = DEFAULT_MARKER }: FakeCameraOptions = {}): Promise<void> {
  await page.addInitScript(
    ({ marker, g, target }) => {
      const w = window as any;
      w[g.show] = true; w[g.found] = 0; w[g.lost] = 0;
      // The target entity is in the static HTML, so it exists by DOMContentLoaded.
      document.addEventListener('DOMContentLoaded', () => {
        const t = document.querySelector(target);
        t?.addEventListener('targetFound', () => w[g.found]++);
        t?.addEventListener('targetLost', () => w[g.lost]++);
      });
      const getUserMedia = async () => {
        const c = document.createElement('canvas'); c.width = 480; c.height = 640;
        const ctx = c.getContext('2d')!;
        const img = new Image(); img.src = marker; await img.decode();
        const draw = () => {
          ctx.fillStyle = '#b9b2a6'; ctx.fillRect(0, 0, 480, 640);
          if (w[g.show]) {
            ctx.fillStyle = '#fff'; ctx.fillRect(90, 170, 300, 300); // white border helps detection
            ctx.drawImage(img, 100, 180, 280, 280 * img.height / img.width);
          }
        };
        draw(); setInterval(draw, 66);
        return c.captureStream(15);
      };
      const md: any = navigator.mediaDevices || {};
      md.getUserMedia = getUserMedia;
      if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
    },
    { marker, g: GLOBALS, target: TARGET_SELECTOR },
  );
}
