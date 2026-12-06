import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Layer as KonvaLayer, Line, Rect, Stage, Transformer } from "react-konva";

import { useImageElement } from "@/hooks/useImageElement";
import { isTypingTarget } from "@/hooks/useEditorShortcuts";
import { isOverflowing } from "@/lib/editor/geometry";
import { eraseAlong, paintAlong, removeBackground } from "@/lib/editor/imageActions";
import { importImageFile } from "@/lib/editor/importImage";
import { createTextLayer } from "@/lib/editor/layerFactory";
import { registerContentLayer } from "@/lib/editor/stageRegistry";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/store/useEditorStore";
import type { Point, ToolId } from "@/types/editor";

import { createCheckerTileUrl, readCanvasTheme } from "./canvasTheme";
import { CropOverlay } from "./CropOverlay";
import { LayerNode } from "./LayerNode";

const WHEEL_INTENSITY = 0.0015;
const CLICK_TOLERANCE = 4;
const TEXT_ANCHORS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
  "middle-left",
  "middle-right",
];

type DrawTool = "lasso" | "eraser" | "brush" | "wand";

function asDrawTool(tool: ToolId): DrawTool | null {
  return tool === "lasso" || tool === "eraser" || tool === "brush" || tool === "wand"
    ? tool
    : null;
}

/** A lasso outline or eraser stroke being drawn, in document px. */
interface Stroke {
  tool: "lasso" | "eraser" | "brush";
  points: Point[];
}

function flatten(points: readonly Point[]): number[] {
  return points.flatMap((point) => [point.x, point.y]);
}

interface Gesture {
  pointerId: number;
  start: Point;
  origin: Point;
  /** Dragging moves the view */
  pans: boolean;
  /** A click (no drag) acts on the empty canvas */
  clicksCanvas: boolean;
  /** The pixel tool this drag draws with, if any */
  draws: DrawTool | null;
  points: Point[];
  moved: boolean;
}

