// Global "missing asset" fallback: a failed model, video, image, glTF texture or marker file gets a loud
// stand-in instead of silently showing nothing. Contract (relied on by arCarousel.ts and the tests):
//  - the failed content element gets ASSET_ERROR_ATTR="<kind>" and dispatches a bubbling ASSET_ERROR_EVENT
//    (detail { kind, src }) once, plus one console.error "AR asset missing (<kind>): <src> [<path>]";
//  - the stand-in carries ASSET_FALLBACK_ATTR="<kind>" (a child entity for models, the element itself for planes).
import { addErrorBox, applyChecker, applyCheckerToModel } from './arAssetFallbackVisuals';

export const ASSET_ERROR_ATTR = 'data-asset-error';
export const ASSET_FALLBACK_ATTR = 'data-asset-fallback';
export const ASSET_ERROR_EVENT = 'asset-error';

export type AssetErrorKind = 'model' | 'video' | 'image' | 'texture';
export type AssetFallbackKind = AssetErrorKind | 'marker';
export interface AssetErrorDetail { kind: AssetErrorKind; src: string }

const IMAGE_FILE = /\.(png|jpe?g|webp|gif|bmp|avif|ktx2|basis)(\?|$)/i;

const rawAttr = (el: Element, name: string) => Element.prototype.getAttribute.call(el, name);

function logMissing(kind: AssetFallbackKind, src: string) {
  console.error(`AR asset missing (${kind}): ${src} [${location.pathname}]`);
}

/** Marks `el` failed and announces it. Returns false if it was already marked (so callers act once). */
function markFailed(el: Element, kind: AssetErrorKind, src: string): boolean {
  if (el.hasAttribute(ASSET_ERROR_ATTR)) return false;
  el.setAttribute(ASSET_ERROR_ATTR, kind);
  logMissing(kind, src);
  el.dispatchEvent(new CustomEvent<AssetErrorDetail>(ASSET_ERROR_EVENT, { bubbles: true, detail: { kind, src } }));
  return true;
}

/*===== Models =====*/

function failModel(model: Element, src: string) {
  if (!markFailed(model, 'model', src)) return;
  addErrorBox(model).setAttribute(ASSET_FALLBACK_ATTR, 'model');
}

/*===== Images and videos =====*/

function failPlane(el: Element, kind: 'image' | 'video', src: string) {
  if (!markFailed(el, kind, src)) return;
  el.setAttribute(ASSET_FALLBACK_ATTR, kind);
  applyChecker(el, kind);
}

/** Image/video entities whose `src="..."` or `material="... src: ...;"` satisfies `matches`. */
function planesReferencing(matches: (ref: string) => boolean): Element[] {
  return [...document.querySelectorAll('a-scene [src], a-scene [material]')].filter(el => {
    if (el.closest('a-assets') || !(el.matches('a-image, a-video, [material]'))) return false;
    const refs = [rawAttr(el, 'src'), /src:\s*([^;\s]+)/.exec(rawAttr(el, 'material') ?? '')?.[1]];
    return refs.some(ref => ref && matches(ref));
  });
}

const usersOfAsset = (asset: Element) => (asset.id ? planesReferencing(ref => ref === `#${asset.id}`) : []);

function failUsers(asset: Element, owners: Element[], src: string) {
  const users = new Set([...usersOfAsset(asset), ...owners]);
  users.forEach(el => failPlane(el, el.tagName === 'A-IMAGE' ? 'image' : 'video', src));
}

const watchedVideos = new WeakSet<HTMLVideoElement>();

/**
 * Watches a video (an <a-assets> one, or the one A-Frame makes for `<a-video src="/x.mp4">`; for an
 * <a-image> with a missing file A-Frame also falls back to such a video) and checks `video.error` right away,
 * since the failure may have happened before we attached.
 */
function watchVideo(video: HTMLVideoElement, owner?: Element) {
  const check = () => {
    if (!video.error) return;
    video.play = () => Promise.resolve(); // targetFound calls play(); a broken file would reject it noisily
    failUsers(video, owner ? [owner] : [], video.currentSrc || rawAttr(video, 'src') || '(unknown video)');
  };
  if (!watchedVideos.has(video)) {
    watchedVideos.add(video);
    video.addEventListener('error', check);
  }
  check();
}

function watchAssetImage(img: HTMLImageElement) {
  if (img.complete && img.naturalWidth === 0 && img.src) failUsers(img, [], img.src);
}

/*===== Failed requests: image planes and a glTF's textures =====*/

