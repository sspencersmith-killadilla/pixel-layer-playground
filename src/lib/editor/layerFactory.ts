import {
  DEFAULT_ADJUSTMENTS,
  type ImageLayer,
  type Layer,
  type LoadedImage,
  type Point,
  type ShapeKind,
  type ShapeLayer,
  type Size,
  type TextLayer,
} from "@/types/editor";

import { containRect } from "./geometry";

export function createId(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();
  return `layer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const base = { rotation: 0, opacity: 1, visible: true, locked: false } as const;

/** An image layer scaled to fit the canvas, aspect ratio preserved, centered. */
export function createImageLayer(image: LoadedImage, canvas: Size): ImageLayer {
  const rect = containRect({ width: image.naturalWidth, height: image.naturalHeight }, canvas);
  return {
    ...base,
    ...rect,
    id: createId(),
    kind: "image",
    name: image.name,
    src: image.src,
    naturalWidth: image.naturalWidth,
    naturalHeight: image.naturalHeight,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    filter: "none",
  };
}

export function createTextLayer(canvas: Size, at?: Point): TextLayer {
  const width = Math.min(480, canvas.width);
  const fontSize = 64;
  return {
    ...base,
    id: createId(),
    kind: "text",
    name: "Text",
    x: at ? at.x : (canvas.width - width) / 2,
    y: at ? at.y : (canvas.height - fontSize) / 2,
    width,
    height: fontSize,
    text: "Your text",
    fontSize,
    fontFamily: "Arial",
    fontStyle: "bold",
    align: at ? "left" : "center",
    fill: "#ffffff",
  };
}

export function createStickerLayer(emoji: string, canvas: Size): TextLayer {
  const size = Math.min(200, canvas.width, canvas.height);
  return {
    ...base,
    id: createId(),
    kind: "text",
    name: `Sticker ${emoji}`,
    x: (canvas.width - size) / 2,
    y: (canvas.height - size) / 2,
    width: size,
    height: size,
    text: emoji,
    fontSize: size * 0.8,
    fontFamily: "Arial",
    fontStyle: "normal",
    align: "center",
    fill: "#ffffff",
  };
}

const SHAPE_NAMES: Record<ShapeKind, string> = {
  rect: "Rectangle",
  ellipse: "Ellipse",
  triangle: "Triangle",
  star: "Star",
};

export function createShapeLayer(shape: ShapeKind, canvas: Size): ShapeLayer {
  const size = Math.min(240, canvas.width, canvas.height);
  return {
    ...base,
    id: createId(),
    kind: "shape",
    name: SHAPE_NAMES[shape],
    shape,
    x: (canvas.width - size) / 2,
    y: (canvas.height - size) / 2,
    width: size,
    height: size,
    fill: "#3b82f6",
    stroke: "#ffffff",
    strokeWidth: 0,
    cornerRadius: 0,
  };
}

export function duplicateLayer(layer: Layer): Layer {
  return { ...layer, id: createId(), name: `${layer.name} copy`, x: layer.x + 24, y: layer.y + 24 };
}
