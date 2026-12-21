import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { test as teardown } from '@playwright/test';
import { loadExperiences } from '../ar/support/experiences';
import { FRAGMENTS_DIR, SHOTS_DIR, type Fragment } from './qaShots';

/** Order shots read best in: phone view first, then the rest. */
const rank = (name: string) => [/--phone$/, /--landscape$/, /--flat$/, /--front$/, /--angle$/, /--splash$/].findIndex(re => re.test(name));
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

// Runs once after the qa-shots project: merges the per-test fragments into report.json and index.html.
teardown('write qa-shots report', () => {
  const fragments: Fragment[] = fs.existsSync(FRAGMENTS_DIR)
    ? fs.readdirSync(FRAGMENTS_DIR).map(f => JSON.parse(fs.readFileSync(path.join(FRAGMENTS_DIR, f), 'utf8')))
    : [];
  const merge = (slug: string) => {
    const parts = fragments.filter(f => f.slug === slug);
    const ar = parts.find(p => p.part === 'ar');
    return {
      slug,
      type: loadExperiences().find(e => e.slug === slug)?.experienceType ?? null,
      shots: parts.flatMap(p => p.shots).sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name)),
      problems: [...new Set(parts.flatMap(p => p.problems))],
      expectedErrors: [...new Set(parts.flatMap(p => p.expectedErrors ?? []))],
      notes: parts.flatMap(p => p.notes ?? []),
      sizeInMarkers: ar?.sizeInMarkers ?? null,
      enterVrButton: ar?.enterVrButton ?? null,
      failures: parts.flatMap(p => p.failures.map(m => `${p.part}: ${m}`)),
      ran: parts.map(p => p.part),
    };
  };
  let sha = 'unknown';
  try { sha = execSync('git rev-parse --short HEAD', { cwd: SHOTS_DIR }).toString().trim(); } catch {}
  const home = merge('home');
  const experiences = loadExperiences().map(e => merge(e.slug));
  // Assets broken on purpose, to show what the missing-asset stand-ins look like.
  const fallbacks = merge('fallbacks');
  const report = { generated: new Date().toISOString(), gitSha: sha, home, experiences, fallbacks };
  fs.writeFileSync(path.join(SHOTS_DIR, 'report.json'), JSON.stringify(report, null, 2));
  fs.rmSync(FRAGMENTS_DIR, { recursive: true, force: true });

  const list = (items: string[], cls: string) => items.length ? `<ul class="${cls}">${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : '';
  const figures = (shots: { name: string; file: string }[]) =>
    `<div class="shots">${shots.map(s => `<figure><a href="${s.file}"><img src="${s.file}" loading="lazy"></a><figcaption>${esc(s.name)}</figcaption></figure>`).join('')}</div>`;
  const section = (x: ReturnType<typeof merge>) => `<section><h2>${esc(x.slug)} <small>${esc(String(x.type ?? ''))}</small></h2>
    <p class="facts">${x.sizeInMarkers ? `content size in markers: ${x.sizeInMarkers.map(v => v.toFixed(2)).join(' × ')} · ` : ''}${x.enterVrButton ? `enter-VR button display: <b class="${x.enterVrButton.startsWith('none') ? '' : 'bad'}">${esc(x.enterVrButton)}</b>` : ''}</p>
    ${list(x.notes, 'facts')}${list(x.failures, 'bad')}${x.expectedErrors.length ? `<details><summary>${x.expectedErrors.length} expected error(s): the asset was broken on purpose, so these are not site problems</summary>${list(x.expectedErrors, 'expected')}</details>` : ''}${x.problems.length ? `<details><summary>${x.problems.length} console/network problem(s)</summary>${list(x.problems, 'warn')}</details>` : ''}
    ${figures(x.shots)}</section>`;

  fs.writeFileSync(path.join(SHOTS_DIR, 'index.html'), `<!doctype html><meta charset="utf-8"><title>AR QA shots</title>
<style>body{font:14px system-ui;margin:20px;background:#f4f4f4}section{background:#fff;padding:12px 16px;margin:16px 0;border-radius:6px}
h2 small{color:#777;font-weight:normal}.shots{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start}figure{margin:0}
img{max-height:420px;max-width:100%;border:1px solid #ccc}figcaption{font:12px monospace}.bad{color:#b00020}.warn{color:#8a5a00}.expected{color:#555}.facts{color:#555}</style>
<h1>AR QA shots</h1><p>Generated ${esc(report.generated)} · commit ${esc(sha)} (uncommitted changes are not reflected in the SHA)</p>
${[home, ...experiences].map(section).join('\n')}
<h1>Missing-asset fallbacks (deliberately broken)</h1><p>These pages were loaded with one asset blocked, to show what a viewer sees when an AR asset is missing. The errors listed are expected; the site is not broken.</p>
${section(fallbacks)}`);
});
