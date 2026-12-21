---
name: ar-qa
description: Use after changing an AR experience, A-Frame/AR component, 3D model, video or experience YAML; before claiming AR work is done; or when asked to QA, review or "look at" an AR experience. Runs the fake-camera test harness and reviews screenshots, since AR pages cannot otherwise be seen without a phone and a printed marker.
---

# AR QA review

AR pages need a camera and a marker, so you normally can't see your own work. The harness fakes the camera in headless Chrome so Mind-AR really detects the marker. Run it, then **look at the screenshots**; passing tests alone don't say it looks right. Harness internals and writing tests: `tests/README.md`.

## 1. Run

| Command | Gives you |
| --- | --- |
| `npm run test:ar` | Pass/fail for every experience (marker found, content loads, no errors, sane size, no VR button), carousel behaviour, home and splash pages. |
| `npm run qa:shots` | `qa-shots/`: PNGs, `index.html` contact sheet and `report.json`. Wiped at the start of each run. |

- It builds the site and serves it on port **4399**. If something already listens there, it is reused, **even if it serves an old build**. After changing `src/`, kill it first (`fuser -k 4399/tcp`) or you will review stale output.
- To test one experience: `npm run qa:shots -- -g <slug>` (same for `test:ar`). A `-g` run still wipes `qa-shots/`.
- To use a running dev server instead of build+preview: `AR_BASE_URL=http://localhost:4321 npm run qa:shots`. Dev servers encode the LAN IP in splash QR codes, which is expected.
- Detection runs in software rendering; a full shots run takes a few minutes. Don't re-run it to "see if it's flaky" without reading the failure first.

## 2. Review

1. Read `qa-shots/report.json`. For each experience: `failures` (a capture step timed out, so something never loaded or played), `problems` (console errors/warnings, failed requests), `sizeInMarkers` (content bounding box in marker widths; a model under about 0.2 is nearly invisible, over about 2 spills off the marker; the tests fail above 2.5), `enterVrButton` (must be `none`, or `none in DOM` when the button isn't rendered at all).
2. Open the PNGs with the Read tool. Names: `<slug>--phone|landscape|flat|splash.png`, carousels also `<slug>--<model>--front|angle.png`, plus `home.png`. Carousel shots have the spin stopped at fixed yaws (0° and -35°), so you can compare them with an earlier run. Check:
   - Content is visible, centred on the marker (the white card in the camera background), not tiny, not clipped by the viewport.
   - Upright and not mirrored; text or logos on a model or video read correctly.
   - Textures and colours are present: no solid black, grey or untextured models. Video shows frames, not a black plane.
   - **Control bar / overlay** (scanning overlay, carousel bar) does not cover the content and is not cut off at 390 px wide, and in landscape (844x390). Also think about 320 px, which the harness doesn't shoot.
   - No A-Frame "enter VR" glasses button in the bottom-right corner.
   - `--flat` lies flat on the marker (floor-like), `--phone` stands upright like on a wall.
   - **A red "ERROR" box, a magenta/black checker (text "MISSING VIDEO", "MISSING IMAGE", or on a textured model's untextured parts) or a red "Marker file could not be loaded" bar in the scanning overlay means an asset failed to load. Blocker.** The cause is the `AR asset missing (...)` line in that experience's `problems` in `report.json`.
   - The `fallback--model|video|texture|marker.png` shots (own section at the bottom of `index.html`, `fallbacks` in `report.json`) show those stand-ins on purpose, with an asset blocked. Their errors are listed as `expectedErrors`, not `problems`; they are not a site problem.
   - Splash: QR code rendered, marker image shown, heading and links readable. Home: one card per experience.
3. Change something and rerun. Compare only against your own earlier shots, not against other machines: software rendering differs.

## 3. Report

Give a short findings list, each with severity (blocker / should fix / nit), the screenshot path, and what you saw. Say what you did **not** look at. Always end with:

**Not verified, needs a real phone:** tracking stability and jitter as the phone moves; real-world size and distance; readability in real lighting; frame rate and heat; the camera permission flow over HTTPS (see `UPDATE_PLAN_LOCALHOST.md`); video audio.

## How the fake camera works, and its limits

The fixture replaces `getUserMedia` with a 480x640 canvas stream (grey wall, marker on a white card, 15 fps), so Mind-AR sees a real marker and fires real `targetFound`/`targetLost`. Chrome runs with SwiftShader, so WebGL works without a GPU. `ar.hideMarker()` / `showMarker()` toggle the marker to test loss and re-detection.

Limits: the marker is static, front-on and perfectly lit, so tracking quality tells you nothing. Colours, lighting and performance come from a software renderer and are not representative. Only the marker named in the YAML (`markerImage`) is shown.

## Adding coverage

- New experience: add the YAML in `src/data/projectData/`. Tests and shots loop over the YAML files, so it is covered automatically; set `experienceType`.
- New `experienceType`: add one entry to `CONTENT` in `tests/ar/support/content.ts` (selector, "loaded" wait, optional "works" check). The specs and the screenshots both read it, and an unknown type fails loudly until you do.
- A genuine site problem makes a test fail. Fix the site; don't loosen the test.
