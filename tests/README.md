# Tests

AR pages need a camera pointed at a marker, so these tests fake the camera. The harness replaces `getUserMedia` with a canvas stream that shows the experience's marker image, and Mind-AR detects it for real in headless Chrome. Everything runs on [Playwright Test](https://playwright.dev) with the installed Google Chrome; no browser download is needed.

For the review procedure (what to look at in the screenshots and what to report), see `.claude/skills/ar-qa/SKILL.md`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run test:ar` | Pass/fail tests: every experience, the carousel, home and splash pages |
| `npm run qa:shots` | Screenshots of every experience into `qa-shots/`, with `index.html` and `report.json` |

Both build the site and serve it on port 4399 first. Useful options:

- One experience: `npm run test:ar -- -g video-test`
- Against a running dev server, skipping the build: `AR_BASE_URL=http://localhost:4321 npm run test:ar`
- After a failure: `npx playwright show-report`, or open the trace named in the output.

**Stale server trap:** if something is already listening on port 4399 it is reused, even if it serves an old build. Stop it first with `fuser -k 4399/tcp`.

## Layout

| Path | Contents |
| --- | --- |
| `ar/support/constants.ts` | Selectors, timeouts and Chrome flags |
| `ar/support/fakeCamera.ts` | `installFakeCamera(page)`: the canvas camera and the found/lost counters |
| `ar/support/arPage.ts` | `createArPage(page)`: `openExperience`, `markerFound`, `hideMarker`, `modelsLoaded`, `videoPlaying`, `sizeInMarkers`, `problems`, and the `KNOWN_NOISE` list |
| `ar/support/experiences.ts` | `loadExperiences()`: reads `src/data/projectData/*.yaml`, skipping templates like the pages do |
| `ar/support/content.ts` | `contentFor(exp)`: per `experienceType`, which element is the content and how to wait for it |
| `ar/support/carousel.ts` | Carousel selectors and `carouselState()` |
| `ar/support/fallback.ts` | `breakAsset(page, path)` to 404 or corrupt a file, `fallbackShown()`, `unexpectedProblems()` |
| `ar/support/fixtures.ts` | The `test` to import in specs; adds the `ar` fixture |
| `ar/experiences.spec.ts` | Runs for every experience: marker found, content loads, no errors, sane size, no enter-VR button |
| `ar/carousel.spec.ts` | Carousel behaviour on `m5stack-product-demo`, including skipping models that fail to load |
| `ar/fallback.spec.ts` | Missing model, video, texture and marker file each show their stand-in (see `CLAUDE.md`, "Missing assets") |
| `pages.spec.ts` | Home cards and splash pages |
| `qa/` | The screenshot run and its report |

## Writing a test

```ts
import { test, expect } from './support/fixtures';

test('snow globe is found again after the marker disappears', async ({ ar }) => {
  await ar.openExperience('grovery-holiday-2024', { query: { position: 'flat' } });
  await ar.markerFound();
  await ar.hideMarker();
  await ar.markerLost();
  await ar.showMarker();
  await ar.markerFound(2); // counts are cumulative
  expect(ar.problems()).toEqual([]);
});
```

- A new experience YAML is covered automatically.
- A new `experienceType` needs one entry in `CONTENT` in `ar/support/content.ts`. Until then its tests fail on purpose.
- Detection takes 7 to 60 seconds in software rendering. Use the helpers' waits and `expect.poll`, not fixed sleeps.
- To test a broken asset, call `breakAsset` before `ar.openExperience`, then assert with `unexpectedProblems` so only the errors that case should produce are allowed.
- If a test fails because the site is broken, fix the site. Only add to `KNOWN_NOISE` for messages that are harmless by design, with a comment saying why.

## Limits

The fake camera's frame is portrait or landscape to match the viewport when the page opens, so open a page in landscape (`test.use({ viewport })`) and don't resize into it. The fake marker is still, front-on and evenly lit, and rendering is done in software. Passing tests say the page works; they say nothing about tracking stability, real-world size, readability, frame rate or the camera permission flow. Those need a real phone over HTTPS.