const failedTextures: string[] = [];

const directory = (url: string) => new URL('.', new URL(url, location.href)).href;

function modelsWithFailedTextures(): Element[] {
  return [...document.querySelectorAll('a-gltf-model')].filter(model => {
    const src = rawAttr(model, 'src');
    return src && (model as any).getObject3D('mesh')
      && failedTextures.some(url => url.startsWith(directory(src)));
  });
}

/** Only a model that loaded and had a texture request fail is touched; legitimately untextured ones are not. */
function reconcileTextures() {
  for (const model of modelsWithFailedTextures()) {
    if (model.hasAttribute(ASSET_ERROR_ATTR) || !applyCheckerToModel(model)) continue;
    const url = failedTextures.find(u => u.startsWith(directory(rawAttr(model, 'src')!)))!;
    if (markFailed(model, 'texture', url)) model.setAttribute(ASSET_FALLBACK_ATTR, 'texture');
  }
}

/**
 * three.js reports every failed request through its default loading manager. That is the only signal for an
 * <a-image> with a missing file (A-Frame emits nothing) and for a glTF's missing texture.
 */
function watchLoadFailures() {
  const manager = (window as any).AFRAME.THREE.DefaultLoadingManager;
  const previous = manager.onError;
  manager.onError = (url: string) => {
    previous?.(url);
    const absolute = new URL(url, location.href).href;
    planesReferencing(ref => new URL(ref, location.href).href === absolute)
      .forEach(el => failPlane(el, el.tagName === 'A-VIDEO' ? 'video' : 'image', absolute));
    if (!IMAGE_FILE.test(absolute)) return;
    failedTextures.push(absolute);
    reconcileTextures();
  };
}

/*===== Marker file =====*/

const sceneOption = (name: string) =>
  new RegExp(`${name}:\\s*([^;]+)`).exec(rawAttr(document.querySelector('a-scene')!, 'mindar-image') ?? '')?.[1].trim();

function showMarkerError(src: string) {
  logMissing('marker', src);
  const overlay = document.querySelector(sceneOption('uiScanning') ?? '#custom-scanning-overlay');
  if (!overlay) return;
  const notice = document.createElement('div');
  notice.setAttribute(ASSET_FALLBACK_ATTR, 'marker');
  notice.textContent = 'Marker file could not be loaded';
  notice.style.cssText = 'background:#d40000;color:#fff;font-weight:bold;text-align:center;padding:0.4em 0.6em;margin-bottom:0.5em;';
  // Mind-AR hides the scanning overlay when it sets up, and only shows it once the marker file has loaded.
  const keepVisible = () => overlay.classList.contains('hidden') && overlay.classList.remove('hidden');
  new MutationObserver(keepVisible).observe(overlay, { attributes: true, attributeFilter: ['class'] });
  keepVisible();
  (overlay.querySelector('.scanning-text') ?? overlay).prepend(notice);
}

async function checkMarkerFile() {
  const src = sceneOption('imageTargetSrc');
  if (!src) return;
  const found = await fetch(src, { method: 'HEAD' }).then(r => r.ok, () => false);
  if (!found) showMarkerError(src);
}

/*===== Init =====*/

/** Safe to call once, as early as the scripts run: listens on `document` so later-created elements are covered. */
export function initializeArAssetFallback() {
  if (!(window as any).AFRAME || !document.querySelector('a-scene')) return;

  document.addEventListener('model-error', e => {
    failModel(e.target as Element, (e as CustomEvent).detail?.src ?? rawAttr(e.target as Element, 'src') ?? '');
  });
  document.addEventListener('model-loaded', reconcileTextures);
  document.addEventListener('materialtextureloaded', e => {
    const video = (e as CustomEvent).detail?.src;
    if (video?.tagName === 'VIDEO') watchVideo(video, e.target as Element);
  });
  // `error` does not bubble, but a capturing listener still sees it for the <a-assets> media elements.
  document.addEventListener('error', e => {
    const target = e.target as Element;
    if (!target.closest?.('a-assets')) return;
    if (target instanceof HTMLVideoElement) watchVideo(target);
    else if (target instanceof HTMLImageElement) watchAssetImage(target);
  }, true);

  document.querySelectorAll<HTMLVideoElement>('a-assets video').forEach(v => watchVideo(v));
  document.querySelectorAll<HTMLImageElement>('a-assets img').forEach(watchAssetImage);
  watchLoadFailures();
  checkMarkerFile();
}
