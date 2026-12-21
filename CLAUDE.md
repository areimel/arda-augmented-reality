# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A static **Astro 5** site that publishes marker-based AR experiences for mobile browsers, using **A-Frame** for 3D and **Mind-AR** for image tracking. Each experience is one YAML file; pages are generated from it.

## Commands

The lockfile is `pnpm-lock.yaml`, so install with `pnpm install`. Scripts run with either `npm run` or `pnpm`. Use pnpm 9 or 10: pnpm 12 re-resolves `vite-plugin-yaml` to `vite@1.0.0-rc.13` and adds about 240 packages.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server on port 4321, exposed on the local network |
| `npm run build` | Static build to `dist/`. Does **not** type-check |
| `npm run preview` | Serve the production build |
| `npm run check` | Type check with `astro check` |
| `npm run video:<tool>` | FFmpeg helpers: `compress`, `convert`, `greenscreen`, `resize`, `batch`. Requires FFmpeg; options in `tools/video/README.md` |
| `npm run models:bake [id...]` | Bake colours and screens into the M5Stack GLBs. Options in `tools/models/README.md` |
| `npm run test:ar` | Playwright tests with a simulated camera. Add `-- -g <slug>` for one experience |
| `npm run qa:shots` | Screenshots of every experience into `qa-shots/` for visual review |

There is no linter. `npm run check`, `npm run build` and `npm run test:ar` are the automated checks.

**Testing AR without a phone.** `tests/` fakes the camera with a canvas stream of the marker, so Mind-AR really detects it in headless Chrome. After changing an experience, component, model or YAML, run `npm run test:ar`, then `npm run qa:shots` and look at the screenshots; the `ar-qa` skill has the review checklist and `tests/README.md` explains the harness. Tracking stability, real-world size, readability and frame rate still need a real device.

- Both test commands reuse whatever is already on port 4399, even an old build. Stop it first with `fuser -k 4399/tcp`.
- A new `experienceType` needs an entry in `tests/ar/support/content.ts`; its tests fail until then.
- Keep `public` and the test output folders in the `tsconfig.json` `exclude` list. Without it, `npm run check` parses the minified bundles there and runs out of memory, even with a larger heap.
- The `NODE_OPTIONS=...` in the `build` script comes after the command, so it is passed as an argument and has no effect.
- **Phone testing needs HTTPS.** Browsers only allow camera access on HTTPS or localhost, so a plain `http://<lan-ip>:4321` URL will not start AR. See `UPDATE_PLAN_LOCALHOST.md` for options.

## Architecture

### YAML to pages

`src/data/projectData/<slug>.yaml` is the source of truth. `src/pages/[slug]/index.astro` (AR view, `/<slug>`) and `src/pages/[slug]/splash.astro` (QR code, marker and PDFs, `/<slug>/splash`) both glob that folder in `getStaticPaths`, and `SubProjectGrid.astro` globs it for the home page. Adding a YAML file is enough to create both pages and the home page card.

- Filenames containing `template` are skipped. The same filter is in both `[slug]` pages and `SubProjectGrid`; keep them in sync.
- YAML is imported through `@rollup/plugin-yaml` and typed as `any`. `src/types/projectData.ts` documents the schema but is not enforced at build time. The exception is `siteData.yaml`, typed in `src/env.d.ts`; add new fields there as well as to `SiteData`.
- `src/data/siteData.yaml` holds site-wide branding and titles. The deployed URL used for QR codes is set separately in `astro.config.mjs` (`site` and `__BASE_URLS__`) and must match `siteURL` in that file.

### AR page composition

`[slug]/index.astro` nests: `AR-Layout` (loads `HeadAR`) → `CustomUI` (scanning overlay) + `ArScene` → `ArAssets`, `Camera`, and the `#mind-ar-target` entity → `ObjectWrapper` → `ArObject`.

