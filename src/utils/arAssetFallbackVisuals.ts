// Stand-ins for missing AR assets, drawn entirely in code (canvas textures, no files or fonts to fetch).
// Loud on purpose, like Source's red ERROR model and purple/black missing-texture checker.
import type { AssetErrorKind } from './arAssetFallback';

/** Edge of the ERROR box, in marker widths. */
const BOX_SIZE = 0.8;
const MAGENTA = '#ff00ff';
const FONT = 'bold {px}px "Arial Black", Impact, Arial, sans-serif';

const THREE = () => (window as any).AFRAME.THREE;
const shared = new Map<string, any>();

function once<T>(key: string, make: () => T): T {
  if (!shared.has(key)) shared.set(key, make());
  return shared.get(key);
}

function drawCanvas(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new (THREE().CanvasTexture)(canvas);
  if (THREE().SRGBColorSpace) texture.colorSpace = THREE().SRGBColorSpace;
  return texture;
}

/** Centered text shrunk until it fits `maxWidth`. */
function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, maxWidth: number) {
  ctx.font = FONT.replace('{px}', String(size));
  const width = ctx.measureText(text).width;
  if (width > maxWidth) ctx.font = FONT.replace('{px}', String(Math.floor((size * maxWidth) / width)));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function errorTexture() {
  return once('error-face', () => drawCanvas(256, 256, ctx => {
    ctx.fillStyle = '#d40000';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#ffd0d0';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 242, 242);
    ctx.fillStyle = '#fff0f0';
    fitText(ctx, 'ERROR', 128, 128, 80, 200);
  }));
}

/** Magenta/black checker with squares kept square for the plane's aspect ratio, plus a label. */
function checkerTexture(kind: AssetErrorKind, aspect: number) {
  const width = 384;
  const height = Math.round(Math.min(Math.max(width / aspect, 64), 768));
  return once(`checker:${kind}:${aspect.toFixed(2)}`, () => drawCanvas(width, height, ctx => {
    const square = Math.max(8, Math.round(Math.min(width, height) / 6));
    for (let y = 0; y * square < height; y++) {
      for (let x = 0; x * square < width; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#000000' : MAGENTA;
        ctx.fillRect(x * square, y * square, square, square);
      }
    }
    const label = Math.min(height * 0.3, 54);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, height / 2 - label, width, label * 2);
    ctx.fillStyle = MAGENTA;
    fitText(ctx, `MISSING ${kind.toUpperCase()}`, width / 2, height / 2, label * 1.1, width * 0.92);
  }));
}

/** World-space scale of `el` relative to the marker anchor, so a stand-in can cancel it. */
function scaleBelowMarker(el: any): [number, number, number] {
  const anchor = el.closest('[mindar-image-target]')?.object3D;
  const product: [number, number, number] = [1, 1, 1];
  for (let o = el.object3D; o && o !== anchor; o = o.parent) {
    product[0] *= o.scale.x; product[1] *= o.scale.y; product[2] *= o.scale.z;
  }
  return product;
}

/**
 * Adds a red ERROR box as a child of the failed model, sized to about BOX_SIZE marker widths whatever the
 * model's own scale, rotation or wrapper scale were. Being a child, it follows the model's visibility.
 */
export function addErrorBox(model: any): HTMLElement {
  const box = document.createElement('a-entity') as any;
  const mesh = new (THREE().Mesh)(
    once('box-geometry', () => new (THREE().BoxGeometry)(1, 1, 1)),
    once('box-material', () => new (THREE().MeshBasicMaterial)({ map: errorTexture() })),
  );
  const [sx, sy, sz] = scaleBelowMarker(model);
  mesh.scale.set(BOX_SIZE / sx, BOX_SIZE / sy, BOX_SIZE / sz);
  mesh.quaternion.copy(model.object3D.quaternion).invert();
  box.setObject3D('mesh', mesh);
  model.appendChild(box);
  return box;
}

/** Waits for the entity's components (A-Frame's material component swaps the mesh's material while loading). */
function whenLoaded(el: any, apply: () => void) {
  if (el.hasLoaded) apply();
  else el.addEventListener('loaded', apply, { once: true });
}

/** Re-textures an image/video plane in place, keeping its width and height. */
export function applyChecker(el: any, kind: AssetErrorKind) {
  whenLoaded(el, () => {
    const mesh = el.getObject3D('mesh');
    if (!mesh) return;
    const { width = 1, height = 1 } = mesh.geometry.parameters ?? {};
    const map = checkerTexture(kind, width / height);
    mesh.material = once(`plane-material:${map.id}`, () =>
      new (THREE().MeshBasicMaterial)({ map, side: THREE().DoubleSide }));
  });
}

/** Gives a loaded glTF's untextured materials the checker; returns false if it had none. */
export function applyCheckerToModel(model: any): boolean {
  const map = checkerTexture('texture', 1);
  let changed = false;
  model.getObject3D('mesh')?.traverse((o: any) => {
    for (const material of [o.material].flat()) {
      if (!material || material.map || !('map' in material)) continue;
      material.map = map;
      material.needsUpdate = true;
      changed = true;
    }
  });
  return changed;
}
