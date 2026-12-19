# M5Stack Product Demo: design

## Context

The goal is a new AR demo showcasing 3D models of popular M5Stack products, built from M5Stack's official STLs. It is a **portfolio piece**, so visual polish and first impression matter most.

`~/code_projects/hardware-projects/esp32-project-template` already has five converted GLBs, all from the official MIT-licensed `M5_Hardware` repo. Two gaps stand between them and this site:

- **Look:** the GLBs have placeholder materials and blank screens. The real look is applied at runtime by that project's Three.js code.
- **Page:** ARDA shows exactly one model per experience.

**Outcome:** `/m5stack-product-demo` shows one product at a time on the marker, slowly turning, with previous/next buttons and the product name.

### Decisions

| Topic | Decision |
|---|---|
| Purpose | Portfolio piece |
| Display | Carousel, one product at a time |
| Products | StickS3, StopWatch, Cardputer-Adv, PaperMono, StackChan |
| Marker | Existing `common/Generic-Marker` |
| Screens | Existing ESP32 template status screens |
| Look | Baked into the GLBs |

### Approaches considered

- **Bake into GLBs (chosen):** self-contained, reusable files; re-run the script if the originals change.
- **Apply the look in the browser:** closest match to the other site, but device code on the page and two copies to maintain.
- **Export colours from the other repo:** one source of truth, but changes a second repo.

### Non-goals

More products, tap/drag on the models, a custom marker, buy links, and any change to `esp32-project-template` (read only).

## What the viewer sees

```
 ┌──────────────────────┐
 │     camera view      │
 │     [ 3D device,     │
 │     slowly turning ] │
 │ ╭──────────────────╮ │
 │ │ ‹   StackChan  › │ │
 │ │ Desktop robot    │ │
 │ │       5 / 5      │ │
 │ ╰──────────────────╯ │
 └──────────────────────┘
```

My calls, open to correction:

- The control bar appears when the marker is found and hides when it is lost. The current product is remembered.
- Next/previous wrap around. StackChan goes first, as the most striking.
- Each model is scaled so its longest side is about 0.9 of the marker width. Products are **not** at true relative size.
- Turning is a slow full rotation, off when the phone asks for reduced motion.

## Design

### 1. Bake script: `tools/models/`

- `bake.js` (plain Node ESM, like `tools/video/`), run with `npm run models:bake`.
- `source/`: copies of the five GLBs from `web/public/models/` and the five `docs/hardware/screens/<id>-status.png`, so the bake is reproducible from this repo alone.
- `looks.js`: colour, roughness, metalness, clearcoat and opacity per device and material slot. Values come from `web/src/lib/device3d/look.ts` and `devices/<id>.ts`.
- Output: `public/project-files/m5stack-product-demo/3d-objects/<id>.glb`.
- New devDependencies, via `pnpm add -D`: `@gltf-transform/core`, `@gltf-transform/extensions`, `@gltf-transform/functions`, `meshoptimizer`. Use the other project's versions.

Details that are easy to get wrong:

- Convert sRGB hex colours to linear for `baseColorFactor`.
- `screen` gets the PNG as its base colour texture with `KHR_materials_unlit`. The source UVs run bottom-to-top and glTF runs top-to-bottom, so **flip V**.
- PaperMono's screen keeps its off-white paper tint.
- `glass` is additive in the original, which glTF cannot express. Use a faint glossy alpha-blend, or drop the node if it dulls the screen.
- Skip the runtime grain bump.
- Fail with an error if a GLB material slot has no look. Keep meshopt compression.

### 2. Meshopt decoder

- Add `public/thirdPartyPlugins/meshopt_decoder-1.3.0.js`, copied from meshoptimizer's `meshopt_decoder.cjs` (it sets `window.MeshoptDecoder`, which A-Frame expects).
- In `ArScene.astro`, set `gltf-model="meshoptDecoderPath: ..."`. This adds about 29 KB to every AR page and lets any future experience use compressed GLBs.

### 3. Carousel

- **YAML:** new `experienceType: 3d-carousel` with a `models:` list. `displayFile` is not needed for it.

  ```yaml
  models:
    - name: StackChan
      description: Desktop robot with a CoreS3 face
      src: /project-files/m5stack-product-demo/3d-objects/stackchan.glb
      scale: "13.1 13.1 13.1"
  ```

  Starting scales: StackChan 13.1, Cardputer-Adv 10.7, StopWatch 17.3, StickS3 18.8, PaperMono 8.9.
