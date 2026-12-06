import type Konva from "konva";
import { useEffect, useRef } from "react";
import { Group, Rect, Transformer } from "react-konva";

import { keepInsideBounds } from "@/lib/editor/geometry";
import { useEditorStore } from "@/store/useEditorStore";

import type { CanvasTheme } from "./canvasTheme";

/** The draggable, resizable crop frame with everything outside it dimmed. */
export function CropOverlay({ theme }: { theme: CanvasTheme }) {
  const canvas = useEditorStore((state) => state.canvas);
  const cropRect = useEditorStore((state) => state.cropRect);
  const setCropRect = useEditorStore((state) => state.setCropRect);
  const frameRef = useRef<Konva.Rect>(null);
  const transformerRef = useRef<Konva.Transformer>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const transformer = transformerRef.current;
    if (!frame || !transformer) return;
    transformer.nodes([frame]);
    transformer.getLayer()?.batchDraw();
  }, [cropRect]);

  if (!cropRect) return null;
  const { x, y, width, height } = cropRect;
  const right = x + width;
  const bottom = y + height;

  return (
    <Group>
      <Group listening={false}>
        <Rect x={0} y={0} width={canvas.width} height={y} fill={theme.scrim} />
        <Rect x={0} y={bottom} width={canvas.width} height={canvas.height - bottom} fill={theme.scrim} />
        <Rect x={0} y={y} width={x} height={height} fill={theme.scrim} />
        <Rect x={right} y={y} width={canvas.width - right} height={height} fill={theme.scrim} />
      </Group>
      <Rect
        ref={frameRef}
        name="crop-frame"
        x={x}
        y={y}
        width={width}
        height={height}
        stroke={theme.foreground}
        strokeWidth={1}
        strokeScaleEnabled={false}
        draggable
        onDragMove={(event) => {
          const node = event.target;
          const next = keepInsideBounds({ x: node.x(), y: node.y(), width, height }, canvas);
          node.position({ x: next.x, y: next.y });
          setCropRect(next);
        }}
        onTransform={(event) => {
          const node = event.target;
          const next = {
            x: node.x(),
            y: node.y(),
            width: Math.max(1, node.width() * node.scaleX()),
            height: Math.max(1, node.height() * node.scaleY()),
          };
          node.scaleX(1);
          node.scaleY(1);
          setCropRect(next);
        }}
      />
      <Transformer
        ref={transformerRef}
        rotateEnabled={false}
        keepRatio={false}
        flipEnabled={false}
        borderStroke={theme.primary}
        anchorStroke={theme.primary}
        anchorFill={theme.foreground}
        anchorSize={9}
        anchorCornerRadius={2}
        ignoreStroke
      />
    </Group>
  );
}
