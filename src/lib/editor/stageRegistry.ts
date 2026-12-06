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
