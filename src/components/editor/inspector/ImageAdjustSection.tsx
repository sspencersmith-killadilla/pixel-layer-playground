import { RotateCcw } from "lucide-react";

import { useEditorStore } from "@/store/useEditorStore";
import {
  DEFAULT_ADJUSTMENTS,
  type Adjustments,
  type FilterPreset,
  type ImageLayer,
} from "@/types/editor";

import { ChipButton, IconButton, PanelSection, SliderRow } from "../controls";

const SLIDERS: readonly { key: keyof Adjustments; label: string; min: number; max: number }[] = [
  { key: "brightness", label: "Brightness", min: -100, max: 100 },
  { key: "contrast", label: "Contrast", min: -100, max: 100 },
  { key: "saturation", label: "Saturation", min: -100, max: 100 },
  { key: "hue", label: "Hue", min: -180, max: 180 },
  { key: "blur", label: "Blur", min: 0, max: 40 },
];

const PRESETS: readonly { id: FilterPreset; label: string }[] = [
  { id: "none", label: "Original" },
  { id: "grayscale", label: "B&W" },
  { id: "sepia", label: "Sepia" },
  { id: "invert", label: "Invert" },
  { id: "pixelate", label: "Pixelate" },
  { id: "posterize", label: "Posterize" },
  { id: "solarize", label: "Solarize" },
  { id: "emboss", label: "Emboss" },
];

export function ImageAdjustSection({ layer }: { layer: ImageLayer }) {
  const updateLayer = useEditorStore((state) => state.updateLayer);

  return (
    <>
      <PanelSection
        title="Adjustments"
        action={
          <IconButton
            label="Reset adjustments"
            className="size-6"
            onClick={() =>
              updateLayer(
                layer.id,
                (current) =>
                  current.kind === "image"
                    ? { ...current, adjustments: { ...DEFAULT_ADJUSTMENTS }, filter: "none" }
                    : current,
                { label: "Reset adjustments" },
              )
            }
          >
            <RotateCcw />
          </IconButton>
        }
      >
        {SLIDERS.map((slider) => (
          <SliderRow
            key={slider.key}
            label={slider.label}
            value={layer.adjustments[slider.key]}
            min={slider.min}
            max={slider.max}
            onChange={(value) =>
              updateLayer(
                layer.id,
                (current) =>
                  current.kind === "image"
                    ? { ...current, adjustments: { ...current.adjustments, [slider.key]: value } }
                    : current,
                { label: slider.label, coalesce: `adjust:${layer.id}:${slider.key}` },
              )
            }
          />
        ))}
      </PanelSection>

      <PanelSection title="Filters">
        <div className="grid grid-cols-2 gap-1.5">
          {PRESETS.map((preset) => (
            <ChipButton
              key={preset.id}
              active={layer.filter === preset.id}
              className="border-border"
              onClick={() =>
                updateLayer(
                  layer.id,
                  (current) =>
                    current.kind === "image" ? { ...current, filter: preset.id } : current,
                  { label: "Filter" },
                )
              }
            >
              {preset.label}
            </ChipButton>
          ))}
        </div>
      </PanelSection>
    </>
  );
}
