import { create } from "zustand";

import {
  centerPosition,
  centeredAspectRect,
  fitView,
  intersectWithBounds,
  shiftLayersForCrop,
  zoomAround,
} from "@/lib/editor/geometry";
import {
  createId,
  createImageLayer,
  duplicateLayer as cloneLayer,
} from "@/lib/editor/layerFactory";
import type {
  EditorState,
  HistorySnapshot,
  Layer,
  LoadedImage,
  Point,
  ProjectInfo,
  Rect,
  SaveStatus,
  Size,
  ToolId,
  ToolSettings,
} from "@/types/editor";

export const DEFAULT_CANVAS: Size = { width: 1280, height: 800 };
export const HISTORY_LIMIT = 50;
export const UNTITLED_PROJECT = "Untitled";
/** Changes sharing a coalesce key within this window become one undo step. */
const COALESCE_MS = 900;

export interface ChangeOptions {
  /** Shown in the Undo/Redo tooltips. */
  label: string;
  /** Rapid changes with the same key (slider drags, typing) share one undo step. */
  coalesce?: string;
}

export interface EditorActions {
  setActiveTool: (tool: ToolId) => void;
  toggleLayersPanel: () => void;
  selectLayer: (id: string | null) => void;
  setNotice: (notice: string | null) => void;
  setBusy: (busy: string | null) => void;
  setSelection: (selection: Point[] | null) => void;
  setToolSettings: (settings: Partial<ToolSettings>) => void;

  setViewportSize: (size: Size) => void;
  setStagePosition: (position: Point) => void;
  /** Zooms around `anchor` (viewport px); defaults to the viewport center. */
  zoomTo: (scale: number, anchor?: Point) => void;
  fitToViewport: () => void;

  renameProject: (name: string) => void;
  setSaveStatus: (status: SaveStatus) => void;
  /** The current project's id, created on first use. */
  ensureProjectId: () => string;
  /** Replaces the document with a saved project and starts a fresh history. */
  loadProject: (project: ProjectInfo, document: { canvas: Size; layers: Layer[] }) => void;
  /** Starts an empty project. The previous one stays in the saved projects. */
  newProject: () => void;

  /** Starts a new project with the image as its base layer, fitted to the canvas. */
  openImage: (image: LoadedImage) => void;
  /** Adds the image on top of the existing layers. */
  addImageLayer: (image: LoadedImage) => void;
  addLayer: (layer: Layer, label: string) => void;
  updateLayer: (id: string, updater: (layer: Layer) => Layer, options: ChangeOptions) => void;
  removeLayer: (id: string) => void;
  duplicateLayer: (id: string) => void;
  reorderLayer: (id: string, direction: "forward" | "backward") => void;
  resizeCanvas: (size: Size) => void;

  setCropRect: (rect: Rect) => void;
  setCropAspect: (aspect: number | null) => void;
  applyCrop: () => void;

  undo: () => void;
  redo: () => void;
}

export type EditorStore = EditorState & EditorActions;

const initialState: EditorState = {
  // No id yet: random ids must not be created while the module loads.
  project: { id: "", name: UNTITLED_PROJECT },
  saveStatus: "idle",
  canvas: DEFAULT_CANVAS,
  layers: [],
  selectedLayerId: null,
  activeTool: "select",
  stageScale: 1,
  stagePosition: { x: 0, y: 0 },
  zoomMode: "fit",
  viewport: { width: 0, height: 0 },
  cropRect: null,
  selection: null,
  toolSettings: {
    lassoFeather: 0,
    wandTolerance: 20,
    wandContiguous: true,
    eraserSize: 60,
    eraserSoftness: 30,
    brushSize: 24,
    brushSoftness: 0,
    brushOpacity: 100,
    brushColor: "#ff4d4d",
  },
  layersPanelOpen: true,
  past: [],
  future: [],
  notice: null,
  busy: null,
};

/** Tools that work on an image layer's pixels or settings. */
const IMAGE_TOOLS: readonly ToolId[] = ["adjust", "lasso", "wand", "eraser"];

let lastCoalesce: { key: string; at: number } | null = null;

function takeSnapshot(state: EditorState, label: string): HistorySnapshot {
  return {
    label,
    canvas: state.canvas,
    layers: state.layers,
    selectedLayerId: state.selectedLayerId,
  };
}

/** History after recording the current document as an undo step. */
function record(state: EditorState, options: ChangeOptions): Pick<EditorState, "past" | "future"> {
  const now = Date.now();
  const key = options.coalesce;
  const continues =
    key !== undefined &&
    lastCoalesce !== null &&
    lastCoalesce.key === key &&
    now - lastCoalesce.at < COALESCE_MS &&
    state.past.length > 0;
  lastCoalesce = key === undefined ? null : { key, at: now };
  if (continues) return { past: state.past, future: [] };
  return {
    past: [...state.past, takeSnapshot(state, options.label)].slice(-HISTORY_LIMIT),
    future: [],
  };
}

