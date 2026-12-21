import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export interface CarouselModel { name: string; description?: string; src: string; scale: string }

export interface Experience {
  slug: string;
  /** May be undefined: some YAMLs omit it (the page then renders as video). */
  experienceType?: 'video' | 'image' | '3d-object' | '3d-carousel' | string;
  markerImage?: string;
  markerFile?: string;
  displayFile?: string;
  /** Only for experienceType '3d-carousel'. */
  models: CarouselModel[];
  /** The whole parsed YAML. */
  data: Record<string, any>;
}

const DIR = path.resolve(import.meta.dirname, '../../../src/data/projectData');

/**
 * All experiences, same rule as src/pages/[slug]/index.astro: top-level *.yaml only (not old/),
 * skipping any file whose path contains "template". Sorted by slug.
 */
export function loadExperiences(): Experience[] {
  return fs.readdirSync(DIR, { withFileTypes: true })
    .filter(f => f.isFile() && f.name.endsWith('.yaml') && !path.join(DIR, f.name).includes('template'))
    .map(f => {
      const data = (yaml.load(fs.readFileSync(path.join(DIR, f.name), 'utf8')) ?? {}) as Record<string, any>;
      return {
        slug: f.name.replace(/\.yaml$/, ''),
        experienceType: data.experienceType,
        markerImage: data.markerImage,
        markerFile: data.markerFile,
        displayFile: data.displayFile,
        models: Array.isArray(data.models) ? data.models : [],
        data,
      };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export function getExperience(slug: string): Experience {
  const e = loadExperiences().find(x => x.slug === slug);
  if (!e) throw new Error(`No experience "${slug}" in ${DIR}`);
  return e;
}
