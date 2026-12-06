export interface RemoveColorOptions {
  /** 0..100: how different a color may be and still be removed */
  tolerance: number;
  /** Remove only pixels connected to the seeds */
  contiguous: boolean;
}

export type Rgb = readonly [number, number, number];

const MAX_DISTANCE = Math.sqrt(3 * 255 * 255);

/** Indices of the pixels on the outer edge of a width x height image. */
export function borderPixels(width: number, height: number): number[] {
  const pixels: number[] = [];
  for (let x = 0; x < width; x += 1) {
    pixels.push(x, (height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y += 1) {
    pixels.push(y * width, y * width + width - 1);
  }
  return pixels;
}

/**
 * Makes pixels close to `reference` transparent, in place, and returns how many
 * were fully removed. Pixels just past the tolerance fade out so edges stay smooth.
 */
export function removeColorFromPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  seeds: readonly number[],
  reference: Rgb,
  options: RemoveColorOptions,
): number {
  const threshold = (options.tolerance / 100) * MAX_DISTANCE;
  const softness = Math.max(10, threshold * 0.25);
  const [r, g, b] = reference;
  let removed = 0;

  const distance = (offset: number) => {
    const dr = (data[offset] ?? 0) - r;
    const dg = (data[offset + 1] ?? 0) - g;
    const db = (data[offset + 2] ?? 0) - b;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  /** Clears or fades one pixel; true when it was fully removed. */
  const clear = (pixel: number): boolean => {
    const offset = pixel * 4;
    const alpha = data[offset + 3] ?? 0;
    if (alpha === 0) return true;
    const d = distance(offset);
    if (d <= threshold) {
      data[offset + 3] = 0;
      removed += 1;
      return true;
    }
    if (d < threshold + softness) {
      data[offset + 3] = Math.round((alpha * (d - threshold)) / softness);
    }
    return false;
  };

  if (!options.contiguous) {
    for (let pixel = 0; pixel < width * height; pixel += 1) clear(pixel);
    return removed;
  }

  const visited = new Uint8Array(width * height);
  const stack = [...seeds];
  while (stack.length > 0) {
    const pixel = stack.pop();
    if (pixel === undefined || visited[pixel] === 1) continue;
    visited[pixel] = 1;
    if (!clear(pixel)) continue;
    const x = pixel % width;
    if (x > 0) stack.push(pixel - 1);
    if (x < width - 1) stack.push(pixel + 1);
    if (pixel >= width) stack.push(pixel - width);
    if (pixel < width * (height - 1)) stack.push(pixel + width);
  }
  return removed;
}
