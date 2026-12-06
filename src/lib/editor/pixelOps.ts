import type { LayerBitmap, Point, Size } from "@/types/editor";

import { borderPixels, removeColorFromPixels, type RemoveColorOptions, type Rgb } from "./floodFill";
import { loadImageElement } from "./imageFiles";

/**
 * Pixel edits on an image layer's bitmap. Each returns a new bitmap and leaves the
 * source untouched, so undo history can keep pointing at the old one.
 * Points and sizes are in the layer's own units; `scale` maps them to image pixels.
 */

export interface PixelScale {
  x: number;
  y: number;
}

interface Surface {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
}

function createSurface(width: number, height: number): Surface {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not edit the image.");
  return { canvas, context };
}

async function openBitmap(src: string): Promise<Surface> {
  const image = await loadImageElement(src);
  const surface = createSurface(image.naturalWidth, image.naturalHeight);
  surface.context.drawImage(image, 0, 0);
  return surface;
}

async function saveBitmap(canvas: HTMLCanvasElement): Promise<LayerBitmap> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error("The edit could not be saved."))),
      "image/png",
    );
  });
  const src = URL.createObjectURL(blob);
  await loadImageElement(src);
  return { src, naturalWidth: canvas.width, naturalHeight: canvas.height };
}

/**
 * Draws a shape into a mask, optionally with a soft edge. The soft edge comes from
 * drawing the shape off-canvas and letting only its blurred shadow land on the mask,
 * which works in every browser (unlike canvas filters).
 */
