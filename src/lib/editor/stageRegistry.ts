import type Konva from "konva";

/**
 * The Konva layer that holds the document's artwork. Kept outside the store so
 * state stays serializable; the viewport registers it and export reads it.
 */
let contentLayer: Konva.Layer | null = null;

export function registerContentLayer(layer: Konva.Layer | null): void {
  contentLayer = layer;
}

export function getContentLayer(): Konva.Layer | null {
  return contentLayer;
}

/** Konva name of image nodes whose effect depends on pixel size and must not be re-rendered sharper. */
export const FIXED_DETAIL_NAME = "fixed-detail";
