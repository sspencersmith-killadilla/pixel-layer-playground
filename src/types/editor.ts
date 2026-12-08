/** Shared types for the photo editor. Browser-safe: no Konva imports here. */

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Point, Size {}

export type ToolId =
  | "select"
  | "crop"
  | "lasso"
  | "wand"
  | "eraser"
  | "brush"
  | "adjust"
  | "text"
  | "shapes";

/** "fit" keeps the canvas fitted as the viewport resizes; "custom" is user-chosen. */
export type ZoomMode = "fit" | "custom";

export interface Adjustments {
  /** -100..100, 0 is unchanged */
  brightness: number;
  /** -100..100, 0 is unchanged */
  contrast: number;
  /** -100..100, 0 is unchanged */
  saturation: number;
  /** -180..180 degrees, 0 is unchanged */
  hue: number;
  /** blur radius in px, 0 is off */
  blur: number;
}

export type FilterPreset =
  | "none"
  | "grayscale"
  | "sepia"
  | "invert"
  | "pixelate"
  | "posterize"
  | "solarize"
  | "emboss";

interface LayerBase {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  /** 0..1 */
  opacity: number;
  visible: boolean;
  locked: boolean;
}

export interface ImageLayer extends LayerBase {
  kind: "image";
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  adjustments: Adjustments;
  filter: FilterPreset;
}

export type TextAlign = "left" | "center" | "right";
export type TextStyle = "normal" | "bold" | "italic" | "bold italic";

export interface TextLayer extends LayerBase {
  kind: "text";
  text: string;
  fontSize: number;
  fontFamily: string;
  fontStyle: TextStyle;
  align: TextAlign;
  fill: string;
}

export type ShapeKind = "rect" | "ellipse" | "triangle" | "star";

export interface ShapeLayer extends LayerBase {
  kind: "shape";
  shape: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius: number;
}

export type Layer = ImageLayer | TextLayer | ShapeLayer;
export type LayerKind = Layer["kind"];

/** A decoded local image, ready to become a layer. */
export interface LoadedImage {
  src: string;
  name: string;
  naturalWidth: number;
  naturalHeight: number;
}

/** The pixels of an image layer after an edit such as a cutout or erase. */
export interface LayerBitmap {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
}

/** Options of the pixel tools. Not part of undo history. */
export interface ToolSettings {
  /** Soft edge of lasso cutouts, in document px */
  lassoFeather: number;
  /** 0..100: how different a color may be and still be removed */
  wandTolerance: number;
  /** Remove only areas connected to the clicked point */
  wandContiguous: boolean;
  /** Eraser diameter in document px */
  eraserSize: number;
  /** 0..100: how soft the eraser edge is */
  eraserSoftness: number;
  /** Brush diameter in document px */
  brushSize: number;
  /** 0..100: how soft the brush edge is */
  brushSoftness: number;
  /** 0..100 */
  brushOpacity: number;
  brushColor: string;
}

/** The project being edited. `id` is empty until the project first needs one. */
export interface ProjectInfo {
  id: string;
  name: string;
}

/** Where autosave stands for the current project. */
export type SaveStatus = "idle" | "saving" | "saved" | "error";

/** A document as it is stored: image layers hold an asset key in `src`, not a URL. */
export interface StoredDocument {
  name: string;
  canvas: Size;
  layers: Layer[];
}

/** Everything undo/redo restores. `label` names the change that followed it. */
export interface HistorySnapshot {
  label: string;
  canvas: Size;
  layers: Layer[];
  selectedLayerId: string | null;
}

export interface EditorState {
  project: ProjectInfo;
  saveStatus: SaveStatus;
  /** Document size in px. */
  canvas: Size;
  /** Bottom-most first. */
  layers: Layer[];
  selectedLayerId: string | null;
  activeTool: ToolId;
  stageScale: number;
  stagePosition: Point;
  zoomMode: ZoomMode;
  /** Size of the on-screen viewport that hosts the stage. */
  viewport: Size;
  /** Pending crop area in document px; only set while the crop tool is active. */
  cropRect: Rect | null;
  /** Closed lasso outline in document px, or null when nothing is selected. */
  selection: Point[] | null;
  toolSettings: ToolSettings;
  layersPanelOpen: boolean;
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  notice: string | null;
  /** What the editor is working on (shown over the canvas), or null when idle. */
  busy: string | null;
}

export const DEFAULT_ADJUSTMENTS: Adjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  blur: 0,
};