function drawMask(
  width: number,
  height: number,
  scale: PixelScale,
  blur: number,
  draw: (context: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const { canvas, context } = createSurface(width, height);
  if (blur < 0.5) {
    context.setTransform(scale.x, 0, 0, scale.y, 0, 0);
  } else {
    const offset = width + blur * 4 + 16;
    context.shadowColor = "#000";
    context.shadowBlur = blur;
    context.shadowOffsetX = offset;
    context.setTransform(scale.x, 0, 0, scale.y, -offset, 0);
  }
  draw(context);
  return canvas;
}

function tracePath(context: CanvasRenderingContext2D, points: readonly Point[]): void {
  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
}

/** Erases everything inside the outline, or everything outside it. */
export async function cutWithPath(
  src: string,
  outline: readonly Point[],
  scale: PixelScale,
  options: { remove: "inside" | "outside"; feather: number },
): Promise<LayerBitmap> {
  const { canvas, context } = await openBitmap(src);
  const mask = drawMask(canvas.width, canvas.height, scale, options.feather * scale.x * 2, (m) => {
    tracePath(m, outline);
    m.closePath();
    m.fill();
  });
  context.globalCompositeOperation =
    options.remove === "inside" ? "destination-out" : "destination-in";
  context.drawImage(mask, 0, 0);
  return saveBitmap(canvas);
}

/** Erases along a brush stroke. */
export async function eraseStroke(
  src: string,
  stroke: readonly Point[],
  scale: PixelScale,
  options: { size: number; softness: number },
): Promise<LayerBitmap> {
  const { canvas, context } = await openBitmap(src);
  const blurUnits = (options.size * options.softness) / 200;
  const mask = drawMask(canvas.width, canvas.height, scale, blurUnits * scale.x * 2, (m) => {
    m.lineCap = "round";
    m.lineJoin = "round";
    m.lineWidth = Math.max(1, options.size - blurUnits);
    tracePath(m, stroke);
    const first = stroke[0];
    if (stroke.length === 1 && first) m.lineTo(first.x, first.y);
    m.stroke();
  });
  context.globalCompositeOperation = "destination-out";
  context.drawImage(mask, 0, 0);
  return saveBitmap(canvas);
}

/** Paints a brush stroke. `source` is the bitmap to paint on, or the size of a new empty one. */
export async function paintStroke(
  source: string | Size,
  stroke: readonly Point[],
  scale: PixelScale,
  options: { size: number; softness: number; color: string; opacity: number },
): Promise<LayerBitmap> {
  const { canvas, context } =
    typeof source === "string"
      ? await openBitmap(source)
      : createSurface(Math.round(source.width), Math.round(source.height));
  const blurUnits = (options.size * options.softness) / 200;
  const mask = drawMask(canvas.width, canvas.height, scale, blurUnits * scale.x * 2, (m) => {
    m.lineCap = "round";
    m.lineJoin = "round";
    m.lineWidth = Math.max(1, options.size - blurUnits);
    tracePath(m, stroke);
    const first = stroke[0];
    if (stroke.length === 1 && first) m.lineTo(first.x, first.y);
    m.stroke();
  });
  // Tint the stroke's shape with the brush color.
  const tint = mask.getContext("2d");
  if (tint) {
    tint.setTransform(1, 0, 0, 1, 0, 0);
    tint.shadowColor = "transparent";
    tint.globalCompositeOperation = "source-in";
    tint.fillStyle = options.color;
    tint.fillRect(0, 0, mask.width, mask.height);
  }
  context.globalAlpha = options.opacity;
  context.drawImage(mask, 0, 0);
  return saveBitmap(canvas);
}

export function createBlankBitmap(size: Size): Promise<LayerBitmap> {
  return saveBitmap(createSurface(Math.round(size.width), Math.round(size.height)).canvas);
}

const AI_TARGET_PIXELS = 1_000_000;
const AI_MIN_PIXELS = 655_360;

/** A size close to the image's shape that the AI model accepts: edges in steps of 16, at most 3:1. */
export function aiRequestSize(image: Size): Size {
  const aspect = Math.min(3, Math.max(1 / 3, image.width / image.height));
  let width = Math.round(Math.sqrt(AI_TARGET_PIXELS * aspect) / 16) * 16;
  let height = Math.round(width / aspect / 16) * 16;
  while (width * height < AI_MIN_PIXELS) {
    width += 16;
    height = Math.round(width / aspect / 16) * 16;
  }
  return { width, height };
}

/** The bitmap as a PNG data URL scaled to `size`, for sending to the AI model. */
export async function encodeForAi(src: string, size: Size): Promise<string> {
  const image = await loadImageElement(src);
  const { canvas, context } = createSurface(size.width, size.height);
  context.drawImage(image, 0, 0, size.width, size.height);
  return canvas.toDataURL("image/png");
}

/** Keeps only the parts of the bitmap that are opaque in `maskSrc` (stretched to fit). */
export async function applyAlphaMask(src: string, maskSrc: string): Promise<LayerBitmap> {
  const { canvas, context } = await openBitmap(src);
  const mask = await loadImageElement(maskSrc);
  context.globalCompositeOperation = "destination-in";
  context.drawImage(mask, 0, 0, canvas.width, canvas.height);
  return saveBitmap(canvas);
}

/**
 * Removes a color. With a seed (image pixels) it removes the color under it; without
 * one it treats the colors in the image's corners as the background and removes them
 * inward from the edges.
 */
export async function removeColor(
  src: string,
  seed: Point | null,
  options: RemoveColorOptions,
): Promise<{ bitmap: LayerBitmap; removed: number }> {
  const { canvas, context } = await openBitmap(src);
  const { width, height } = canvas;
  const pixels = context.getImageData(0, 0, width, height);
  const data = pixels.data;
  const colorAt = (pixel: number): Rgb | null => {
    const offset = pixel * 4;
    if ((data[offset + 3] ?? 0) === 0) return null;
    return [data[offset] ?? 0, data[offset + 1] ?? 0, data[offset + 2] ?? 0];
  };

  let removed = 0;
  if (seed) {
    const x = Math.floor(seed.x);
    const y = Math.floor(seed.y);
    if (x >= 0 && y >= 0 && x < width && y < height) {
      const pixel = y * width + x;
      const reference = colorAt(pixel);
      if (reference) {
        removed = removeColorFromPixels(data, width, height, [pixel], reference, options);
      }
    }
  } else {
    const edges = borderPixels(width, height);
    const corners = [0, width - 1, (height - 1) * width, height * width - 1];
    for (const corner of corners) {
      const reference = colorAt(corner);
      if (!reference) continue;
      removed += removeColorFromPixels(data, width, height, edges, reference, {
        ...options,
        contiguous: true,
      });
    }
  }

  context.putImageData(pixels, 0, 0);
  return { bitmap: await saveBitmap(canvas), removed };
}

export async function flipBitmap(src: string, axis: "horizontal" | "vertical"): Promise<LayerBitmap> {
  const image = await loadImageElement(src);
  const { canvas, context } = createSurface(image.naturalWidth, image.naturalHeight);
  if (axis === "horizontal") context.setTransform(-1, 0, 0, 1, canvas.width, 0);
  else context.setTransform(1, 0, 0, -1, 0, canvas.height);
  context.drawImage(image, 0, 0);
  return saveBitmap(canvas);
}
