import { useEditorStore } from "@/store/useEditorStore";
import type { ImageLayer, LayerBitmap, Point } from "@/types/editor";

import { toLayerPoint } from "./geometry";
import { createId } from "./layerFactory";
import { cutWithPath, eraseStroke, flipBitmap, removeColor, type PixelScale } from "./pixelOps";

/** Editor commands that change an image layer's pixels. Each is one undo step. */

function getTargetImage(): ImageLayer | null {
  const { layers, selectedLayerId, setNotice } = useEditorStore.getState();
  const layer = layers.find((candidate) => candidate.id === selectedLayerId);
  if (layer?.kind === "image") return layer;
  setNotice("Select an image layer first.");
  return null;
}

function pixelScale(layer: ImageLayer): PixelScale {
  return { x: layer.naturalWidth / layer.width, y: layer.naturalHeight / layer.height };
}

function replaceBitmap(id: string, bitmap: LayerBitmap, label: string): void {
  useEditorStore
    .getState()
    .updateLayer(id, (layer) => (layer.kind === "image" ? { ...layer, ...bitmap } : layer), {
      label,
    });
}

async function guarded(work: () => Promise<void>): Promise<void> {
  try {
    await work();
  } catch (error) {
    useEditorStore
      .getState()
      .setNotice(error instanceof Error ? error.message : "That edit could not be applied.");
  }
}

export type LassoAction = "erase" | "keep" | "copy";

/** Applies the current lasso selection to the selected image layer. */
export function applyLasso(action: LassoAction): Promise<void> {
  return guarded(async () => {
    const layer = getTargetImage();
    const { selection, toolSettings } = useEditorStore.getState();
    if (!layer || !selection || selection.length < 3) return;
    const outline = selection.map((point) => toLayerPoint(point, layer));
    const bitmap = await cutWithPath(layer.src, outline, pixelScale(layer), {
      remove: action === "erase" ? "inside" : "outside",
      feather: toolSettings.lassoFeather,
    });
    const store = useEditorStore.getState();
    if (action === "copy") {
      store.addLayer({ ...layer, ...bitmap, id: createId(), name: `${layer.name} cutout` }, "Copy selection");
    } else {
      replaceBitmap(layer.id, bitmap, action === "erase" ? "Delete selection" : "Cut out selection");
    }
    store.setSelection(null);
  });
}

/** Removes the color under a document point, or the background when no point is given. */
export function removeBackground(point: Point | null): Promise<void> {
  return guarded(async () => {
    const layer = getTargetImage();
    if (!layer) return;
    const { toolSettings, setNotice } = useEditorStore.getState();
    const scale = pixelScale(layer);
    let seed: Point | null = null;
    if (point) {
      const local = toLayerPoint(point, layer);
      if (local.x < 0 || local.y < 0 || local.x >= layer.width || local.y >= layer.height) {
        setNotice("Click on the selected image to remove a color.");
        return;
      }
      seed = { x: local.x * scale.x, y: local.y * scale.y };
    }
    const { bitmap, removed } = await removeColor(layer.src, seed, {
      tolerance: toolSettings.wandTolerance,
      contiguous: toolSettings.wandContiguous,
    });
    if (removed === 0) {
      setNotice("Nothing was removed. Try a higher tolerance.");
      return;
    }
    replaceBitmap(layer.id, bitmap, point ? "Remove color" : "Remove background");
  });
}

/** Erases along a stroke given in document points. */
export function eraseAlong(stroke: readonly Point[]): Promise<void> {
  return guarded(async () => {
    const layer = getTargetImage();
    if (!layer || stroke.length === 0) return;
    const { toolSettings } = useEditorStore.getState();
    const bitmap = await eraseStroke(
      layer.src,
      stroke.map((point) => toLayerPoint(point, layer)),
      pixelScale(layer),
      { size: toolSettings.eraserSize, softness: toolSettings.eraserSoftness },
    );
    replaceBitmap(layer.id, bitmap, "Erase");
  });
}

export function flipImage(axis: "horizontal" | "vertical"): Promise<void> {
  return guarded(async () => {
    const layer = getTargetImage();
    if (!layer) return;
    replaceBitmap(layer.id, await flipBitmap(layer.src, axis), "Flip");
  });
}
