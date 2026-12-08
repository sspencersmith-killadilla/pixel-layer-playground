import Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { useEffect, useMemo, useRef } from "react";
import { Ellipse, Group, Image as KonvaImage, Line, Rect, Text } from "react-konva";

import { useImageElement } from "@/hooks/useImageElement";
import { filterCacheRatio } from "@/lib/editor/geometry";
import { FIXED_DETAIL_NAME } from "@/lib/editor/stageRegistry";
import { useEditorStore } from "@/store/useEditorStore";
import type { ImageLayer, Layer, ShapeLayer, TextLayer } from "@/types/editor";

const MIN_SIZE = 4;

type Filter = (typeof Konva.Filters)[keyof typeof Konva.Filters];

/** Konva's built-in filters for the layer's settings; empty when nothing is applied. */
function buildFilters(layer: ImageLayer): Filter[] {
  const { brightness, contrast, saturation, hue, blur } = layer.adjustments;
  const filters: Filter[] = [];
  if (brightness !== 0) filters.push(Konva.Filters.Brightness);
  if (contrast !== 0) filters.push(Konva.Filters.Contrast);
  if (saturation !== 0 || hue !== 0) filters.push(Konva.Filters.HSL);
  if (blur > 0) filters.push(Konva.Filters.Blur);
  if (layer.filter === "grayscale") filters.push(Konva.Filters.Grayscale);
  if (layer.filter === "sepia") filters.push(Konva.Filters.Sepia);
  if (layer.filter === "invert") filters.push(Konva.Filters.Invert);
  if (layer.filter === "pixelate") filters.push(Konva.Filters.Pixelate);
  if (layer.filter === "posterize") filters.push(Konva.Filters.Posterize);
  if (layer.filter === "solarize") filters.push(Konva.Filters.Solarize);
  if (layer.filter === "emboss") filters.push(Konva.Filters.Emboss);
  return filters;
}

function ImageContent({ layer }: { layer: ImageLayer }) {
  const image = useImageElement(layer.src);
  const nodeRef = useRef<Konva.Image>(null);
  const { adjustments, filter } = layer;
  const filters = useMemo(() => buildFilters(layer), [adjustments, filter]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = filters.length > 0;

  // Konva applies filters to a cached bitmap, so keep one only while it is needed.
  useEffect(() => {
    const node = nodeRef.current;
    if (!node || !image) return;
    if (filtered) {
      const detail = layer.width > 0 ? layer.naturalWidth / layer.width : 1;
      node.cache({ pixelRatio: filterCacheRatio(detail) });
    } else {
      node.clearCache();
    }
    node.getLayer()?.batchDraw();
  }, [image, filtered, layer.width, layer.height, layer.naturalWidth]);

  if (!image) return null;
  return (
    <KonvaImage
      ref={nodeRef}
      image={image}
      name={layer.filter === "emboss" ? FIXED_DETAIL_NAME : "image"}
      width={layer.width}
      height={layer.height}
      filters={filters}
      brightness={1 + adjustments.brightness / 100}
      contrast={adjustments.contrast * 0.6}
      saturation={adjustments.saturation / 50}
      hue={adjustments.hue}
      blurRadius={adjustments.blur}
      pixelSize={10}
      levels={0.35}
      embossStrength={0.6}
      embossWhiteLevel={0.5}
      embossDirection="top-left"
    />
  );
}

function starPoints(width: number, height: number): number[] {
  const points: number[] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? 1 : 0.42;
    points.push(
      width / 2 + (Math.cos(angle) * radius * width) / 2,
      height / 2 + (Math.sin(angle) * radius * height) / 2,
    );
  }
  return points;
}

function ShapeContent({ layer }: { layer: ShapeLayer }) {
  const { width, height } = layer;
  const paint = {
    fill: layer.fill,
    stroke: layer.stroke,
    strokeWidth: layer.strokeWidth,
    strokeEnabled: layer.strokeWidth > 0,
  };
  switch (layer.shape) {
    case "rect":
      return <Rect width={width} height={height} cornerRadius={layer.cornerRadius} {...paint} />;
    case "ellipse":
      return (
        <Ellipse x={width / 2} y={height / 2} radiusX={width / 2} radiusY={height / 2} {...paint} />
      );
    case "triangle":
      return <Line closed points={[width / 2, 0, width, height, 0, height]} {...paint} />;
    case "star":
      return <Line closed points={starPoints(width, height)} {...paint} />;
  }
}

function TextContent({ layer }: { layer: TextLayer }) {
  return (
    <Text
      text={layer.text}
      width={layer.width}
      fontSize={layer.fontSize}
      fontFamily={layer.fontFamily}
      fontStyle={layer.fontStyle}
      align={layer.align}
      fill={layer.fill}
      lineHeight={1.15}
    />
  );
}

/** One editor layer as a Konva group positioned at the layer's top-left corner. */
export function LayerNode({ layer, interactive }: { layer: Layer; interactive: boolean }) {
  const selectLayer = useEditorStore((state) => state.selectLayer);
  const updateLayer = useEditorStore((state) => state.updateLayer);

  const handleDragEnd = (event: KonvaEventObject<DragEvent>) => {
    const node = event.target;
    updateLayer(layer.id, (current) => ({ ...current, x: node.x(), y: node.y() }), {
      label: "Move layer",
    });
  };

  // The transformer scales the node; fold that scale back into the layer's own size.
  const handleTransformEnd = (event: KonvaEventObject<Event>) => {
    const node = event.target;
    const scaleX = Math.abs(node.scaleX());
    const scaleY = Math.abs(node.scaleY());
    node.scaleX(1);
    node.scaleY(1);
    const placement = { x: node.x(), y: node.y(), rotation: node.rotation() };
    updateLayer(
      layer.id,
      (current) =>
        current.kind === "text"
          ? {
              ...current,
              ...placement,
              width: Math.max(20, current.width * scaleX),
              fontSize: Math.max(6, current.fontSize * scaleY),
            }
          : {
              ...current,
              ...placement,
              width: Math.max(MIN_SIZE, current.width * scaleX),
              height: Math.max(MIN_SIZE, current.height * scaleY),
            },
      { label: "Transform layer" },
    );
  };

  return (
    <Group
      id={layer.id}
      x={layer.x}
      y={layer.y}
      rotation={layer.rotation}
      opacity={layer.opacity}
      visible={layer.visible}
      listening={interactive && !layer.locked}
      draggable={interactive && !layer.locked}
      onPointerDown={() => selectLayer(layer.id)}
      onDragEnd={handleDragEnd}
      onTransformEnd={handleTransformEnd}
    >
      {layer.kind === "image" && <ImageContent layer={layer} />}
      {layer.kind === "text" && <TextContent layer={layer} />}
      {layer.kind === "shape" && <ShapeContent layer={layer} />}
    </Group>
  );
}