- `HeadAR.astro` loads A-Frame, Mind-AR and the shader plugins as `is:inline` scripts from `public/thirdPartyPlugins/`. Versions are pinned by filename and are not npm dependencies.
- `ArObject.astro` picks the A-Frame element from `experienceType` and contains the inline script that plays/pauses video on Mind-AR's `targetFound`/`targetLost`.
- `ObjectWrapper.astro` holds the wall/flat/card position presets and writes them to `data-*` attributes on `#objectWrapper`. `src/utils/arFunctions.ts` reads those at runtime and applies the `?position=wall|flat|card` URL parameter used by splash page QR codes.
- `CustomUI.astro` defines the `uiPreset` text. `ArMenu` and `ArToolbar` (and its popups) are built but commented out there.
- `ArScene.astro` sets the meshopt decoder (`public/thirdPartyPlugins/meshopt_decoder-1.3.0.js`) on `gltf-model`, so compressed GLBs load.
- `experienceType: 3d-carousel` renders a `models:` list instead of `displayFile`. Each entry needs its own `scale`; `modelSettings`' `modelScale`, `modelRotation` and `modelPosition` are ignored. It is rendered by `ArCarousel.astro`, `ArCarouselLights.astro`, `ArCarouselControls.astro` (the HTML bar outside the scene) and `src/utils/arCarousel.ts`.

### Missing assets

`src/utils/arAssetFallback.ts` runs on every AR page (started from `HeadAR.astro`) and makes a failed asset obvious instead of invisible, on the live site too:

- Missing model: a red "ERROR" box about 0.8 marker widths across. Missing image or video: a magenta and black checker on the same plane. Missing texture inside a glTF: the checker on that model's untextured materials. Missing marker file: a red line in the scanning overlay.
- The failed element gets `data-asset-error="<kind>"` and fires a bubbling `asset-error` event; the stand-in has `data-asset-fallback`. Each failure logs one `AR asset missing (<kind>): <path>` console error. Use the exported constants, not the strings.
- The stand-ins are drawn in code (`arAssetFallbackVisuals.ts`), with no files or fonts to fetch. Keep it that way so the fallback cannot itself fail.
- The carousel (`arCarousel.ts`) skips a model that failed and counts only working ones. If every model failed it shows the first item's ERROR box with no arrows.
- An image that is corrupt but served with status 200 is not detected.

### YAML traps

- **Always set `experienceType`.** If omitted, the content renders as a video without the generated `<video>` asset, so a 3D model will not display.
- `modelSettings.scale: large` doubles the whole `#objectWrapper`, so it multiplies `modelScale`, `modelPosition` and the video size. A 3D model with no `modelScale` falls back to `0.004` and is invisible.
- `position: card` currently has the same values as `wall`; tune it in `ObjectWrapper`'s `POSITION_PRESETS`.
- `splashPage.backgroundImage` must be a string path or null. The `{active, desktop, mobile}` form in the types and template is not handled by `SplashLayout`.
- `splashPage` and `pdfs` are required by the splash page.

### Live code vs. leftovers

- Client code lives in `src/utils/*.ts`. The similarly named files in `public/scripts/` (`ar-functions.js`, `timers.js`, etc.) are older copies; only `xrextras.js` is loaded by AR pages.
- `testing-files/` and `src/data/projectData/old/` are archives from before dynamic routing and are not part of the site.
- `AR-Layout` only loads `arVideoHandler.ts` when given `type="video"`, which no page passes; video playback is handled in `ArObject`.

### Styling

Tailwind 3 plus CSS variables. `tailwind.config.cjs` maps theme names (`custom-teal`, `background-color`, `border-custom`) to variables in `src/styles/variables.css`; change values there. Import aliases (`@components`, `@layouts`, `@styles`, `@data`, `@`) are in `tsconfig.json`.

## Adding an experience

1. Copy `src/data/projectData/general-marker-template.yaml` to `<slug>.yaml`, without `template` in the name. Its comments explain each field; mind the traps above.
2. Compile the marker image to `.mind` at https://hiukim.github.io/mind-ar-js-doc/tools/compile/
3. Put the assets in `public/project-files/<slug>/` (`markers/`, `videos/`, `images/`, `3d-objects/`, `pdf/`) and reference them with root-relative paths. `public/project-files/common/` has a generic marker for testing.

The README's version of these steps (JSON files, cloned page folders) is outdated.
