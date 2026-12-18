# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A static **Astro 5** site that publishes marker-based AR experiences for mobile browsers, using **A-Frame** for 3D and **Mind-AR** for image tracking. Each experience is one YAML file; pages are generated from it.

## Commands

The lockfile is `pnpm-lock.yaml`, so install with `pnpm install`. Scripts run with either `npm run` or `pnpm`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server on port 4321, exposed on the local network |
| `npm run build` | Static build to `dist/`. Does **not** type-check |
| `npm run preview` | Serve the production build |
| `npm run check` | `astro check`; currently broken, see below |
| `npm run video:<tool>` | FFmpeg helpers: `compress`, `convert`, `greenscreen`, `resize`, `batch`. Requires FFmpeg; options in `tools/video/README.md` |

There is no test suite or linter. `npm run build` is the main automated check; AR behavior needs a real device with a camera and the marker image.

- **`npm run check` runs out of memory** because it parses the minified bundles in `public/`; a larger heap does not help. It completes in seconds if `tsconfig.json` excludes `public` and `dist`, and then reports many existing errors, mostly in `testing-files/`.
- The `NODE_OPTIONS=...` in the `build` script comes after the command, so it is passed as an argument and has no effect.
- **Phone testing needs HTTPS.** Browsers only allow camera access on HTTPS or localhost, so a plain `http://<lan-ip>:4321` URL will not start AR. See `UPDATE_PLAN_LOCALHOST.md` for options.

## Architecture

### YAML to pages

`src/data/projectData/<slug>.yaml` is the source of truth. `src/pages/[slug]/index.astro` (AR view, `/<slug>`) and `src/pages/[slug]/splash.astro` (QR code, marker and PDFs, `/<slug>/splash`) both glob that folder in `getStaticPaths`, and `SubProjectGrid.astro` globs it for the home page. Adding a YAML file is enough to create both pages and the home page card.

- Filenames containing `template` get no pages, but `SubProjectGrid` does not filter them, so their home page cards link to 404s.
- YAML is imported through `@rollup/plugin-yaml` and typed as `any`. `src/types/projectData.ts` documents the schema but is not enforced at build time.
- `src/data/siteData.yaml` holds site-wide branding and titles. The deployed URL used for QR codes is set separately in `astro.config.mjs` (`site` and `__BASE_URLS__`) and currently differs from `siteURL` in that file.

### AR page composition

`[slug]/index.astro` nests: `AR-Layout` (loads `HeadAR`) → `CustomUI` (scanning overlay) + `ArScene` → `ArAssets`, `Camera`, and the `#mind-ar-target` entity → `ObjectWrapper` → `ArObject`.

- `HeadAR.astro` loads A-Frame, Mind-AR and the shader plugins as `is:inline` scripts from `public/thirdPartyPlugins/`. Versions are pinned by filename and are not npm dependencies.
- `ArObject.astro` picks the A-Frame element from `experienceType` and contains the inline script that plays/pauses video on Mind-AR's `targetFound`/`targetLost`.
- `ObjectWrapper.astro` holds the wall/flat rotation presets and writes them to `data-*` attributes on `#objectWrapper`. `src/utils/arFunctions.ts` reads those at runtime and applies the `?position=wall|flat` URL parameter used by splash page QR codes.
- `CustomUI.astro` defines the `uiPreset` text. `ArMenu` and `ArToolbar` (and its popups) are built but commented out there.

### YAML traps

- **Always set `experienceType`.** If omitted, the content renders as a video without the generated `<video>` asset, so a 3D model will not display.
- **Do not use `position: card`.** The types and template comments list it, but `ObjectWrapper` has no such preset and the build fails.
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
