// Materials per device and GLB material slot, taken from the esp32-project-template
// viewer (web/src/lib/device3d/look.ts and devices/<id>.ts). Colours are sRGB hex;
// bake.js converts them. Runtime-only values (envMapIntensity, grain bump, ior) are
// left out because glTF has no place for them.

const base = { roughness: 1, metalness: 0, clearcoat: 0, clearcoatRoughness: 0, opacity: 1 };

/** Glossy injection-moulded plastic in any colour. */
const plastic = (color, over = {}) => ({
  ...base, color, roughness: 0.35, clearcoat: 0.2, clearcoatRoughness: 0.3, ...over,
});

/** Bead-blasted matte plastic. */
const matte = (color, over = {}) => ({ ...base, color, roughness: 0.62, ...over });

const matteBlackPlastic = matte('#1c1c1f');

const PRESETS = {
  matteBlackPlastic,
  // The original glass is additive (adds reflections, never dims). glTF cannot say that, so
  // this is a nearly clear, very glossy black layer; opacity is the only change from the original.
  glass: { ...base, color: '#000000', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, opacity: 0.05 },
  mask: { ...base, color: '#030304', roughness: 0.9 },
  interior: { ...base, color: '#1a211d' },
  // Unlit, so only the colour matters: white shows the PNG as is.
  screen: { ...base, color: '#ffffff' },
  paper: { ...base, color: '#e9e7df' },
};

const { glass, mask, interior, screen, paper } = PRESETS;

const orange = '#f27d20';
const softShell = { roughness: 0.6, clearcoat: 0 };
const papermonoShell = plastic('#c4c5c8', softShell);

export const LOOKS = {
  stackchan: {
    shell: plastic('#dcdddf', softShell),
    frame: plastic('#f2f3f3'),
    body: plastic('#c9cbcd'),
    cover: plastic('#6f7278'),
    base: plastic('#5f6268', { roughness: 0.55, clearcoat: 0.05 }),
    'base-cover': plastic('#54575d', { roughness: 0.6, clearcoat: 0 }),
    light: plastic('#7fd3d8', { roughness: 0.25, clearcoat: 0.4, opacity: 0.85 }),
    glass, mask, interior, screen,
  },
  cardputer: {
    front: plastic('#d9d8d3'),
    back: plastic('#c9c8c3'),
    keys: plastic('#8f9195'),
    bezel: plastic('#26272a'),
    details: plastic('#e07a1f'),
    glass, mask, interior, screen,
  },
  stopwatch: {
    body: matteBlackPlastic,
    'key-a': plastic('#f2b01e'),
    'key-b': plastic('#2b7fd4'),
    power: plastic('#e2392c'),
    glass, mask, interior, screen,
  },
  sticks3: {
    body: plastic(orange),
    shell: plastic(orange),
    'key-a': plastic('#f58f33'),
    glass, mask, interior, screen,
  },
  papermono: {
    body: papermonoShell,
    'key-a': papermonoShell,
    'key-b': papermonoShell,
    power: plastic('#e2452f'),
    mask: plastic('#dcdcd8', { roughness: 0.6, clearcoat: 0 }),
    nfc: plastic('#0c0c0e', { roughness: 0.5, clearcoat: 0.1 }),
    screen: paper,
  },
};
