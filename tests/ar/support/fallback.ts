import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import type { Experience } from './experiences';
// Safe from node: that module only defines functions and constants (its one import is type-only /
// the visuals module, which touches window only inside functions).
import { ASSET_ERROR_ATTR, ASSET_ERROR_EVENT, ASSET_FALLBACK_ATTR } from '../../../src/utils/arAssetFallback';

export { ASSET_ERROR_ATTR, ASSET_ERROR_EVENT, ASSET_FALLBACK_ATTR };

export type BreakHow = '404' | 'garbage';

const CONTENT_TYPES: Record<string, string> = {
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', gltf: 'model/gltf+json', glb: 'model/gltf-binary',
  mind: 'application/octet-stream', jpeg: 'image/jpeg', jpg: 'image/jpeg', png: 'image/png',
};

/**
 * Makes `urlPath` (root-relative, as in the YAML or a glTF) fail for the whole page: '404' answers
 * 404; 'garbage' answers 200 with bytes that no decoder accepts. Call BEFORE ar.openExperience.
 */
export async function breakAsset(page: Page, urlPath: string, how: BreakHow = '404') {
  const type = CONTENT_TYPES[urlPath.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';
  await page.route(`**${urlPath}`, route => how === '404'
    ? route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not found' })
    : route.fulfill({ status: 200, contentType: type, body: Buffer.from('this is not a valid file '.repeat(80)) }));
}

/** Counts every ASSET_ERROR_EVENT on `document` as `window.__assetErrorEvents`. Call before openExperience. */
export async function countAssetErrorEvents(page: Page) {
  await page.addInitScript(event => {
    const seen: unknown[] = ((window as any).__assetErrorEvents = []);
    document.addEventListener(event, e => seen.push((e as CustomEvent).detail));
  }, ASSET_ERROR_EVENT);
}

export const assetErrorEvents = (page: Page) =>
  page.evaluate(() => (window as any).__assetErrorEvents as { kind: string; src: string }[]);

export interface FallbackState {
  /** Every [data-asset-fallback] element. `errorOn` is the kind on its own or its parent's data-asset-error. */
  fallbacks: { kind: string; tag: string; hasMesh: boolean; visible: boolean; text: string; errorOn: string | null }[];
  /** Every [data-asset-error] element. */
  errors: { kind: string; tag: string }[];
}

/** What the fallback left in the DOM. A healthy page gives `{ fallbacks: [], errors: [] }`. */
export const fallbackState = (page: Page): Promise<FallbackState> => page.evaluate(([fallbackAttr, errorAttr]) => ({
  fallbacks: [...document.querySelectorAll<any>(`[${fallbackAttr}]`)].map(el => {
    const rects = el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    return {
      kind: el.getAttribute(fallbackAttr) as string,
      tag: el.tagName.toLowerCase(),
      hasMesh: !!el.getObject3D?.('mesh'),
      visible: rects,
      text: (el.textContent ?? '').trim(),
      errorOn: el.getAttribute(errorAttr) ?? el.parentElement?.getAttribute(errorAttr) ?? null,
    };
  }),
  errors: [...document.querySelectorAll(`[${errorAttr}]`)].map(el => ({ kind: el.getAttribute(errorAttr)!, tag: el.tagName.toLowerCase() })),
}), [ASSET_FALLBACK_ATTR, ASSET_ERROR_ATTR] as const);

/** Waits until a [data-asset-fallback=kind] exists and is shown: with a mesh, or (the marker notice) visible. */
export async function fallbackShown(page: Page, kind: string, timeout = 60_000) {
  await page.waitForFunction(([attr, kind]) => {
    const el = document.querySelector<any>(`[${attr}="${kind}"]`);
    if (!el) return false;
    return el.getObject3D ? !!el.getObject3D('mesh') : el.getClientRects().length > 0;
  }, [ASSET_FALLBACK_ATTR, kind] as const, { timeout });
}

/**
 * Asserts the problems list holds exactly the lines a failure legitimately produces: every line must match
 * one of `expected` or `optional`, and every `expected` pattern must match something (so a missing line is noticed too).
 */
export function unexpectedProblems(problems: string[], expected: RegExp[], optional: RegExp[] = []) {
  return {
    unexpected: problems.filter(p => ![...expected, ...optional].some(re => re.test(p))),
    missing: expected.filter(re => !problems.some(p => re.test(p))).map(String),
  };
}

/** Root-relative URL of the first texture file a glTF experience's model references (read from public/). */
export function gltfTextureUrl(exp: Experience): string {
  const gltf = path.resolve(import.meta.dirname, '../../../public', `.${exp.displayFile}`);
  const uri = JSON.parse(fs.readFileSync(gltf, 'utf8')).images?.[0]?.uri as string | undefined;
  if (!uri) throw new Error(`${exp.slug}: ${exp.displayFile} references no texture images`);
  return path.posix.join(path.posix.dirname(exp.displayFile!), decodeURI(uri));
}