type View = Pick<EditorState, "stageScale" | "stagePosition">;

/** Re-fits the view when the user has not chosen a zoom level of their own. */
function refit(state: Pick<EditorState, "canvas" | "viewport" | "zoomMode">): Partial<View> {
  if (state.zoomMode !== "fit") return {};
  const { scale, position } = fitView(state.canvas, state.viewport);
  return { stageScale: scale, stagePosition: position };
}

function fullCanvasRect(canvas: Size): Rect {
  return { x: 0, y: 0, width: canvas.width, height: canvas.height };
}

function restore(state: EditorState, snapshot: HistorySnapshot): Partial<EditorState> {
  const next = {
    canvas: snapshot.canvas,
    layers: snapshot.layers,
    selectedLayerId: snapshot.selectedLayerId,
    cropRect: state.activeTool === "crop" ? fullCanvasRect(snapshot.canvas) : null,
  };
  return { ...next, ...refit({ ...state, ...next }) };
}

export const useEditorStore = create<EditorStore>()((set, get) => ({
  ...initialState,

  setActiveTool: (tool) =>
    set((state) => {
      const topImage = [...state.layers].reverse().find((layer) => layer.kind === "image");
      const selected = state.layers.find((layer) => layer.id === state.selectedLayerId);
      const selectedLayerId =
        IMAGE_TOOLS.includes(tool) && selected?.kind !== "image" && topImage
          ? topImage.id
          : state.selectedLayerId;
      return {
        activeTool: tool,
        selectedLayerId,
        cropRect: tool === "crop" ? fullCanvasRect(state.canvas) : null,
        selection: tool === "lasso" ? state.selection : null,
      };
    }),

  toggleLayersPanel: () => set((state) => ({ layersPanelOpen: !state.layersPanelOpen })),
  selectLayer: (id) => set({ selectedLayerId: id }),
  setNotice: (notice) => set({ notice }),
  setBusy: (busy) => set({ busy }),
  setSelection: (selection) => set({ selection }),
  setToolSettings: (settings) =>
    set((state) => ({ toolSettings: { ...state.toolSettings, ...settings } })),

  setViewportSize: (size) =>
    set((state) => {
      if (state.viewport.width === size.width && state.viewport.height === size.height) {
        return state;
      }
      if (state.zoomMode === "fit") {
        return { viewport: size, ...refit({ ...state, viewport: size }) };
      }
      // Keep whatever sits at the middle of the viewport in the middle.
      return {
        viewport: size,
        stagePosition: {
          x: state.stagePosition.x + (size.width - state.viewport.width) / 2,
          y: state.stagePosition.y + (size.height - state.viewport.height) / 2,
        },
      };
    }),

  setStagePosition: (position) => set({ stagePosition: position, zoomMode: "custom" }),

  zoomTo: (scale, anchor) =>
    set((state) => {
      const point = anchor ?? { x: state.viewport.width / 2, y: state.viewport.height / 2 };
      const next = zoomAround(state.stageScale, state.stagePosition, scale, point);
      return { stageScale: next.scale, stagePosition: next.position, zoomMode: "custom" };
    }),

  fitToViewport: () =>
    set((state) => ({ zoomMode: "fit", ...refit({ ...state, zoomMode: "fit" }) })),

  renameProject: (name) => set((state) => ({ project: { ...state.project, name } })),
  setSaveStatus: (saveStatus) => set({ saveStatus }),

  ensureProjectId: () => {
    const { project } = get();
    if (project.id) return project.id;
    const id = createId();
    set({ project: { ...project, id } });
    return id;
  },

  loadProject: (project, document) =>
    set((state) => {
      lastCoalesce = null;
      const next = {
        project,
        saveStatus: "idle" as const,
        canvas: document.canvas,
        layers: document.layers,
        selectedLayerId: null,
        activeTool: "select" as const,
        cropRect: null,
        selection: null,
        past: [],
        future: [],
        zoomMode: "fit" as const,
      };
      return { ...next, ...refit({ ...state, ...next }) };
    }),

  newProject: () =>
    get().loadProject(
      { id: createId(), name: UNTITLED_PROJECT },
      { canvas: DEFAULT_CANVAS, layers: [] },
    ),

  openImage: (image) =>
    set((state) => {
      const layer = createImageLayer(image, state.canvas);
      lastCoalesce = null;
      return {
        // A new project: the previous one stays in the saved projects.
        project: { id: createId(), name: image.name },
        saveStatus: "idle",
        past: [],
        future: [],
        selection: null,
        layers: [layer],
        selectedLayerId: layer.id,
        activeTool: "select",
        cropRect: null,
        zoomMode: "fit",
        ...refit({ ...state, zoomMode: "fit" }),
      };
    }),

  addImageLayer: (image) =>
    set((state) => {
      const layer = createImageLayer(image, state.canvas);
      return {
        ...record(state, { label: "Add image" }),
        layers: [...state.layers, layer],
        selectedLayerId: layer.id,
      };
    }),

  addLayer: (layer, label) =>
    set((state) => ({
      ...record(state, { label }),
      layers: [...state.layers, layer],
      selectedLayerId: layer.id,
    })),

  updateLayer: (id, updater, options) =>
    set((state) => {
      const current = state.layers.find((layer) => layer.id === id);
      if (!current) return state;
      const updated = updater(current);
      if (updated === current) return state;
      return {
        ...record(state, options),
        layers: state.layers.map((layer) => (layer.id === id ? updated : layer)),
      };
    }),

  removeLayer: (id) =>
    set((state) => {
      if (!state.layers.some((layer) => layer.id === id)) return state;
      return {
        ...record(state, { label: "Delete layer" }),
        layers: state.layers.filter((layer) => layer.id !== id),
        selectedLayerId: state.selectedLayerId === id ? null : state.selectedLayerId,
      };
    }),

  duplicateLayer: (id) =>
    set((state) => {
      const index = state.layers.findIndex((layer) => layer.id === id);
      const source = state.layers[index];
      if (!source) return state;
      const copy = cloneLayer(source);
      const layers = [...state.layers];
      layers.splice(index + 1, 0, copy);
      return { ...record(state, { label: "Duplicate layer" }), layers, selectedLayerId: copy.id };
    }),

  reorderLayer: (id, direction) =>
    set((state) => {
      const index = state.layers.findIndex((layer) => layer.id === id);
      const target = direction === "forward" ? index + 1 : index - 1;
      const moving = state.layers[index];
      const other = state.layers[target];
      if (!moving || !other) return state;
      const layers = [...state.layers];
      layers[index] = other;
      layers[target] = moving;
      return { ...record(state, { label: "Reorder layer" }), layers };
    }),

  resizeCanvas: (size) =>
    set((state) => {
      const canvas = {
        width: Math.max(1, Math.round(size.width)),
        height: Math.max(1, Math.round(size.height)),
      };
      if (canvas.width === state.canvas.width && canvas.height === state.canvas.height) {
        return state;
      }
      return {
        ...record(state, { label: "Resize canvas", coalesce: "canvas-size" }),
        canvas,
        ...refit({ ...state, canvas }),
      };
    }),

  setCropRect: (rect) =>
    set((state) => ({ cropRect: intersectWithBounds(rect, state.canvas) })),

  setCropAspect: (aspect) =>
    set((state) => ({
      cropRect:
        aspect === null ? fullCanvasRect(state.canvas) : centeredAspectRect(state.canvas, aspect),
    })),

  applyCrop: () =>
    set((state) => {
      if (!state.cropRect) return state;
      const bounded = intersectWithBounds(state.cropRect, state.canvas);
      const rect: Rect = {
        x: Math.round(bounded.x),
        y: Math.round(bounded.y),
        width: Math.round(bounded.width),
        height: Math.round(bounded.height),
      };
      if (rect.width < 1 || rect.height < 1) return state;
      const canvas = { width: rect.width, height: rect.height };
      const unchanged =
        rect.x === 0 &&
        rect.y === 0 &&
        canvas.width === state.canvas.width &&
        canvas.height === state.canvas.height;
      if (unchanged) return { activeTool: "select", cropRect: null };
      const scale = state.stageScale;
      return {
        ...record(state, { label: "Crop" }),
        canvas,
        layers: shiftLayersForCrop(state.layers, rect),
        activeTool: "select",
        cropRect: null,
        ...(state.zoomMode === "fit"
          ? refit({ ...state, canvas })
          : { stagePosition: centerPosition(canvas, state.viewport, scale) }),
      };
    }),

  undo: () =>
    set((state) => {
      const previous = state.past.at(-1);
      if (!previous) return state;
      lastCoalesce = null;
      return {
        past: state.past.slice(0, -1),
        future: [takeSnapshot(state, previous.label), ...state.future],
        ...restore(state, previous),
      };
    }),

  redo: () =>
    set((state) => {
      const next = state.future[0];
      if (!next) return state;
      lastCoalesce = null;
      return {
        past: [...state.past, takeSnapshot(state, next.label)].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
        ...restore(state, next),
      };
    }),
}));

export function selectSelectedLayer(state: EditorState): Layer | null {
  return state.layers.find((layer) => layer.id === state.selectedLayerId) ?? null;
}
