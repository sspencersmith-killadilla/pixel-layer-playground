import { beforeEach, describe, expect, it } from "vitest";

import { fullResolutionScale, MAX_EXPORT_PIXELS } from "@/lib/editor/geometry";
import { createShapeLayer } from "@/lib/editor/layerFactory";
import { packProject, unpackProject } from "@/lib/editor/projectFormat";
import { DEFAULT_CANVAS, useEditorStore } from "@/store/useEditorStore";
import type { LoadedImage, StoredDocument } from "@/types/editor";

const photo: LoadedImage = { src: "blob:photo", name: "Beach", naturalWidth: 4000, naturalHeight: 2000 };

function readText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

beforeEach(() => {
  useEditorStore.setState(useEditorStore.getInitialState(), true);
});

describe("full-resolution export", () => {
  it("exports a photo at its own pixel size, not the on-screen canvas size", () => {
    useEditorStore.getState().openImage(photo);
    const { layers, canvas } = useEditorStore.getState();
    const scale = fullResolutionScale(layers, canvas);
    // 4000 px wide photo shown 1280 px wide
    expect(scale).toBeCloseTo(3.125);
    expect(Math.round(canvas.width * scale)).toBe(4000);
  });

  it("never shrinks below the canvas size and ignores hidden photos", () => {
    useEditorStore.getState().openImage(photo);
    const { layers, canvas } = useEditorStore.getState();
    const hidden = layers.map((layer) => ({ ...layer, visible: false }));
    expect(fullResolutionScale(hidden, canvas)).toBe(1);
    expect(fullResolutionScale([createShapeLayer("rect", canvas)], canvas)).toBe(1);
  });

  it("stays within what browsers can render", () => {
    const huge: LoadedImage = { ...photo, naturalWidth: 40000, naturalHeight: 25000 };
    useEditorStore.getState().openImage(huge);
    const { layers, canvas } = useEditorStore.getState();
    const scale = fullResolutionScale(layers, canvas);
    expect(canvas.width * scale * canvas.height * scale).toBeLessThanOrEqual(MAX_EXPORT_PIXELS + 1);
  });
});

describe("projects", () => {
  it("opening a photo starts a new project named after it", () => {
    useEditorStore.getState().openImage(photo);
    const first = useEditorStore.getState().project;
    expect(first.name).toBe("Beach");
    expect(first.id).not.toBe("");

    useEditorStore.getState().openImage({ ...photo, name: "Forest" });
    const second = useEditorStore.getState().project;
    expect(second.id).not.toBe(first.id);
    expect(useEditorStore.getState().past).toHaveLength(0);
  });

  it("loading a project replaces the document and starts a fresh history", () => {
    useEditorStore.getState().openImage(photo);
    useEditorStore.getState().addLayer(createShapeLayer("star", DEFAULT_CANVAS), "Add shape");
    const shape = createShapeLayer("rect", { width: 500, height: 400 });

    useEditorStore
      .getState()
      .loadProject({ id: "p1", name: "Poster" }, { canvas: { width: 500, height: 400 }, layers: [shape] });

    const state = useEditorStore.getState();
    expect(state.project).toEqual({ id: "p1", name: "Poster" });
    expect(state.canvas).toEqual({ width: 500, height: 400 });
    expect(state.layers).toEqual([shape]);
    expect(state.past).toHaveLength(0);
  });
});

describe("project file", () => {
  const document: StoredDocument = {
    name: "Poster",
    canvas: { width: 800, height: 600 },
    layers: [
      {
        ...createShapeLayer("rect", DEFAULT_CANVAS),
        id: "img",
        kind: "image",
        name: "Photo",
        src: "asset-1",
        naturalWidth: 4000,
        naturalHeight: 3000,
        adjustments: { brightness: 10, contrast: 0, saturation: 0, hue: 0, blur: 0 },
        filter: "sepia",
      } as StoredDocument["layers"][number],
      createShapeLayer("star", DEFAULT_CANVAS),
    ],
  };

  it("keeps every layer and the original image bytes", async () => {
    const original = new Blob(["original photo bytes"], { type: "image/jpeg" });
    const file = packProject(document, new Map([["asset-1", original]]));

    const opened = await unpackProject(file);
    expect(opened.document.name).toBe("Poster");
    expect(opened.document.canvas).toEqual(document.canvas);
    expect(opened.document.layers).toHaveLength(2);
    expect(opened.document.layers[0]).toMatchObject({ kind: "image", src: "asset-1", filter: "sepia" });
    expect(opened.document.layers[1]).toMatchObject({ kind: "shape", shape: "star" });
    const image = opened.assets.get("asset-1");
    expect(image?.type).toBe("image/jpeg");
    expect(image && (await readText(image))).toBe("original photo bytes");
  });

  it("refuses files that are not projects, and cut-off project files", async () => {
    await expect(unpackProject(new Blob(["just some text in a file"]))).rejects.toThrow(
      "not a Darkroom project",
    );
    const file = packProject(document, new Map([["asset-1", new Blob(["0123456789"])]]));
    await expect(unpackProject(file.slice(0, file.size - 5))).rejects.toThrow("incomplete");
  });
});
