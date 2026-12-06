import type { LoadedImage } from "@/types/editor";

export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const ACCEPT_ATTRIBUTE = ACCEPTED_IMAGE_TYPES.join(",");

/** Decoded images by source URL, so canvas nodes can draw them without reloading. */
const elementCache = new Map<string, HTMLImageElement>();

export function isSupportedImage(file: File): boolean {
  if (file.type) return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type);
  return /\.(png|jpe?g|webp)$/i.test(file.name);
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  const cached = elementCache.get(src);
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => {
      elementCache.set(src, element);
      resolve(element);
    };
    element.onerror = () => reject(new Error("The image could not be read."));
    element.src = src;
  });
}

export function getCachedImageElement(src: string): HTMLImageElement | null {
  return elementCache.get(src) ?? null;
}

/**
 * Reads a local PNG, JPG or WebP file. The object URL is kept alive on purpose:
 * undo history may still point at it.
 */
export async function loadImageFile(file: File): Promise<LoadedImage> {
  if (!isSupportedImage(file)) {
    throw new Error("Only PNG, JPG and WebP images can be opened.");
  }
  const src = URL.createObjectURL(file);
  try {
    const element = await loadImageElement(src);
    return {
      src,
      name: file.name.replace(/\.[^.]+$/, "") || "Image",
      naturalWidth: element.naturalWidth,
      naturalHeight: element.naturalHeight,
    };
  } catch (error) {
    URL.revokeObjectURL(src);
    throw error;
  }
}
