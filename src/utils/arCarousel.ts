// AR Carousel
// Shows one model at a time from the 3d-carousel experience and drives its control bar.
// Markup lives in ArCarousel.astro (entities) and ArCarouselControls.astro (bar).

import { ASSET_ERROR_ATTR, ASSET_ERROR_EVENT, type AssetErrorDetail } from './arAssetFallback';

/** Run now if the A-Frame element is ready, otherwise once it has loaded. */
function whenLoaded(el: any, callback: () => void): void {
  if (el.hasLoaded) callback();
  else el.addEventListener('loaded', callback, { once: true });
}

export function initializeArCarousel(): void {
  const controls = document.querySelector<HTMLElement>('#ar-carousel-controls');
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-carousel-item]'));
  const target = document.querySelector<any>('#mind-ar-target');
  const scene = document.querySelector<any>('a-scene');

  if (!controls || !items.length || !target || !scene) {
    console.warn('AR carousel: controls, models or marker target not found');
    return;
  }

  const name = controls.querySelector<HTMLElement>('[data-carousel-name]');
  const description = controls.querySelector<HTMLElement>('[data-carousel-description]');
  const counter = controls.querySelector<HTMLElement>('[data-carousel-counter]');
  const modelFailed = (item: HTMLElement) => !!item.querySelector(`[${ASSET_ERROR_ATTR}="model"]`);
  let current = items[0];

  /** Models that loaded, in order. If none did, the first item stays so its ERROR box is visible. */
  function rotation(): HTMLElement[] {
    const working = items.filter((item) => !modelFailed(item));
    return working.length ? working : [items[0]];
  }

  /** Syncs entities and bar with the current rotation; moves off a model that has just failed. */
  function render(): void {
    const list = rotation();
    if (!list.includes(current)) {
      current = list.find((item) => items.indexOf(item) > items.indexOf(current)) ?? list[0];
    }
    items.forEach((item) => item.setAttribute('visible', String(item === current)));
    if (name) name.textContent = current.dataset.name ?? '';
    if (description) description.textContent = current.dataset.description ?? '';
    if (counter) counter.textContent = `${list.indexOf(current) + 1} / ${list.length}`;
    controls!.dataset.single = String(list.length < 2 || items.every(modelFailed));
  }

  function step(direction: number): void {
    const list = rotation();
    current = list[(list.indexOf(current) + direction + list.length) % list.length];
    render();
  }

  function setBarVisible(visible: boolean): void {
    controls!.dataset.visible = String(visible);
    controls!.toggleAttribute('inert', !visible);
  }

  controls.querySelectorAll<HTMLElement>('[data-carousel-step]').forEach((button) => {
    button.addEventListener('click', () => step(Number(button.dataset.carouselStep)));
  });

  // arAssetFallback.ts reports (and logs) failures; a texture-only failure still has a working model
  document.addEventListener(ASSET_ERROR_EVENT, (e) => {
    if ((e as CustomEvent<AssetErrorDetail>).detail.kind === 'model') render();
  });
  render();

  // Turning is skipped for users who ask for reduced motion
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    whenLoaded(scene, () => {
      items.forEach((item) => {
        const spin = item.querySelector('[data-carousel-spin]');
        spin?.removeAttribute('animation');
        // It may already have turned a little: face the viewer again
        spin?.setAttribute('rotation', '0 0 0');
      });
    });
  }

  // Bar follows the marker; the selected product is kept while it is lost
  target.addEventListener('targetFound', () => setBarVisible(true));
  target.addEventListener('targetLost', () => setBarVisible(false));

  // Mind-AR may have fired targetFound before these listeners existed. Its target
  // entity is only visible while tracked (but defaults to visible before it loads).
  if (target.hasLoaded && target.object3D.visible) setBarVisible(true);
}
