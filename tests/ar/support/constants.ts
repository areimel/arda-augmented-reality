/** Shared knowledge for the AR harness: selectors, timeouts, Chrome flags. One place to change each. */

/** The Mind-AR anchor entity. Its world scale is the "marker unit" used by sizeInMarkers. */
export const TARGET_SELECTOR = '#mind-ar-target';

/** Page globals set by the fake camera (see fakeCamera.ts). */
export const GLOBALS = { show: '__showMarker', found: '__found', lost: '__lost' } as const;

/** Marker image used when an experience has no markerImage of its own. */
export const DEFAULT_MARKER = '/project-files/common/Generic-Marker.png';

export const TIMEOUTS = {
  /** Mind-AR compiles + detects in software (SwiftShader TF.js): the old harness needed up to 90 s. */
  detect: 90_000,
  /** glTF download + parse, per wait. */
  modelLoad: 90_000,
  /** Video start / unpause, per wait. */
  video: 60_000,
  /** targetLost fires after Mind-AR's missTolerance frames. */
  lost: 30_000,
  /** Whole test: detection + model loads + extras, under 3 parallel software renderers. */
  test: 240_000,
  /** Plain expect() polling. */
  expect: 15_000,
} as const;

/**
 * Chrome flags. Headless Chrome has no GPU, but A-Frame/three.js and Mind-AR's TF.js (WebGL backend)
 * both need WebGL, so use software rendering: SwiftShader via ANGLE. `--enable-unsafe-swiftshader`
 * is required because recent Chrome disables the SwiftShader fallback by default.
 * `--autoplay-policy` lets videos play without a user gesture (real phones use the tap-to-start UI).
 */
export const CHROME_ARGS = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--autoplay-policy=no-user-gesture-required',
];

export const DEFAULT_VIEWPORT = { width: 390, height: 844 };
