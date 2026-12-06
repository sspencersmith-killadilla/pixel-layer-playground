import { useEditorStore } from "@/store/useEditorStore";
import type { Layer } from "@/types/editor";

import { NumberField, PanelSection, SliderRow } from "../controls";

type NumericField = "x" | "y" | "width" | "height" | "rotation";

/** Position, size, rotation and opacity of the selected layer. */
export function TransformSection({ layer }: { layer: Layer }) {
  const updateLayer = useEditorStore((state) => state.updateLayer);

  const setField = (field: NumericField, value: number) => {
    const next = field === "width" || field === "height" ? Math.max(1, value) : value;
    updateLayer(layer.id, (current) => ({ ...current, [field]: next }), {
      label: "Transform",
      coalesce: `transform:${layer.id}:${field}`,
    });
  };

  return (
    <PanelSection title="Layout">
      <div className="grid grid-cols-2 gap-1.5">
        <NumberField label="X" name="Position X" value={layer.x} onChange={(v) => setField("x", v)} />
        <NumberField label="Y" name="Position Y" value={layer.y} onChange={(v) => setField("y", v)} />
        <NumberField
          label="W"
          name="Width"
          min={1}
          value={layer.width}
          onChange={(v) => setField("width", v)}
        />
        {layer.kind === "text" ? (
          <NumberField
            label="°"
            name="Rotation"
            value={layer.rotation}
            onChange={(v) => setField("rotation", v)}
          />
        ) : (
          <NumberField
            label="H"
            name="Height"
            min={1}
            value={layer.height}
            onChange={(v) => setField("height", v)}
          />
        )}
        {layer.kind !== "text" && (
          <NumberField
            label="°"
            name="Rotation"
            value={layer.rotation}
            onChange={(v) => setField("rotation", v)}
          />
        )}
      </div>
      <SliderRow
        label="Opacity"
        value={Math.round(layer.opacity * 100)}
        min={0}
        max={100}
        format={(value) => `${Math.round(value)}%`}
        onChange={(value) =>
          updateLayer(layer.id, (current) => ({ ...current, opacity: value / 100 }), {
            label: "Opacity",
            coalesce: `opacity:${layer.id}`,
          })
        }
      />
    </PanelSection>
  );
}
