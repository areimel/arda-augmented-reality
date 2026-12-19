import type { ArPage } from './arPage';
import type { Experience } from './experiences';
import { CAROUSEL } from './carousel';

/** How to find and wait for one experienceType's content. Used by the specs and the QA screenshots. */
export interface Content {
  type: string;
  /** Element whose bounding box stands for "the content" in ArPage.sizeInMarkers. */
  selector: string;
  /** Waits until the content has a mesh: enough to measure and screenshot. */
  loaded(ar: ArPage, exp: Experience): Promise<void>;
  /** Stronger check that the content really runs, e.g. video frames advance. */
  works?(ar: ArPage, exp: Experience): Promise<void>;
}

const hasMesh = (ar: ArPage, selector: string, needsTexture = false) =>
  ar.page.waitForFunction(([sel, tex]) => {
    const mesh = document.querySelector<any>(sel)?.getObject3D('mesh');
    return tex ? !!mesh?.material?.map?.image : !!mesh;
  }, [selector, needsTexture] as const).then(() => {});

/** One entry per experienceType in ArObject.astro. A new type must be added here deliberately. */
const CONTENT: Record<string, Omit<Content, 'type'>> = {
  '3d-object': {
    selector: 'a-gltf-model',
    loaded: async ar => { await ar.modelsLoaded(1); },
  },
  '3d-carousel': {
    // Only the first model is visible at start; the rest are hidden but all must load.
    selector: `${CAROUSEL.item}[data-carousel-item="0"] a-gltf-model`,
    loaded: async (ar, exp) => { await ar.modelsLoaded(exp.models.length); },
  },
  video: {
    selector: 'a-video',
    loaded: ar => hasMesh(ar, 'a-video'),
    works: async (ar, exp) => {
      // The greenscreen path renders a chromakey <a-entity>, not <a-video>, which videoPlaying() can't see.
      if (exp.data.modelSettings?.isGreenscreen) throw new Error(`${exp.slug}: greenscreen video has no test yet; add one`);
      await ar.videoPlaying();
    },
  },
  image: {
    selector: 'a-image',
    loaded: ar => hasMesh(ar, 'a-image', true),
  },
};

/** Throws on an unknown experienceType so new types fail loudly instead of passing untested. */
export function contentFor(exp: Experience): Content {
  // Without experienceType the page renders as a video (ArObject's default).
  const type = exp.experienceType ?? 'video';
  const content = CONTENT[type];
  if (!content) throw new Error(`${exp.slug}: unknown experienceType "${type}". Add it to CONTENT in tests/ar/support/content.ts.`);
  return { type, ...content };
}
