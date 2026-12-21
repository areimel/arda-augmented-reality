import path from 'node:path';
import { test, expect, loadExperiences, getExperience, type Experience } from './support/fixtures';
import type { ArPage } from './support/arPage';
import { contentFor } from './support/content';
import {
  ASSET_FALLBACK_ATTR, assetErrorEvents, breakAsset, countAssetErrorEvents, fallbackShown, fallbackState, gltfTextureUrl,
  unexpectedProblems,
} from './support/fallback';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * What a failure legitimately puts in ar.problems(): the failed request (Playwright's "http 404" line plus
 * Chrome's console line), then the fallback's own "AR asset missing" error. Anything else is a real problem.
 */
const request404 = (urlPath: string) => [
  new RegExp(`^http 404: \\S*${escape(urlPath)}$`),
  /^error: Failed to load resource: the server responded with a status of 404 \(Not Found\)$/,
];
const missingLine = (kind: string) => new RegExp(`^error: AR asset missing \\(${kind}\\): \\S+ \\[/[\\w-]+\\]$`);

const expectedFor = {
  model: (urlPath: string) => [...request404(urlPath), missingLine('model')],
  video: (urlPath: string) => [...request404(urlPath), missingLine('video')],
  // 200 with garbage: the request succeeds, the decoder fails, and the only error is ours.
  garbageVideo: () => [missingLine('video')],
  // three's GLTFLoader also logs which texture it could not load.
  texture: (urlPath: string) => [...request404(urlPath), /^error: THREE\.GLTFLoader: Couldn't load texture /, missingLine('texture')],
  marker: (urlPath: string) => [...request404(urlPath), missingLine('marker')],
};
/**
 * Mind-AR itself throws when it parses the 404 body as a marker. The message depends on the body ("Offset is
 * outside the bounds of the DataView" for an empty one, a msgpack "Extra N of M byte(s)" for text), and the
 * pageerror may land after the test looks, so it is allowed but not required.
 */
const MIND_AR_BAD_MARKER = [/^pageerror: (Offset is outside the bounds of the DataView|Extra \d+ of \d+ byte\(s\) found at buffer\[\d+\])$/];

const expectOnly = (ar: ArPage, expected: RegExp[], optional: RegExp[] = []) =>
  expect(unexpectedProblems(ar.problems(), expected, optional), 'console/network lines beyond the expected ones').toEqual({ unexpected: [], missing: [] });

/** Size window for the ERROR box (about 0.8 marker widths, whatever the model's scale) and for planes. */
const BOX = { min: 0.5, max: 1.3 };
const PLANE = { min: 0.3, max: 1.5 };

const all = loadExperiences();
const withType = (...types: string[]) => all.filter(e => types.includes(contentFor(e).type));
const models = withType('3d-object');
const videos = withType('video', 'greenscreen-video');

const largest = async (ar: ArPage) => Math.max(...(await ar.sizeInMarkers(`[${ASSET_FALLBACK_ATTR}]`)));

/** Opens the experience and waits for the marker, as a user would see it. */
async function open(ar: ArPage, exp: Experience) {
  await ar.openExperience(exp.slug);
  await ar.markerFound();
}

test.describe('missing model', () => {
  for (const exp of models) {
    test(`${exp.slug}: a 404 model shows the ERROR box`, async ({ ar }) => {
      await breakAsset(ar.page, exp.displayFile!);
      await open(ar, exp);
      await fallbackShown(ar.page, 'model');
      const state = await fallbackState(ar.page);
      expect(state.errors).toEqual([{ kind: 'model', tag: 'a-gltf-model' }]);
      expect(state.fallbacks).toEqual([{ kind: 'model', tag: 'a-entity', hasMesh: true, visible: true, text: '', errorOn: 'model' }]);
      const size = await largest(ar);
      test.info().annotations.push({ type: 'size', description: `${size.toFixed(3)} marker widths` });
      expect(size).toBeGreaterThanOrEqual(BOX.min);
      expect(size).toBeLessThanOrEqual(BOX.max);
      expect(ar.problems().some(p => p.startsWith('http 404:') && p.endsWith(exp.displayFile!))).toBe(true);
      expect(ar.problems().some(p => p.includes('AR asset missing (model)'))).toBe(true);
      expectOnly(ar, expectedFor.model(exp.displayFile!));
    });
  }
});

test.describe('missing video', () => {
  for (const exp of videos) {
    const { type } = contentFor(exp);
    test(`${exp.slug}: a 404 ${type} shows the checker plane`, async ({ ar }) => {
      await breakAsset(ar.page, exp.displayFile!);
      await open(ar, exp);
      await fallbackShown(ar.page, 'video');
      const state = await fallbackState(ar.page);
      expect(state.errors).toHaveLength(1);
      expect(state.errors[0].kind).toBe('video');
      expect(state.fallbacks).toHaveLength(1);
      expect(state.fallbacks[0]).toMatchObject({ kind: 'video', hasMesh: true, visible: true, errorOn: 'video' });
      // The stand-in is the content element itself, not an extra child.
      expect(state.fallbacks[0].tag).toBe(state.errors[0].tag);
      const size = await largest(ar);
      test.info().annotations.push({ type: 'size', description: `${size.toFixed(3)} marker widths` });
      expect(size).toBeGreaterThanOrEqual(PLANE.min);
      expect(size).toBeLessThanOrEqual(PLANE.max);
      expect(ar.problems().some(p => p.includes('AR asset missing (video)'))).toBe(true);
      expectOnly(ar, expectedFor.video(exp.displayFile!));
    });
  }

  test('an unplayable video (200 with garbage bytes) shows the checker plane', async ({ ar }) => {
    const exp = videos[0];
    await breakAsset(ar.page, exp.displayFile!, 'garbage');
    await open(ar, exp);
    await fallbackShown(ar.page, 'video');
    const state = await fallbackState(ar.page);
    expect(state.errors.map(e => e.kind)).toEqual(['video']);
    expect(state.fallbacks.map(f => f.kind)).toEqual(['video']);
    expect(ar.problems().some(p => p.includes('AR asset missing (video)'))).toBe(true);
    expectOnly(ar, expectedFor.garbageVideo());
  });
});

test.describe('missing glTF texture', () => {
  const exp = getExperience('grovery-holiday-2024');
  const textureUrl = gltfTextureUrl(exp);

  test(`${exp.slug}: the model still loads and its untextured materials get the checker`, async ({ ar }) => {
    await breakAsset(ar.page, textureUrl);
    await open(ar, exp);
    await ar.modelsLoaded(1);
    await fallbackShown(ar.page, 'texture');
    const state = await fallbackState(ar.page);
    expect(state.errors).toEqual([{ kind: 'texture', tag: 'a-gltf-model' }]);
    expect(state.fallbacks).toEqual([{ kind: 'texture', tag: 'a-gltf-model', hasMesh: true, visible: true, text: '', errorOn: 'texture' }]);
    // No ERROR box: the real model is shown.
    expect(await ar.page.locator(`[${ASSET_FALLBACK_ATTR}="model"]`).count()).toBe(0);
    expect(ar.problems().some(p => p.includes('AR asset missing (texture)'))).toBe(true);
    expectOnly(ar, expectedFor.texture(textureUrl));
  });
});

test.describe('missing marker file', () => {
  const exp = all.find(e => e.markerFile)!;

  test(`${exp.slug}: the scanning overlay says the marker file could not be loaded`, async ({ ar }) => {
    await breakAsset(ar.page, exp.markerFile!);
    await ar.openExperience(exp.slug);
    // The marker can never be found without its file, so wait for the notice instead of markerFound().
    await fallbackShown(ar.page, 'marker');
    const state = await fallbackState(ar.page);
    expect(state.fallbacks).toEqual([{ kind: 'marker', tag: 'div', hasMesh: false, visible: true, text: 'Marker file could not be loaded', errorOn: null }]);
    expect(state.errors).toEqual([]);
    expect(ar.problems().some(p => p.includes('AR asset missing (marker)'))).toBe(true);
    expect((await ar.counts()).found).toBe(0);
    expectOnly(ar, expectedFor.marker(exp.markerFile!), MIND_AR_BAD_MARKER);
  });
});

test.describe('asset-error event', () => {
  const cases: { name: string; exp: Experience; kind: string; how: 'model' | 'video' | 'texture' }[] = [
    ...(models[0] ? [{ name: 'model', exp: models[0], kind: 'model', how: 'model' as const }] : []),
    ...(videos[0] ? [{ name: 'video', exp: videos[0], kind: 'video', how: 'video' as const }] : []),
  ];
  for (const c of cases) {
    test(`${c.exp.slug}: a missing ${c.name} fires the event exactly once`, async ({ ar }) => {
      await countAssetErrorEvents(ar.page);
      await breakAsset(ar.page, c.exp.displayFile!);
      await open(ar, c.exp); // detection takes long enough for a duplicate to show up
      await fallbackShown(ar.page, c.kind);
      const events = await assetErrorEvents(ar.page);
      expect(events).toHaveLength(1);
      expect(events[0].kind).toBe(c.kind);
      expect(events[0].src).toContain(path.posix.basename(c.exp.displayFile!));
      expect(ar.problems().filter(p => p.includes('AR asset missing'))).toHaveLength(1);
    });
  }
});