- **`src/types/projectData.ts`:** add the type and a `CarouselModel` interface, make `displayFile` optional, and update `isProjectData`.
- **`src/components/ARComponents/ArCarousel.astro`:** one entity per model, each wrapping the existing `ArObject` with `experienceType="3d-object"` and an explicit `modelPosition="0 0 0"`. Rotation uses A-Frame's built-in `animation`. Only the active model is visible.
- **`src/components/ARComponents/ArCarouselControls.astro`:** the HTML bar, placed outside `<a-scene>`. Reuse `ArToolbar`'s styling, z-index and `astro-icon` usage. Buttons are at least 44px with `aria-label`s; the name is an `aria-live` region.
- **`src/utils/arCarousel.ts`:** index, wrap-around, visibility, label, and `targetFound`/`targetLost` on `#mind-ar-target`.
- **`src/pages/[slug]/index.astro`:** render the carousel inside `ObjectWrapper` for this type, otherwise `ArObject` exactly as today.
- **Lighting:** judge A-Frame's default lights in a screenshot first. If the plastics look flat, add lights only inside the carousel so other demos do not change.

### 4. Content and docs

- `src/data/projectData/m5stack-product-demo.yaml`: generic marker, `position: wall`, `uiPreset: product`, `backgroundImage: null`, `pdfs.available: false`. This creates the AR page, splash page and home card.
- `CREDITS.md`: M5Stack MIT notice and source STL paths (adapted from the other project), plus the meshoptimizer notice.
- `tools/models/README.md`: how to re-bake and add a product.
- `CLAUDE.md`: the carousel type, the bake command and the decoder.
- `general-marker-template.yaml`: a commented `models:` example.

## How the work runs

**Branch:** `feature/m5stack-product-demo`, cut from `fix/ar-config-issues`. That branch is 8 commits ahead of `main` and holds AR fixes this demo relies on.

**Team:** small, 4 subagents. The GLB filenames and YAML shape above are the contract between them. The main session owns `package.json`, the lockfile, integration and all commits.

| # | Wave | Model | Assignment | Owns |
|---|---|---|---|---|
| 1 | 1 | Sonnet | Bake script, looks, five GLBs | `tools/models/` (not its README), `public/project-files/m5stack-product-demo/` |
| 2 | 1 | Sonnet | Decoder, types, carousel, page wiring | decoder file, `ArScene`, `ArCarousel*`, `arCarousel.ts`, `projectData.ts`, `[slug]/index.astro` |
| 3 | 1 | Haiku | YAML, credits, docs | `m5stack-product-demo.yaml`, template YAML, `CREDITS.md`, `CLAUDE.md`, `tools/models/README.md` |
| 4 | 2 | Sonnet | Fresh review of the full diff | read only |

**Checkpoints:** medium, about 5 commits, each tagged with the session name.

1. Design doc: this plan's design saved to `docs/superpowers/specs/2026-12-19-m5stack-product-demo-design.md`
2. Bake tool, source files and finished GLBs
3. Decoder and carousel
4. The M5Stack experience, credits and docs
5. Fixes from review and visual checks

After approval, `superpowers:writing-plans` turns this into the task-level plan before coding. Pushing and opening a PR are asked about at the end.

## Verification

1. **Baseline:** record `npm run check` results before changing anything, so existing errors are not mistaken for new ones.
2. **Bake:** run it twice and confirm identical output. Confirm every file has the expected materials and an embedded screen, and stays under about 450 KiB.
3. **Checks:** `npm run check` and `npm run build`. Confirm the AR page, splash page and home card exist in `dist/`.
4. **Simulated AR:** in Playwright against the dev server, replace `getUserMedia` with a canvas stream showing `Generic-Marker.png`, so Mind-AR really detects it. Then confirm:
   - all five models load with no console errors
   - screens are upright and not mirrored; colours match the other project's `/three-js-test` page
   - next, previous and wrap-around work; the bar hides when the marker disappears
   - `?position=flat` and a phone-sized viewport look right
5. **Regression:** `/grovery-holiday-2024` (single 3D model) and `/video-test` still work in the same setup.
6. **Real phone (Alec):** tracking, size, readability and smoothness need a real device over HTTPS, such as a Netlify preview. I will report this as not verified until you have tried it.

## Changes made while building

- StackChan's scale is 11, not 13.1: at 13.1 it ran off a phone screen when turned.
- Descriptions are shorter, so they fit a 320 px wide screen.
- `ArCarouselLights.astro` was added. A-Frame's default lights looked flat on the dark plastics.
- A-Frame's "enter VR" button is hidden on carousel pages, where it sat behind the control bar.
- The lockfile was updated with pnpm 9, not 12 (see `CLAUDE.md`).
