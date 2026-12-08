import type Konva from "konva";

import { useEditorStore } from "@/store/useEditorStore";

import { filterCacheRatio } from "./geometry";
import { FIXED_DETAIL_NAME, getContentLayer } from "./stageRegistry";

export type ExportFormat = "png" | "jpeg" | "webp";

export interface ExportOptions {
  format: ExportFormat;
  /** 0..1, used by JPG and WebP */
  quality: number;
  /** Output size relative to the document, 1 = actual size */
  scale: number;
}

export const EXPORT_EXTENSIONS: Record<ExportFormat, string> = {
  png: "png",
  jpeg: "jpg",
  webp: "webp",
};

/** Safari and older phones silently return an empty canvas above their size limit. */
function assertCanvasUsable(context: CanvasRenderingContext2D, width: number, height: number) {
  context.fillRect(width - 1, height - 1, 1, 1);
  const usable = context.getImageData(width - 1, height - 1, 1, 1).data[3] !== 0;
  context.clearRect(width - 1, height - 1, 1, 1);
  if (!usable) {
    throw new Error("This browser can't make an image that large. Choose a smaller size.");
  }
}

/**
 * Filtered images are drawn from a reduced bitmap while editing. For a render at
 * `scale` they are re-filtered at the detail the output needs, then put back.
 */
function withExportDetail<T>(layer: Konva.Layer, scale: number, render: () => T): T {
  const restore: (() => void)[] = [];
  for (const node of layer.find<Konva.Image>("Image")) {
    if (!node.isCached() || node.hasName(FIXED_DETAIL_NAME)) continue;
    const element = node.image();
    const natural = element instanceof HTMLImageElement ? element.naturalWidth : 0;
    const detail = node.width() > 0 ? natural / node.width() : 1;
    const current = filterCacheRatio(detail);
    const wanted = Math.min(detail, scale);
    if (wanted <= current) continue;
    // Blur and pixelate sizes are measured in bitmap pixels: keep their look.
    const factor = wanted / current;
    const blur = node.blurRadius();
    const pixelSize = node.pixelSize();
    node.blurRadius(blur * factor);
    node.pixelSize(Math.max(1, Math.round(pixelSize * factor)));
    node.cache({ pixelRatio: wanted });
    restore.push(() => {
      node.blurRadius(blur);
      node.pixelSize(pixelSize);
      node.cache({ pixelRatio: current });
    });
  }
  try {
    return render();
  } finally {
    for (const undo of restore) undo();
    if (restore.length > 0) layer.batchDraw();
  }
}

/** Renders the document, without editing overlays, at the requested size. */
export function renderDocument(scale: number): HTMLCanvasElement {
  const layer = getContentLayer();
  if (!layer) throw new Error("The canvas is not ready yet.");
  const { canvas, stageScale, stagePosition } = useEditorStore.getState();

  const output = document.createElement("canvas");
  output.width = Math.max(1, Math.round(canvas.width * scale));
  output.height = Math.max(1, Math.round(canvas.height * scale));
  const context = output.getContext("2d");
  if (!context) throw new Error("Could not prepare the image for export.");
  assertCanvasUsable(context, output.width, output.height);

  const rendered = withExportDetail(layer, scale, () =>
    layer.toCanvas({
      x: stagePosition.x,
      y: stagePosition.y,
      width: canvas.width * stageScale,
      height: canvas.height * stageScale,
      pixelRatio: scale / stageScale,
    }),
  );
  context.drawImage(rendered, 0, 0, output.width, output.height);
  return output;
}

export function exportDocument(options: ExportOptions): Promise<Blob> {
  let source = renderDocument(options.scale);

  if (options.format === "jpeg") {
    // JPG has no transparency: flatten onto white instead of the default black.
    const flat = document.createElement("canvas");
    flat.width = source.width;
    flat.height = source.height;
    const context = flat.getContext("2d");
    if (!context) throw new Error("Could not prepare the image for export.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, flat.width, flat.height);
    context.drawImage(source, 0, 0);
    source = flat;
  }

  return new Promise((resolve, reject) => {
    source.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The image could not be exported."))),
      `image/${options.format}`,
      options.format === "png" ? undefined : options.quality,
    );
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
