# AR test harness, automated tests and QA review: design

## Why

AR pages cannot be checked the way normal web pages are: they need a camera pointed at a marker. During the M5Stack demo work, a throwaway Playwright script got round this by feeding Mind-AR a fake camera stream that shows the marker. It worked well, but it was never committed and only ran on one machine. This work makes it a permanent, documented part of the repo so coding agents can test AR changes consistently.

## Goals

- One command (`npm run test:ar`) that says pass or fail for every experience.
- One command (`npm run qa:shots`) that produces screenshots for a visual review.
- A project skill (`.claude/skills/ar-qa/`) that tells an agent how to run both and what to look for.
- New experiences are covered automatically: tests loop over `src/data/projectData/*.yaml`.

## Non-goals

- CI. Tests run locally for now.
- Pixel-diff baselines. Software rendering differs between machines, so they would be flaky.
- Replacing the real-phone check. Tracking quality, readability and smoothness still need a device; the QA skill reports these as not verified.

## Approaches considered

1. **Playwright Test (chosen).** Fixtures, retries, HTML report, `webServer` to build and serve the site. Uses the installed Chrome, so no browser download.
2. **Plain node scripts**, as in the throwaway harness. Less to install, but no reports, retries or test filtering, and every script repeats its own setup.
3. **Screenshot baselines.** Catches visual drift, but too flaky under software rendering.

## Design

- `tests/ar/support/`: the shared fixture. It replaces `getUserMedia` with a canvas stream showing the experience's `markerImage`, collects console errors, failed requests and HTTP errors, and exposes helpers: `markerFound`, `modelsLoaded`, `showMarker`/`hideMarker`, `sizeInMarkers`. It also loads the experience YAML files, using the same "skip `template`" rule as the pages.
- `tests/ar/experiences.spec.ts`: for every experience, the marker is found, the content loads, there are no console errors, the content is a sane size relative to the marker, and no "enter VR" button is visible.
- `tests/ar/carousel.spec.ts`: next, previous, wrap-around, the bar hides when the marker is lost, a broken model is skipped, reduced motion, `?position=flat`.
- `tests/pages.spec.ts`: home page cards and splash pages (QR code and links).
- `tools/qa/shots.mjs`: reuses the fixture's fake camera to save screenshots of each experience at phone and landscape sizes into `qa-shots/` (git-ignored), plus an `index.html` contact sheet.
- `playwright.config.ts`: `webServer` runs `npm run build && npm run preview`; Chrome is launched with SwiftShader so WebGL works headless.

## Side fixes in the same branch

- The snow globe in `grovery-holiday-2024` is too small; target about as wide as the marker.
- A-Frame's "enter VR" button shows on non-carousel AR pages even though `ArScene` sets `vr-mode-ui="enabled: false"`.

## Calls made without asking

- QA review produces both written findings and a contact sheet.
- Local only, no CI.
- New branch `feature/ar-test-harness` off `feature/m5stack-product-demo`.
