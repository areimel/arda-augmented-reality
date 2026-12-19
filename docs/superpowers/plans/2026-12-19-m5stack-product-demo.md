# M5Stack Product Demo Implementation Plan

> **For agentic workers:** executed by a small subagent team (see "How the work runs" in the spec). The main session commits; subagents do not.

**Goal:** `/m5stack-product-demo` shows five M5Stack products, one at a time, on the AR marker.

**Architecture:** A Node script bakes colours and screens into copies of five GLBs. A new `3d-carousel` experience type renders a `models:` list, reusing `ArObject`, with an HTML control bar outside the scene.

**Tech Stack:** Astro 5, A-Frame 1.5.0, Mind-AR 1.2.5, glTF-Transform 4.5.1, meshoptimizer 1.3.0.

**Spec:** [../specs/2026-12-19-m5stack-product-demo-design.md](../specs/2026-12-19-m5stack-product-demo-design.md)

## Global Constraints

- Ids: `stackchan`, `cardputer`, `stopwatch`, `sticks3`, `papermono`. Carousel order is the same.
- GLB URL: `/project-files/m5stack-product-demo/3d-objects/<id>.glb`.
- `esp32-project-template` is read only.
- Existing experiences must render exactly as before.
- Install with pnpm 9 or 10. pnpm 12 re-resolves `vite-plugin-yaml` to `vite@1.0.0-rc.13` and adds about 240 packages.
- No new errors or warnings in `npm run check` (baseline: 0 errors, 0 warnings, 11 hints).

## Review Focus

- The marker is already visible before the script attaches its listeners: the bar must still appear.
- A model fails to load: the other models and the buttons keep working.
- A `models:` list with one entry: no pointless previous/next buttons.
- `3d-carousel` with a missing or empty `models:` list: the build fails with a clear message.
- The marker is lost and found again: the same product is still selected.

## Task 1: Bake the GLBs

**Files:** create `tools/models/bake.js`, `tools/models/looks.js`; inputs are in `tools/models/source/`.

**Produces:** the five GLBs at the path above; `npm run models:bake [id...]`.

- [ ] `looks.js` exports `LOOKS`, keyed by id then material slot: `{ color, roughness, metalness, clearcoat, clearcoatRoughness, opacity }`, with the values from the other project's `look.ts` and `devices/<id>.ts`.
- [ ] `bake.js` applies them: linear base colours, unlit screen with embedded PNG and flipped V, PaperMono tint `#e9e7df`, faint alpha-blended glass, meshopt compression.
- [ ] A slot with no look, or an unknown id, exits non-zero and names it.
- [ ] Two runs give identical sha256 sums; every file is under 450 KiB.

## Task 2: Carousel

**Files:** create `public/thirdPartyPlugins/meshopt_decoder-1.3.0.js`, `src/components/ARComponents/ArCarousel.astro`, `ArCarouselControls.astro`, `src/utils/arCarousel.ts`; modify `ArScene.astro`, `src/types/projectData.ts`, `src/pages/[slug]/index.astro`.

**Produces:**
- `interface CarouselModel { name: string; description?: string; src: string; scale?: string; rotation?: string }`
- `ProjectData.models?: CarouselModel[]`, `ExperienceType` gains `'3d-carousel'`, `displayFile` becomes optional.
- DOM: `[data-carousel-item="<index>"]` entities, `#ar-carousel-controls`, buttons `[data-carousel-step="-1|1"]`.

- [ ] Decoder added and set on `ArScene`.
- [ ] Carousel, controls and page branch built, covering every Review Focus line.
- [ ] `npm run check` adds no errors or warnings.

## Task 3: Content and docs

**Files:** create `src/data/projectData/m5stack-product-demo.yaml`, `CREDITS.md`, `tools/models/README.md`; modify `general-marker-template.yaml`, `CLAUDE.md`.

- [ ] YAML lists the five models with the spec's starting scales.
- [ ] Credits name every source STL and include M5Stack's MIT text.

## Task 4: Integrate and verify

- [ ] Run the spec's Verification section in a browser with a simulated camera.
- [ ] Fresh review of the branch diff; fix what is real.
