# Model bake tool

`bake.js` prepares the M5Stack product GLBs used by the `/m5stack-product-demo` experience.

It takes each source model and its screen image, applies the colours and materials in `looks.js`, and writes the result to `public/project-files/m5stack-product-demo/3d-objects/<id>.glb`.

## Inputs

- `source/<id>.glb`: the device model.
- `source/<id>-status.png`: the screen image, embedded as the screen's texture.
- `looks.js`: per device and material slot, the colour, roughness, metalness, clearcoat and opacity. A slot with no entry makes the bake fail.

The source files were converted from M5Stack's STL files in the `esp32-project-template` project, which is not part of this repository. Its CREDITS list the STL files used.

## Running

```sh
npm run models:bake               # all products
npm run models:bake -- stackchan  # one product
```

Two runs should produce identical files.

## Adding a product

1. Put the device model in `source/<id>.glb`, converted from the vendor STL as the existing five were.
2. Add the screen image as `source/<id>-status.png`.
3. Add an entry for `<id>` in `looks.js`, with a value for every material slot in the GLB.
4. Run `npm run models:bake -- <id>`.
5. Add a `models:` entry to `src/data/projectData/m5stack-product-demo.yaml`, with `src` pointing at the baked file and a starting `scale`.
6. Add the source STL and licence to `CREDITS.md`.
