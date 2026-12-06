import { beforeEach, describe, expect, it } from "vitest";

import { containRect } from "@/lib/editor/geometry";
import { createShapeLayer } from "@/lib/editor/layerFactory";
import { DEFAULT_CANVAS, useEditorStore } from "@/store/useEditorStore";
import type { LoadedImage } from "@/types/editor";

const photo: LoadedImage = { src: "blob:photo", name: "photo", naturalWidth: 4000, naturalHeight: 2000 };

beforeEach(() => {
  useEditorStore.setState(useEditorStore.getInitialState(), true);
});

describe("fitting an image to the canvas", () => {
  it("scales a large image down to fit, keeping its aspect ratio, centered", () => {
    expect(containRect({ width: 4000, height: 2000 }, { width: 1280, height: 800 })).toEqual({
      x: 0,
      y: 80,
      width: 1280,
      height: 640,
    });
  });

  it("loads an opened image as the base layer fitted to the initial canvas", () => {
    useEditorStore.getState().openImage(photo);
    const { layers, canvas, selectedLayerId } = useEditorStore.getState();
    expect(canvas).toEqual(DEFAULT_CANVAS);
    expect(layers).toHaveLength(1);
    expect(layers[0]).toMatchObject({ kind: "image", x: 0, y: 80, width: 1280, height: 640 });
    expect(selectedLayerId).toBe(layers[0]?.id);
  });
});

describe("history", () => {
  it("undoes and redoes a change, and a new change clears redo", () => {
    const store = useEditorStore.getState();
    const shape = createShapeLayer("rect", DEFAULT_CANVAS);
    store.addLayer(shape, "Add shape");
    store.updateLayer(shape.id, (layer) => ({ ...layer, x: 500 }), { label: "Move layer" });
    expect(useEditorStore.getState().layers[0]?.x).toBe(500);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().layers[0]?.x).toBe(shape.x);
    expect(useEditorStore.getState().future).toHaveLength(1);

    useEditorStore.getState().redo();
    expect(useEditorStore.getState().layers[0]?.x).toBe(500);

    useEditorStore.getState().undo();
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().layers).toHaveLength(0);

    useEditorStore.getState().addLayer(createShapeLayer("star", DEFAULT_CANVAS), "Add shape");
    expect(useEditorStore.getState().future).toHaveLength(0);
  });

  it("groups one slider drag into a single undo step", () => {
    const store = useEditorStore.getState();
    const shape = createShapeLayer("rect", DEFAULT_CANVAS);
    store.addLayer(shape, "Add shape");
    for (const opacity of [0.9, 0.7, 0.5]) {
      useEditorStore
        .getState()
        .updateLayer(shape.id, (layer) => ({ ...layer, opacity }), { label: "Opacity", coalesce: "opacity" });
    }
    expect(useEditorStore.getState().past).toHaveLength(2);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().layers[0]?.opacity).toBe(1);
  });
});

describe("crop", () => {
  it("resizes the canvas to the crop area and keeps layers in place visually", () => {
    useEditorStore.getState().openImage(photo);
    useEditorStore.getState().setActiveTool("crop");
    useEditorStore.getState().setCropRect({ x: 100, y: 180, width: 600, height: 400 });
    useEditorStore.getState().applyCrop();

    const state = useEditorStore.getState();
    expect(state.canvas).toEqual({ width: 600, height: 400 });
    expect(state.layers[0]).toMatchObject({ x: -100, y: -100 });
    expect(state.activeTool).toBe("select");

    state.undo();
    expect(useEditorStore.getState().canvas).toEqual(DEFAULT_CANVAS);
  });
});

describe("pixel tools", () => {
  it("maps a document point into a rotated layer's own space", async () => {
    const { toLayerPoint } = await import("@/lib/editor/geometry");
    const point = toLayerPoint({ x: 100, y: 150 }, { x: 100, y: 100, rotation: 90 });
    expect(point.x).toBeCloseTo(50);
    expect(point.y).toBeCloseTo(0);
  });

  it("removes a plain background from the edges and keeps the subject", async () => {
    const { borderPixels, removeColorFromPixels } = await import("@/lib/editor/floodFill");
    // 3x3 white image with a red center pixel
    const data = new Uint8ClampedArray(9 * 4).fill(255);
    data.set([255, 0, 0, 255], 4 * 4);
    const removed = removeColorFromPixels(data, 3, 3, borderPixels(3, 3), [255, 255, 255], {
      tolerance: 10,
      contiguous: true,
    });
    expect(removed).toBe(8);
    expect(data[3]).toBe(0);
    expect(data[4 * 4 + 3]).toBe(255);
  });

  it("keeps a rotated layer's center in place when turning it 90 degrees", async () => {
    const { rotateAroundCenter } = await import("@/lib/editor/geometry");
    const next = rotateAroundCenter({ x: 0, y: 0, width: 200, height: 100, rotation: 0 }, 90);
    expect(next.rotation).toBe(90);
    expect(next.x).toBeCloseTo(150);
    expect(next.y).toBeCloseTo(-50);
  });
});
