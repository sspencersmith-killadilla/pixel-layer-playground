import { useEditorStore } from "@/store/useEditorStore";

import { NumberField, PanelSection } from "../controls";

/** Shown when nothing is selected: the document itself. */
export function DocumentSection() {
  const canvas = useEditorStore((state) => state.canvas);
  const layerCount = useEditorStore((state) => state.layers.length);
  const resizeCanvas = useEditorStore((state) => state.resizeCanvas);

  return (
    <PanelSection title="Canvas">
      <div className="grid grid-cols-2 gap-1.5">
        <NumberField
          label="W"
          name="Canvas width"
          min={1}
          value={canvas.width}
          onChange={(width) => width >= 1 && resizeCanvas({ ...canvas, width })}
        />
        <NumberField
          label="H"
          name="Canvas height"
          min={1}
          value={canvas.height}
          onChange={(height) => height >= 1 && resizeCanvas({ ...canvas, height })}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {layerCount === 0
          ? "Open an image to get started."
          : `${layerCount} ${layerCount === 1 ? "layer" : "layers"}. Click one on the canvas to edit it.`}
      </p>
    </PanelSection>
  );
}
