// Type-only import: no runtime dependency on the test runner.
import type { Page } from '@playwright/test';
import { DEFAULT_MARKER, GLOBALS, TARGET_SELECTOR, TIMEOUTS } from './constants';
import { installFakeCamera } from './fakeCamera';
import { getExperience } from './experiences';

/**
 * Console/network lines that are not bugs. Lines are formatted "<kind>: <text>"; kinds starting with
 * `log` or `info` are dropped wholesale, and the patterns below drop specific known noise.
 */
export const KNOWN_NOISE: RegExp[] = [
  /^(log|info|debug)\b/, // debug: Vite dev-server HMR chatter
  /useLegacyLights/, // three.js deprecation warning from A-Frame's renderer
  // Chrome cancels a video's first request when it switches to range requests. A video that is
  // really missing or unplayable still fails: it shows up as an http 404 or a videoPlaying() timeout.
  /^requestfailed: \S+\.(mp4|webm|mov) net::ERR_ABORTED$/,
];

export interface OpenOptions {
  /** Query string for the page: '?position=flat' or { position: 'flat' }. */
  query?: string | Record<string, string>;
  /** Root-relative marker image for the fake camera. Default: the experience's own markerImage. */
  marker?: string;
}

export interface ArPageOptions {
  /** Origin to resolve experience URLs against, e.g. 'http://localhost:4399'. */
  baseURL: string;
}

export type Vec3 = [number, number, number];

/**
 * Helpers around one Page running an AR experience with a fake camera. Create with createArPage();
 * works in Playwright Test and in plain node scripts. Wait helpers throw on timeout.
 * Counts (`n`) are cumulative since page load, so waiting for a re-detection means passing counts().found + 1.
 */
export interface ArPage {
  page: Page;
  /** Installs the fake camera, then navigates to `/<slug>` (resolving markerImage from YAML by default). */
  openExperience(slug: string, opts?: OpenOptions): Promise<void>;
  /** Waits until targetFound has fired at least n times. */
  markerFound(n?: number): Promise<void>;
  /** Waits until targetLost has fired at least n times. */
  markerLost(n?: number): Promise<void>;
  /** Makes the camera stop showing the marker (then await markerLost). */
  hideMarker(): Promise<void>;
  /** Makes the camera show the marker again (then await markerFound(counts().found + 1)). */
  showMarker(): Promise<void>;
  counts(): Promise<{ found: number; lost: number }>;
  /** Waits until at least n <a-gltf-model> elements have a mesh; returns the number loaded. */
  modelsLoaded(n: number): Promise<number>;
  /** Waits until the experience's video (plain or greenscreen) advances, i.e. frames are really playing. */
  videoPlaying(): Promise<void>;
  /** World-space bounding-box size of the first match (mesh if present), in units of the marker's world scale. */
  sizeInMarkers(selector: string): Promise<Vec3>;
  /** CSS `display` of A-Frame's enter-VR button, or 'none in DOM'. Anything but 'none' means it is visible. */
  enterVrButtonDisplay(): Promise<string>;
  /** Errors worth failing a test over: console warnings/errors, pageerrors, failed requests, HTTP >= 400, minus KNOWN_NOISE. Deduplicated. */
  problems(): string[];
  /** Everything collected, unfiltered (including log/info). */
  allLogs(): string[];
}

export function createArPage(page: Page, { baseURL }: ArPageOptions): ArPage {
  const logs: string[] = [];
  page.on('console', m => logs.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', e => logs.push(`pageerror: ${e.message}`));
  page.on('requestfailed', r => logs.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', r => { if (r.status() >= 400) logs.push(`http ${r.status()}: ${r.url()}`); });

  const setShow = (v: boolean) => page.evaluate(([k, v]) => { (window as any)[k] = v; }, [GLOBALS.show, v] as const);
  const count = (key: 'found' | 'lost') => page.evaluate(k => (window as any)[k] as number, GLOBALS[key]);
  const waitCount = (key: 'found' | 'lost', n: number, timeout: number) =>
    page.waitForFunction(([k, n]) => (window as any)[k] >= n, [GLOBALS[key], n] as const, { timeout }).then(() => {});

  return {
    page,
    async openExperience(slug, { query, marker } = {}) {
      const exp = getExperience(slug);
      await installFakeCamera(page, { marker: marker ?? exp.markerImage ?? DEFAULT_MARKER });
      const qs = typeof query === 'string' ? query : query ? `?${new URLSearchParams(query)}` : '';
      await page.goto(new URL(`/${slug}${qs}`, baseURL).href, { waitUntil: 'domcontentloaded' });
    },
    markerFound: (n = 1) => waitCount('found', n, TIMEOUTS.detect),
    markerLost: (n = 1) => waitCount('lost', n, TIMEOUTS.lost),
    hideMarker: () => setShow(false),
    showMarker: () => setShow(true),
    counts: async () => ({ found: await count('found'), lost: await count('lost') }),
    async modelsLoaded(n) {
      await page.waitForFunction(
        n => [...document.querySelectorAll('a-gltf-model')].filter((e: any) => e.getObject3D('mesh')).length >= n,
        n, { timeout: TIMEOUTS.modelLoad });
      return page.evaluate(() => [...document.querySelectorAll('a-gltf-model')].filter((e: any) => e.getObject3D('mesh')).length);
    },
    async videoPlaying() {
      // <a-video> holds its <video> in the material's texture; the greenscreen entity plays the <a-assets> one.
      const time = () => (document.querySelector<any>('a-video')?.getObject3D('mesh')?.material?.map?.image
        ?? document.querySelector<HTMLVideoElement>('a-assets video'))?.currentTime ?? 0;
      const t0 = await page.evaluate(time);
      await page.waitForFunction(`(${time})() !== ${t0}`, null, { timeout: TIMEOUTS.video });
    },
    sizeInMarkers: (selector) => page.evaluate(([sel, target]) => {
      const THREE = (window as any).AFRAME.THREE;
      const el = document.querySelector<any>(sel);
      if (!el) throw new Error(`sizeInMarkers: no element matches ${sel}`);
      document.querySelector<any>('a-scene').object3D.updateMatrixWorld(true);
      const size = new THREE.Box3().setFromObject(el.getObject3D('mesh') ?? el.object3D).getSize(new THREE.Vector3());
      const anchor = new THREE.Vector3(); document.querySelector<any>(target).object3D.getWorldScale(anchor);
      return size.toArray().map((v: number) => v / anchor.x) as Vec3;
    }, [selector, TARGET_SELECTOR] as const),
    enterVrButtonDisplay: () => page.evaluate(() => {
      const e = document.querySelector('.a-enter-vr');
      return e ? getComputedStyle(e).display : 'none in DOM';
    }),
    problems: () => [...new Set(logs)].filter(l => !KNOWN_NOISE.some(re => re.test(l))),
    allLogs: () => [...logs],
  };
}
