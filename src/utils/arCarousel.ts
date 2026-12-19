// AR Carousel
// Shows one model at a time from the 3d-carousel experience and drives its control bar.
// Markup lives in ArCarousel.astro (entities) and ArCarouselControls.astro (bar).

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
  let current = 0;

  function show(index: number): void {
    current = (index + items.length) % items.length;
    items.forEach((item, i) => item.setAttribute('visible', String(i === current)));
    if (name) name.textContent = items[current].dataset.name ?? '';
    if (description) description.textContent = items[current].dataset.description ?? '';
    if (counter) counter.textContent = `${current + 1} / ${items.length}`;
  }

  function setBarVisible(visible: boolean): void {
    controls!.dataset.visible = String(visible);
    controls!.toggleAttribute('inert', !visible);
  }

  controls.querySelectorAll<HTMLElement>('[data-carousel-step]').forEach((button) => {
    button.addEventListener('click', () => show(current + Number(button.dataset.carouselStep)));
  });

  // A model that fails to load only affects itself; the others keep working
  items.forEach((item) => {
    item.addEventListener('model-error', () => {
      console.warn(`AR carousel: could not load model "${item.dataset.name}"`);
    });
  });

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
