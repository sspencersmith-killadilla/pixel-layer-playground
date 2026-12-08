import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  downloadBlob,
  EXPORT_EXTENSIONS,
  exportDocument,
  type ExportFormat,
} from "@/lib/editor/exportImage";
import { fullResolutionScale } from "@/lib/editor/geometry";
import { useEditorStore } from "@/store/useEditorStore";

import { ChipButton, SliderRow } from "./controls";

const FORMATS: readonly { id: ExportFormat; label: string }[] = [
  { id: "png", label: "PNG" },
  { id: "jpeg", label: "JPG" },
  { id: "webp", label: "WebP" },
];
const SCALES = [0.5, 1, 2] as const;
type SizeChoice = "full" | (typeof SCALES)[number];

export function ExportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const canvas = useEditorStore((state) => state.canvas);
  const [format, setFormat] = useState<ExportFormat>("png");
  const [quality, setQuality] = useState(90);
  const layers = useEditorStore((state) => state.layers);
  // "Full size" gives every photo its own pixels back; it is the default.
  const fullScale = fullResolutionScale(layers, canvas);
  const hasFullSize = fullScale > 1;
  const [choice, setChoice] = useState<SizeChoice>("full");
  const scale = choice === "full" ? fullScale : choice;
  const projectName = useEditorStore((state) => state.project.name);
  const [filename, setFilename] = useState<string | null>(null);
  const shownName = filename ?? projectName;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const width = Math.max(1, Math.round(canvas.width * scale));
  const height = Math.max(1, Math.round(canvas.height * scale));

  async function handleExport() {
    setBusy(true);
    setError(null);
    try {
      const blob = await exportDocument({ format, quality: quality / 100, scale });
      const name = shownName.trim() || "darkroom-export";
      downloadBlob(blob, `${name}.${EXPORT_EXTENSIONS[format]}`);
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The image could not be exported.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm gap-5 border-border bg-card">
        <DialogHeader>
          <DialogTitle className="text-base">Export image</DialogTitle>
          <DialogDescription>Save the canvas to your device.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <label className="block space-y-1.5 text-xs">
            <span className="text-foreground">File name</span>
            <input
              value={shownName}
              onChange={(event) => setFilename(event.target.value)}
              className="h-8 w-full rounded-md border border-border bg-muted px-2 text-foreground outline-hidden focus:border-primary"
            />
          </label>

          <div className="space-y-1.5 text-xs">
            <span className="text-foreground">Format</span>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Format">
              {FORMATS.map((option) => (
                <ChipButton
                  key={option.id}
                  active={format === option.id}
                  className="border-border"
                  onClick={() => setFormat(option.id)}
                >
                  {option.label}
                </ChipButton>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <span className="text-foreground">Size</span>
            <div className="flex gap-1.5" role="group" aria-label="Size">
              {hasFullSize && (
                <ChipButton
                  active={choice === "full"}
                  className="flex-1 border-border"
                  onClick={() => setChoice("full")}
                >
                  Full size
                </ChipButton>
              )}
              {SCALES.map((option) => (
                <ChipButton
                  key={option}
                  active={choice === option || (!hasFullSize && choice === "full" && option === 1)}
                  className="flex-1 border-border"
                  onClick={() => setChoice(option)}
                >
                  {option}×
                </ChipButton>
              ))}
            </div>
          </div>

          {format !== "png" && (
            <SliderRow
              label="Quality"
              value={quality}
              min={10}
              max={100}
              format={(value) => `${Math.round(value)}%`}
              onChange={setQuality}
            />
          )}

          <p className="font-mono text-xs text-muted-foreground">
            {width} × {height} px
            {format === "jpeg" && " · transparent areas become white"}
            {format !== "jpeg" && " · transparent areas stay transparent"}
          </p>
          <p className="text-xs text-muted-foreground">Free, with no watermark.</p>
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter className="gap-2 sm:space-x-0">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-9 cursor-pointer rounded-md border border-border px-4 text-sm text-foreground transition-colors hover:bg-accent"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExport()}
            className="h-9 cursor-pointer rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {busy ? "Exporting…" : "Download"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
