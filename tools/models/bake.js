#!/usr/bin/env node

// Bakes the product GLBs: copies tools/models/source/<id>.glb, gives every material slot its
// real colour (looks.js) and puts source/<id>-status.png on the screen, so a plain glTF
// loader shows the finished product. Usage: node tools/models/bake.js [id...]

import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { NodeIO, Logger, TextureInfo } from '@gltf-transform/core';
import {
  EXTMeshoptCompression,
  KHRMaterialsClearcoat,
  KHRMaterialsUnlit,
  KHRMeshQuantization,
} from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { LOOKS } from './looks.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_DIR = path.join(here, 'source');
const OUT_DIR = path.resolve(here, '../../public/project-files/m5stack-product-demo/3d-objects');
const MAX_BYTES = 450 * 1024;

// Same quantization as the source files, so requantizing moves nothing visible.
const QUANT = { quantizePosition: 14, quantizeTexcoord: 14 };

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** '#rrggbb' to linear [r, g, b, a] for baseColorFactor. */
function linearColor(hex, alpha = 1) {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => srgbToLinear(v / 255));
  return [...rgb, alpha];
}

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function applyLook(doc, material, look, exts) {
  const alpha = look.opacity;
  material
    .setBaseColorFactor(linearColor(look.color, alpha))
    .setRoughnessFactor(look.roughness)
    .setMetallicFactor(look.metalness)
    .setAlphaMode(alpha < 1 ? 'BLEND' : 'OPAQUE');
  if (look.clearcoat > 0) {
    material.setExtension(
      'KHR_materials_clearcoat',
      exts.clearcoat
        .createClearcoat()
        .setClearcoatFactor(look.clearcoat)
        .setClearcoatRoughnessFactor(look.clearcoatRoughness)
    );
  }
}

/** The screen image, unlit. Pixel art: hard pixels up close, mipmaps when small. */
function applyScreen(doc, material, look, png, exts) {
  const texture = doc.createTexture('screen').setMimeType('image/png').setImage(png);
  material
    .setBaseColorFactor(linearColor(look.color))
    .setBaseColorTexture(texture)
    .setMetallicFactor(0)
    .setRoughnessFactor(1)
    .setAlphaMode('OPAQUE')
    .setExtension('KHR_materials_unlit', exts.unlit.createUnlit());
  material
    .getBaseColorTextureInfo()
    .setMagFilter(TextureInfo.MagFilter.NEAREST)
    .setMinFilter(TextureInfo.MinFilter.LINEAR_MIPMAP_LINEAR)
    .setWrapS(TextureInfo.WrapMode.CLAMP_TO_EDGE)
    .setWrapT(TextureInfo.WrapMode.CLAMP_TO_EDGE);
}

/** Source UVs run bottom to top, glTF runs top to bottom: v becomes 1 - v. */
function flipV(mesh) {
  for (const prim of mesh.listPrimitives()) {
    const uv = prim.getAttribute('TEXCOORD_0');
    if (!uv) continue;
    const el = [0, 0];
    for (let i = 0; i < uv.getCount(); i++) {
      uv.getElement(i, el); // normalized accessors come back as real 0..1 values
      uv.setElement(i, [el[0], 1 - el[1]]);
    }
  }
}

async function bake(io, id) {
  const looks = LOOKS[id];
  const doc = await io.read(path.join(SOURCE_DIR, `${id}.glb`));
  const exts = {
    clearcoat: doc.createExtension(KHRMaterialsClearcoat),
    unlit: doc.createExtension(KHRMaterialsUnlit),
  };
  const png = await readFile(path.join(SOURCE_DIR, `${id}-status.png`));

  const missing = doc.getRoot().listMaterials().map((m) => m.getName()).filter((n) => !looks[n]);
  if (missing.length) fail(`${id}: no look for material slot(s): ${missing.join(', ')} (add them to tools/models/looks.js)`);

  for (const material of doc.getRoot().listMaterials()) {
    const look = looks[material.getName()];
    if (material.getName() === 'screen') {
      applyScreen(doc, material, look, png, exts);
      for (const mesh of doc.getRoot().listMeshes()) {
        if (mesh.listPrimitives().some((p) => p.getMaterial() === material)) flipV(mesh);
      }
    } else {
      applyLook(doc, material, look, exts);
    }
  }

  // No dedup/prune/join: they could merge the named materials and nodes the page relies on.
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', ...QUANT }));

  const glb = await io.writeBinary(doc);
  if (glb.byteLength > MAX_BYTES) fail(`${id}: ${(glb.byteLength / 1024).toFixed(1)} KiB is over the ${MAX_BYTES / 1024} KiB limit`);
  const out = path.join(OUT_DIR, `${id}.glb`);
  await writeFile(out, glb);
  return glb.byteLength;
}

async function main() {
  const ids = process.argv.slice(2);
  const targets = ids.length ? ids : Object.keys(LOOKS);
  for (const id of targets) {
    if (!LOOKS[id]) fail(`Unknown model "${id}". Known: ${Object.keys(LOOKS).join(', ')}`);
    for (const file of [`${id}.glb`, `${id}-status.png`]) {
      await stat(path.join(SOURCE_DIR, file)).catch(() => fail(`Missing source file tools/models/source/${file}`));
    }
  }

  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const io = new NodeIO()
    .setLogger(new Logger(Logger.Verbosity.WARN))
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, KHRMaterialsClearcoat, KHRMaterialsUnlit])
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

  console.log('🧱 Baking product models\n');
  await mkdir(OUT_DIR, { recursive: true });
  for (const id of targets) {
    const bytes = await bake(io, id);
    console.log(`✓ ${id}.glb  ${(bytes / 1024).toFixed(1)} KiB`);
  }
}

main().catch((err) => fail(err.stack || err.message));
