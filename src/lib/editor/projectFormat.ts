import { z } from "zod";

import type { Layer, StoredDocument } from "@/types/editor";

/**
 * The layered project file: a short marker, the length of a JSON header, the
 * header (canvas, layers, list of images), then every image's bytes as they are.
 * Images are never re-encoded, so a project file loses nothing.
 */

export const PROJECT_FILE_EXTENSION = "darkroom";
const MAGIC = "DARKROOM-PROJECT\n";
const VERSION = 1;

const size = z.object({ width: z.number().positive(), height: z.number().positive() });

const layerBase = {
  id: z.string().min(1),
  name: z.string(),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  rotation: z.number(),
  opacity: z.number().min(0).max(1),
  visible: z.boolean(),
  locked: z.boolean(),
};

const layerSchema = z.discriminatedUnion("kind", [
  z.object({
    ...layerBase,
    kind: z.literal("image"),
    src: z.string().min(1),
    naturalWidth: z.number().positive(),
    naturalHeight: z.number().positive(),
    adjustments: z.object({
      brightness: z.number(),
      contrast: z.number(),
      saturation: z.number(),
      hue: z.number(),
      blur: z.number(),
    }),
    filter: z.enum([
      "none",
      "grayscale",
      "sepia",
      "invert",
      "pixelate",
      "posterize",
      "solarize",
      "emboss",
    ]),
  }),
  z.object({
    ...layerBase,
    kind: z.literal("text"),
    text: z.string(),
    fontSize: z.number().positive(),
    fontFamily: z.string(),
    fontStyle: z.enum(["normal", "bold", "italic", "bold italic"]),
    align: z.enum(["left", "center", "right"]),
    fill: z.string(),
  }),
  z.object({
    ...layerBase,
    kind: z.literal("shape"),
    shape: z.enum(["rect", "ellipse", "triangle", "star"]),
    fill: z.string(),
    stroke: z.string(),
    strokeWidth: z.number(),
    cornerRadius: z.number(),
  }),
]);

const documentSchema = z.object({
  name: z.string(),
  canvas: size,
  layers: z.array(layerSchema),
});

const headerSchema = documentSchema.extend({
  version: z.literal(VERSION),
  assets: z.array(
    z.object({ key: z.string().min(1), type: z.string(), size: z.number().int().min(0) }),
  ),
});

/** Checks stored data before it becomes the document. Throws when it is not a project. */
export function parseStoredDocument(value: unknown): StoredDocument {
  return documentSchema.parse(value);
}

/** The image sources the layers use, each once. */
export function imageSources(layers: Layer[]): string[] {
  const sources = new Set<string>();
  for (const layer of layers) if (layer.kind === "image") sources.add(layer.src);
  return [...sources];
}

/** The layers with every image source replaced through `map`. */
export function mapImageSources(layers: Layer[], map: (src: string) => string): Layer[] {
  return layers.map((layer) => (layer.kind === "image" ? { ...layer, src: map(layer.src) } : layer));
}

function readBytes(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(new Error("The project file could not be read."));
    reader.readAsArrayBuffer(blob);
  });
}

/** Builds a project file. `assets` holds the image of every asset key the layers use. */
export function packProject(document: StoredDocument, assets: Map<string, Blob>): Blob {
  const keys = imageSources(document.layers);
  const blobs = keys.map((key) => {
    const blob = assets.get(key);
    if (!blob) throw new Error("An image of this project is missing.");
    return blob;
  });
  const header = new TextEncoder().encode(
    JSON.stringify({
      version: VERSION,
      name: document.name,
      canvas: document.canvas,
      layers: document.layers,
      assets: keys.map((key, index) => ({
        key,
        type: blobs[index]?.type ?? "",
        size: blobs[index]?.size ?? 0,
      })),
    }),
  );
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, header.byteLength, true);
  return new Blob([MAGIC, length, header, ...blobs], { type: "application/octet-stream" });
}

const NOT_A_PROJECT = "This is not a Darkroom project file.";

/** Reads a project file back into its document and images. */
export async function unpackProject(
  file: Blob,
): Promise<{ document: StoredDocument; assets: Map<string, Blob> }> {
  const prefixLength = MAGIC.length + 4;
  if (file.size < prefixLength) throw new Error(NOT_A_PROJECT);
  const prefix = new Uint8Array(await readBytes(file.slice(0, prefixLength)));
  if (new TextDecoder().decode(prefix.subarray(0, MAGIC.length)) !== MAGIC) {
    throw new Error(NOT_A_PROJECT);
  }
  const headerLength = new DataView(prefix.buffer).getUint32(MAGIC.length, true);
  const headerEnd = prefixLength + headerLength;
  if (headerEnd > file.size) throw new Error("This project file is incomplete.");

  let header: z.infer<typeof headerSchema>;
  try {
    const text = new TextDecoder().decode(await readBytes(file.slice(prefixLength, headerEnd)));
    header = headerSchema.parse(JSON.parse(text));
  } catch {
    throw new Error("This project file could not be read. It may come from a newer version.");
  }

  const assets = new Map<string, Blob>();
  let offset = headerEnd;
  for (const asset of header.assets) {
    if (offset + asset.size > file.size) throw new Error("This project file is incomplete.");
    assets.set(asset.key, file.slice(offset, offset + asset.size, asset.type));
    offset += asset.size;
  }
  for (const key of imageSources(header.layers)) {
    if (!assets.has(key)) throw new Error("This project file is incomplete.");
  }
  return {
    document: { name: header.name, canvas: header.canvas, layers: header.layers },
    assets,
  };
}