export function CanvasViewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const hoveredRef = useRef(false);

  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [stroke, setStroke] = useState<Stroke | null>(null);
  const selection = useEditorStore((state) => state.selection);
  const eraserSize = useEditorStore((state) => state.toolSettings.eraserSize);
  const brush = useEditorStore((state) => state.toolSettings);

  const canvas = useEditorStore((state) => state.canvas);
  const layers = useEditorStore((state) => state.layers);
  const selectedLayerId = useEditorStore((state) => state.selectedLayerId);
  const activeTool = useEditorStore((state) => state.activeTool);
  const stageScale = useEditorStore((state) => state.stageScale);
  const stagePosition = useEditorStore((state) => state.stagePosition);
  const viewport = useEditorStore((state) => state.viewport);

  const theme = useMemo(() => readCanvasTheme(), []);
  const checkerTile = useImageElement(useMemo(() => createCheckerTileUrl(theme), [theme]));

  const selectedLayer = layers.find((layer) => layer.id === selectedLayerId);
  const cropping = activeTool === "crop";
  const drawTool = asDrawTool(activeTool);
  const layersInteractive = !cropping && !spaceHeld && drawTool === null;
  const showTransformer =
    !cropping &&
    drawTool === null && selectedLayer !== undefined && selectedLayer.visible && !selectedLayer.locked;
  const canPanByDrag = isOverflowing(canvas, viewport, stageScale);

  // Track the viewport size so the stage always fills it.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      useEditorStore
        .getState()
        .setViewportSize({ width: element.clientWidth, height: element.clientHeight });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Wheel and trackpad-pinch zoom around the cursor. Native listener: React's is passive.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { stageScale: scale, zoomTo } = useEditorStore.getState();
      const delta =
        event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
      const bounds = element.getBoundingClientRect();
      zoomTo(scale * Math.exp(-delta * WHEEL_INTENSITY), {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      });
    };
    // Stops the browser's middle-click auto-scroll so middle-drag can pan.
    const onMouseDown = (event: MouseEvent) => {
      if (event.button === 1) event.preventDefault();
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("mousedown", onMouseDown);
    return () => {
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("mousedown", onMouseDown);
    };
  }, []);

  // Hold Space over the canvas to pan with a drag.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || !hoveredRef.current || isTypingTarget(event.target)) return;
      event.preventDefault();
      setSpaceHeld(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpaceHeld(false);
    };
    const release = () => setSpaceHeld(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", release);
    };
  }, []);

  // Pan drags and clicks on the empty canvas finish on the window, so they survive
  // the pointer leaving the viewport.
  useEffect(() => {
    const toDocument = (event: PointerEvent): Point => {
      const store = useEditorStore.getState();
      const bounds = containerRef.current?.getBoundingClientRect();
      return {
        x: (event.clientX - (bounds?.left ?? 0) - store.stagePosition.x) / store.stageScale,
        y: (event.clientY - (bounds?.top ?? 0) - store.stagePosition.y) / store.stageScale,
      };
    };
    const onMove = (event: PointerEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      if (gesture.draws) {
        if (gesture.draws === "wand") return;
        gesture.points.push(toDocument(event));
        setStroke({ tool: gesture.draws, points: [...gesture.points] });
        return;
      }
      const dx = event.clientX - gesture.start.x;
      const dy = event.clientY - gesture.start.y;
      if (!gesture.moved && Math.hypot(dx, dy) < CLICK_TOLERANCE) return;
      gesture.moved = true;
      if (!gesture.pans) return;
      setPanning(true);
      useEditorStore
        .getState()
        .setStagePosition({ x: gesture.origin.x + dx, y: gesture.origin.y + dy });
    };
    const onUp = (event: PointerEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      gestureRef.current = null;
      setPanning(false);
      if (gesture.draws === "wand") {
        void removeBackground(toDocument(event));
        return;
      }
      if (gesture.draws === "lasso") {
        setStroke(null);
        useEditorStore
          .getState()
          .setSelection(gesture.points.length >= 3 ? gesture.points : null);
        return;
      }
      if (gesture.draws === "brush") {
        void paintAlong(gesture.points).finally(() => setStroke(null));
        return;
      }
      if (gesture.draws === "eraser") {
        // Keep the preview until the erased image is ready, so nothing flickers.
        void eraseAlong(gesture.points).finally(() => setStroke(null));
        return;
      }
      if (gesture.moved || !gesture.clicksCanvas) return;

      const store = useEditorStore.getState();
      const bounds = containerRef.current?.getBoundingClientRect();
      if (store.activeTool === "text" && bounds) {
        const point = {
          x: (event.clientX - bounds.left - store.stagePosition.x) / store.stageScale,
          y: (event.clientY - bounds.top - store.stagePosition.y) / store.stageScale,
        };
        const inside =
          point.x >= 0 && point.y >= 0 && point.x <= store.canvas.width && point.y <= store.canvas.height;
        if (inside) {
          store.addLayer(createTextLayer(store.canvas, point), "Add text");
          return;
        }
      }
      if (store.activeTool !== "crop") store.selectLayer(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  // Attach the transform handles to the selected layer's node.
  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;
    const node =
      showTransformer && selectedLayerId
        ? stage.findOne((candidate: Konva.Node) => candidate.id() === selectedLayerId)
        : undefined;
    transformer.nodes(node ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [selectedLayerId, showTransformer, layers, canvas]);

  const handlePointerDown = (event: KonvaEventObject<PointerEvent>) => {
    const native = event.evt;
    const stage = event.target.getStage();
    const onEmpty = event.target === stage || event.target.name() === "artboard";
    const middleButton = native.button === 1;
    if (drawTool && !spaceHeld && native.button === 0) {
      const store = useEditorStore.getState();
      const bounds = containerRef.current?.getBoundingClientRect();
      const point = {
        x: (native.clientX - (bounds?.left ?? 0) - store.stagePosition.x) / store.stageScale,
        y: (native.clientY - (bounds?.top ?? 0) - store.stagePosition.y) / store.stageScale,
      };
      gestureRef.current = {
        pointerId: native.pointerId,
        start: { x: native.clientX, y: native.clientY },
        origin: store.stagePosition,
        pans: false,
        clicksCanvas: false,
        draws: drawTool,
        points: [point],
        moved: false,
      };
      if (drawTool !== "wand") setStroke({ tool: drawTool, points: [point] });
      return;
    }
    const pans = spaceHeld || middleButton || (onEmpty && canPanByDrag);
    const clicksCanvas = onEmpty && !spaceHeld && native.button === 0;
    if (!pans && !clicksCanvas) return;
    gestureRef.current = {
      pointerId: native.pointerId,
      start: { x: native.clientX, y: native.clientY },
      origin: useEditorStore.getState().stagePosition,
      pans,
      clicksCanvas,
      draws: null,
      points: [],
      moved: false,
    };
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDropActive(false);
    const file = event.dataTransfer.files[0];
    if (!file) return;
    const hasLayers = useEditorStore.getState().layers.length > 0;
    void importImageFile(file, hasLayers ? "layer" : "document");
  };

  const cursor = panning
    ? "cursor-grabbing"
    : spaceHeld
      ? "cursor-grab"
      : drawTool
        ? "cursor-crosshair"
        : activeTool === "text"
          ? "cursor-text"
        : "cursor-default";

  return (
    <div
      ref={containerRef}
      data-testid="canvas-viewport"
      className={cn("absolute inset-0 touch-none overflow-hidden", cursor)}
      onPointerEnter={() => {
        hoveredRef.current = true;
      }}
      onPointerLeave={() => {
        hoveredRef.current = false;
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setDropActive(true);
      }}
      onDragLeave={() => setDropActive(false)}
      onDrop={handleDrop}
    >
      {viewport.width > 0 && viewport.height > 0 && (
        <Stage
          ref={stageRef}
          width={viewport.width}
          height={viewport.height}
          x={stagePosition.x}
          y={stagePosition.y}
          scaleX={stageScale}
          scaleY={stageScale}
          onPointerDown={handlePointerDown}
        >
          {/* Transparency checkerboard marking the document area; never exported. */}
          <KonvaLayer>
            <Rect
              name="artboard"
              width={canvas.width}
              height={canvas.height}
              {...(checkerTile
                ? {
                    fillPatternImage: checkerTile,
                    fillPatternRepeat: "repeat",
                    fillPatternScaleX: 1 / stageScale,
                    fillPatternScaleY: 1 / stageScale,
                  }
                : { fill: theme.checkerA })}
              stroke={theme.border}
              strokeWidth={1}
              strokeScaleEnabled={false}
            />
          </KonvaLayer>

          {/* The artwork, clipped to the document. This is what export renders. */}
          <KonvaLayer
            ref={registerContentLayer}
            clipX={0}
            clipY={0}
            clipWidth={canvas.width}
            clipHeight={canvas.height}
            listening={layersInteractive}
          >
            {layers.map((layer) => (
              <LayerNode key={layer.id} layer={layer} interactive={layersInteractive} />
            ))}
          </KonvaLayer>

          {/* Editing handles. */}
          <KonvaLayer listening={!spaceHeld}>
            <Transformer
              ref={transformerRef}
              rotateEnabled
              flipEnabled={false}
              {...(selectedLayer?.kind === "text" ? { enabledAnchors: TEXT_ANCHORS } : {})}
              borderStroke={theme.primary}
              anchorStroke={theme.primary}
              anchorFill={theme.foreground}
              anchorSize={9}
              anchorCornerRadius={2}
              rotateAnchorOffset={28}
              ignoreStroke
            />
            {cropping && <CropOverlay theme={theme} />}
            {stroke?.tool === "brush" && (
              <Line
                points={
                  stroke.points.length === 1
                    ? flatten([...stroke.points, ...stroke.points])
                    : flatten(stroke.points)
                }
                stroke={brush.brushColor}
                opacity={brush.brushOpacity / 100}
                strokeWidth={brush.brushSize}
                lineCap="round"
                lineJoin="round"
                listening={false}
              />
            )}
            {stroke?.tool === "eraser" && (
              <Line
                points={
                  stroke.points.length === 1
                    ? flatten([...stroke.points, ...stroke.points])
                    : flatten(stroke.points)
                }
                stroke={theme.primary}
                opacity={0.45}
                strokeWidth={eraserSize}
                lineCap="round"
                lineJoin="round"
                listening={false}
              />
            )}
            {stroke?.tool === "lasso" && (
              <Line
                points={flatten(stroke.points)}
                stroke={theme.primary}
                strokeWidth={1.5}
                strokeScaleEnabled={false}
                listening={false}
              />
            )}
            {selection && (
              <>
                <Line
                  points={flatten(selection)}
                  closed
                  stroke={theme.primary}
                  strokeWidth={1.5}
                  strokeScaleEnabled={false}
                  listening={false}
                />
                <Line
                  points={flatten(selection)}
                  closed
                  stroke={theme.foreground}
                  strokeWidth={1.5}
                  dash={[6 / stageScale, 6 / stageScale]}
                  strokeScaleEnabled={false}
                  listening={false}
                />
              </>
            )}
          </KonvaLayer>
        </Stage>
      )}

      {dropActive && (
        <div className="pointer-events-none absolute inset-3 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/10">
          <p className="rounded-md bg-card px-3 py-1.5 text-sm font-medium text-foreground">
            Drop image to open
          </p>
        </div>
      )}
    </div>
  );
}

