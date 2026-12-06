import { useEditorStore } from "@/store/useEditorStore";

import { ChipButton, NumberField, PanelSection } from "../controls";

const ASPECTS: readonly { label: string; value: number | null }[] = [
  { label: "Free", value: null },
  { label: "1:1", value: 1 },
  { label: "4:3", value: 4 / 3 },
  { label: "16:9", value: 16 / 9 },
  { label: "3:4", value: 3 / 4 },
  { label: "9:16", value: 9 / 16 },
];

export function CropSection() {
  const cropRect = useEditorStore((state) => state.cropRect);
  const setCropRect = useEditorStore((state) => state.setCropRect);
  const setCropAspect = useEditorStore((state) => state.setCropAspect);
  const applyCrop = useEditorStore((state) => state.applyCrop);
  const setActiveTool = useEditorStore((state) => state.setActiveTool);

  if (!cropRect) return null;

  return (
    <>
      <PanelSection title="Crop area">
        <div className="grid grid-cols-2 gap-1.5">
          <NumberField
            label="X"
            name="Crop X"
            value={cropRect.x}
            onChange={(x) => setCropRect({ ...cropRect, x })}
          />
          <NumberField
            label="Y"
            name="Crop Y"
            value={cropRect.y}
            onChange={(y) => setCropRect({ ...cropRect, y })}
          />
          <NumberField
            label="W"
            name="Crop width"
            min={1}
            value={cropRect.width}
            onChange={(width) => setCropRect({ ...cropRect, width: Math.max(1, width) })}
          />
          <NumberField
            label="H"
            name="Crop height"
            min={1}
            value={cropRect.height}
            onChange={(height) => setCropRect({ ...cropRect, height: Math.max(1, height) })}
          />
        </div>
      </PanelSection>
      <PanelSection title="Aspect ratio">
        <div className="grid grid-cols-3 gap-1.5">
          {ASPECTS.map((aspect) => (
            <ChipButton
              key={aspect.label}
              className="border-border"
              onClick={() => setCropAspect(aspect.value)}
            >
              {aspect.label}
            </ChipButton>
          ))}
        </div>
      </PanelSection>
      <div className="grid grid-cols-2 gap-1.5 p-3">
        <button
          type="button"
          onClick={() => setActiveTool("select")}
          className="h-8 cursor-pointer rounded-md border border-border text-xs text-foreground transition-colors hover:bg-accent"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={applyCrop}
          className="h-8 cursor-pointer rounded-md bg-primary text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Apply crop
        </button>
      </div>
    </>
  );
}
