import type { Layer, Point, Rect, Size } from "@/types/editor";

export const MIN_SCALE = 0.05;
export const MAX_SCALE = 8;
export const FIT_PADDING = 48;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Largest rect with the content's aspect ratio that fits inside `bounds`, centered.
 * Content smaller than the bounds keeps its own size unless `allowUpscale` is set.
 */
export function containRect(content: Size, bounds: Size, allowUpscale = false): Rect {
  if (content.width <= 0 || content.height <= 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  const ratio = Math.min(bounds.width / content.width, bounds.height / content.height);
  const scale = allowUpscale ? ratio : Math.min(1, ratio);
  const width = content.width * scale;
  const height = content.height * scale;
  return { x: (bounds.width - width) / 2, y: (bounds.height - height) / 2, width, height };
}

export function centerPosition(canvas: Size, viewport: Size, scale: number): Point {
  return {
    x: (viewport.width - canvas.width * scale) / 2,
    y: (viewport.height - canvas.height * scale) / 2,
  };
}

/** Scale and position that show the whole canvas, never above 100%. */
export function fitView(
  canvas: Size,
  viewport: Size,
  padding = FIT_PADDING,
): { scale: number; position: Point } {
  const availW = viewport.width - padding * 2;
  const availH = viewport.height - padding * 2;
  if (availW <= 0 || availH <= 0 || canvas.width <= 0 || canvas.height <= 0) {
    return { scale: 1, position: centerPosition(canvas, viewport, 1) };
  }
  const scale = clamp(Math.min(availW / canvas.width, availH / canvas.height, 1), MIN_SCALE, 1);
  return { scale, position: centerPosition(canvas, viewport, scale) };
}

/** Zoom to `nextScale` keeping the document point under `anchor` (viewport px) still. */
export function zoomAround(
  scale: number,
  position: Point,
  nextScale: number,
  anchor: Point,
): { scale: number; position: Point } {
  const next = clamp(nextScale, MIN_SCALE, MAX_SCALE);
  const k = next / scale;
  return {
    scale: next,
    position: {
      x: anchor.x - (anchor.x - position.x) * k,
      y: anchor.y - (anchor.y - position.y) * k,
    },
  };
}

/** The part of `rect` that lies inside a canvas of `bounds`. */
export function intersectWithBounds(rect: Rect, bounds: Size): Rect {
  const x = clamp(rect.x, 0, bounds.width);
  const y = clamp(rect.y, 0, bounds.height);
  const right = clamp(rect.x + rect.width, 0, bounds.width);
  const bottom = clamp(rect.y + rect.height, 0, bounds.height);
  return { x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) };
}

/** Moves `rect` so it stays inside the canvas without changing its size. */
export function keepInsideBounds(rect: Rect, bounds: Size): Rect {
  return {
    ...rect,
    x: clamp(rect.x, 0, Math.max(0, bounds.width - rect.width)),
    y: clamp(rect.y, 0, Math.max(0, bounds.height - rect.height)),
  };
}

/** Largest centered rect of the given aspect ratio (width / height) inside the canvas. */
export function centeredAspectRect(bounds: Size, aspect: number): Rect {
  return containRect({ width: aspect, height: 1 }, bounds, true);
}

/** Layers re-based onto a canvas cropped to `rect`. */
export function shiftLayersForCrop(layers: Layer[], rect: Rect): Layer[] {
  return layers.map((layer) => ({ ...layer, x: layer.x - rect.x, y: layer.y - rect.y }));
}

export function isOverflowing(canvas: Size, viewport: Size, scale: number): boolean {
  return canvas.width * scale > viewport.width || canvas.height * scale > viewport.height;
}

type Placement = Pick<Layer, "x" | "y" | "rotation">;

function rotate(point: Point, degrees: number): Point {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos };
}

/** A document point in the layer's own unrotated space, measured from its top-left corner. */
export function toLayerPoint(point: Point, layer: Placement): Point {
  return rotate({ x: point.x - layer.x, y: point.y - layer.y }, -layer.rotation);
}

/** Position and rotation after turning the layer by `delta` degrees around its center. */
export function rotateAroundCenter(
  layer: Placement & Size,
  delta: number,
): { x: number; y: number; rotation: number } {
  const half = { x: layer.width / 2, y: layer.height / 2 };
  const before = rotate(half, layer.rotation);
  const rotation = layer.rotation + delta;
  const after = rotate(half, rotation);
  return {
    x: layer.x + before.x - after.x,
    y: layer.y + before.y - after.y,
    rotation: ((((rotation + 180) % 360) + 360) % 360) - 180,
  };
}

/** Detail of the bitmap Konva keeps for a filtered image while editing. */
export function filterCacheRatio(detail: number): number {
  return Math.min(2, Math.max(1, detail));
}

export const MAX_EXPORT_SIDE = 16384;
export const MAX_EXPORT_PIXELS = 50_000_000;

/** The largest export scale a canvas of this size allows. */
export function maxExportScale(canvas: Size): number {
  if (canvas.width <= 0 || canvas.height <= 0) return 1;
  return Math.min(
    MAX_EXPORT_SIDE / Math.max(canvas.width, canvas.height),
    Math.sqrt(MAX_EXPORT_PIXELS / (canvas.width * canvas.height)),
  );
}

/**
 * The export scale at which the sharpest visible image layer keeps every one of
 * its own pixels. Never below 1, and never past what a browser can render.
 */
export function fullResolutionScale(layers: Layer[], canvas: Size): number {
  let scale = 1;
  for (const layer of layers) {
    if (layer.kind !== "image" || !layer.visible || layer.width <= 0 || layer.height <= 0) continue;
    scale = Math.max(scale, layer.naturalWidth / layer.width, layer.naturalHeight / layer.height);
  }
  return Math.max(1, Math.min(scale, maxExportScale(canvas)));
}
