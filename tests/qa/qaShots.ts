import fs from 'node:fs';
import path from 'node:path';

/** Shared by the QA shot specs and the report teardown. */
export const SHOTS_DIR = path.resolve(import.meta.dirname, '../../qa-shots');
export const FRAGMENTS_DIR = path.join(SHOTS_DIR, '.fragments');

export interface Shot { name: string; file: string }

/** What one shot test learned; the teardown merges fragments per slug (or `home`) into report.json. */
export interface Fragment {
  slug: string; // experience slug, or 'home'
  part: string; // which test wrote it: 'ar' | 'flat' | 'landscape' | 'splash' | 'home'
  shots: Shot[];
  failures: string[];
  problems: string[];
  /** Errors the shot caused on purpose (fallback shots). Reported separately from `problems`. */
  expectedErrors?: string[];
  /** What was broken for this shot, shown in the report. */
  notes?: string[];
  sizeInMarkers?: [number, number, number];
  enterVrButton?: string;
}

export function writeFragment(f: Fragment) {
  fs.mkdirSync(FRAGMENTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(FRAGMENTS_DIR, `${f.slug}--${f.part}.json`), JSON.stringify(f, null, 1));
}
