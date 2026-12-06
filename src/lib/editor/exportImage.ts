import { useEditorStore } from "@/store/useEditorStore";

import { getContentLayer } from "./stageRegistry";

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

/** Renders the document, without editing overlays, at the requested size. */
export function renderDocument(scale: number): HTMLCanvasElement {
  const layer = getContentLayer();
  if (!layer) throw new Error("The canvas is not ready yet.");
  const { canvas, stageScale, stagePosition } = useEditorStore.getState();

  const rendered = layer.toCanvas({
    x: stagePosition.x,
    y: stagePosition.y,
    width: canvas.width * stageScale,
    height: canvas.height * stageScale,
    pixelRatio: scale / stageScale,
  });

  const output = document.createElement("canvas");
  output.width = Math.max(1, Math.round(canvas.width * scale));
  output.height = Math.max(1, Math.round(canvas.height * scale));
  const context = output.getContext("2d");
  if (!context) throw new Error("Could not prepare the image for export.");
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
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
