import type { Page } from '@playwright/test';

/** Selectors for the 3d-carousel UI (ArCarousel.astro / ArCarouselControls.astro). One place to change them. */
export const CAROUSEL = {
  bar: '#ar-carousel-controls',
  next: '[data-carousel-step="1"]',
  previous: '[data-carousel-step="-1"]',
  item: '[data-carousel-item]',
  /** The entity that turns; its rotation.y changes while the model spins. */
  spin: '[data-carousel-item] > a-entity',
} as const;

export interface CarouselState {
  /** The bar's data-visible attribute. */
  bar: string;
  /** The bar's visible text (name, description, counter). */
  text: string;
  /** data-name of every item whose entity is visible in the scene. */
  shown: string[];
}

export function carouselState(page: Page): Promise<CarouselState> {
  return page.evaluate(sel => {
    const bar = document.querySelector<HTMLElement>(sel.bar)!;
    return {
      bar: bar.dataset.visible!,
      text: bar.innerText.replace(/\s+/g, ' ').trim(),
      shown: [...document.querySelectorAll<any>(sel.item)].filter(e => e.object3D.visible).map(e => e.dataset.name as string),
    };
  }, CAROUSEL);
}

/** Y rotation (radians) of the first model's spin entity. */
export const spinAngle = (page: Page): Promise<number> =>
  page.evaluate(sel => document.querySelector<any>(sel)!.object3D.rotation.y as number, CAROUSEL.spin);
