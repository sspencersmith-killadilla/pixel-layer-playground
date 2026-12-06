import { useEditorStore } from "@/store/useEditorStore";
import {
  DEFAULT_ADJUSTMENTS,
  type ImageLayer,
  type LayerBitmap,
  type Point,
  type Size,
} from "@/types/editor";

import { toLayerPoint } from "./geometry";
import { createId } from "./layerFactory";
import {
  aiRequestSize,
  applyAlphaMask,
  createBlankBitmap,
  cutWithPath,
  encodeForAi,
  eraseStroke,
  flipBitmap,
  paintStroke,
  removeColor,
  type PixelScale,
} from "./pixelOps";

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

function drawingLayer(bitmap: LayerBitmap, canvas: Size): ImageLayer {
  return {
    ...bitmap,
    id: createId(),
    kind: "image",
    name: "Drawing",
    x: 0,
    y: 0,
    width: canvas.width,
    height: canvas.height,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    filter: "none",
  };
}

/** Adds an empty, canvas-sized layer to paint on. */
export function addDrawingLayer(): Promise<void> {
  return guarded(async () => {
    const { canvas } = useEditorStore.getState();
    const bitmap = await createBlankBitmap(canvas);
    useEditorStore.getState().addLayer(drawingLayer(bitmap, canvas), "Add drawing layer");
  });
}

/** Paints along a stroke given in document points, on the selected image or a new drawing layer. */
export function paintAlong(stroke: readonly Point[]): Promise<void> {
  return guarded(async () => {
    if (stroke.length === 0) return;
    const { layers, selectedLayerId, canvas, toolSettings } = useEditorStore.getState();
    const brush = {
      size: toolSettings.brushSize,
      softness: toolSettings.brushSoftness,
      color: toolSettings.brushColor,
      opacity: toolSettings.brushOpacity / 100,
    };
    const selected = layers.find((layer) => layer.id === selectedLayerId);
    if (selected?.kind === "image" && !selected.locked) {
      const bitmap = await paintStroke(
        selected.src,
        stroke.map((point) => toLayerPoint(point, selected)),
        pixelScale(selected),
        brush,
      );
      replaceBitmap(selected.id, bitmap, "Paint");
      return;
    }
    const bitmap = await paintStroke(canvas, stroke, { x: 1, y: 1 }, brush);
    useEditorStore.getState().addLayer(drawingLayer(bitmap, canvas), "Paint");
  });
}

export type AiCutout = (input: {
  data: { image: string; width: number; height: number };
}) => Promise<{ ok: true; image: string } | { ok: false; error: string }>;

/**
 * Removes the background with the AI model. Only the AI result's transparency is
 * used, as a mask over the original pixels, so the photo itself is not redrawn.
 */
export function removeBackgroundWithAi(cutOut: AiCutout): Promise<void> {
  return guarded(async () => {
    const layer = getTargetImage();
    if (!layer) return;
    const store = useEditorStore.getState();
    if (store.busy) return;
    store.setBusy("Removing background with AI…");
    try {
      const size = aiRequestSize({ width: layer.naturalWidth, height: layer.naturalHeight });
      const image = await encodeForAi(layer.src, size);
      const result = await cutOut({ data: { image, ...size } });
      if (!result.ok) {
        store.setNotice(result.error);
        return;
      }
      replaceBitmap(layer.id, await applyAlphaMask(layer.src, result.image), "Remove background");
    } finally {
      useEditorStore.getState().setBusy(null);
    }
  });
}
