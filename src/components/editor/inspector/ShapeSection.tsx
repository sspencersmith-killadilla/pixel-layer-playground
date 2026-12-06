import { useEditorStore } from "@/store/useEditorStore";
import type { ShapeLayer } from "@/types/editor";

import { ColorField, PanelSection, SliderRow } from "../controls";

type ShapeProps = Pick<ShapeLayer, "fill" | "stroke" | "strokeWidth" | "cornerRadius">;

export function ShapeSection({ layer }: { layer: ShapeLayer }) {
  const updateLayer = useEditorStore((state) => state.updateLayer);

  const change = (patch: Partial<ShapeProps>, label: string, coalesce: string) =>
    updateLayer(
      layer.id,
      (current) => (current.kind === "shape" ? { ...current, ...patch } : current),
      { label, coalesce: `shape:${layer.id}:${coalesce}` },
    );

  return (
    <PanelSection title="Shape">
      <ColorField label="Fill" value={layer.fill} onChange={(v) => change({ fill: v }, "Fill", "fill")} />
      <ColorField
        label="Outline"
        value={layer.stroke}
        onChange={(v) => change({ stroke: v }, "Outline color", "stroke")}
      />
      <SliderRow
        label="Outline width"
        value={layer.strokeWidth}
        min={0}
        max={40}
        onChange={(v) => change({ strokeWidth: v }, "Outline width", "strokeWidth")}
      />
      {layer.shape === "rect" && (
        <SliderRow
          label="Corner radius"
          value={layer.cornerRadius}
          min={0}
          max={Math.round(Math.min(layer.width, layer.height) / 2)}
          onChange={(v) => change({ cornerRadius: v }, "Corner radius", "cornerRadius")}
        />
      )}
    </PanelSection>
  );
}
