import { Download, ImagePlus, Minus, Plus, Redo2, Undo2 } from "lucide-react";
import { useState } from "react";

import { useEditorStore } from "@/store/useEditorStore";

import { ChipButton, IconButton } from "./controls";
import { ExportDialog } from "./ExportDialog";
import { ImagePickerButton } from "./ImagePickerButton";

const ZOOM_PRESETS = [0.5, 1, 2] as const;
const ZOOM_STEP = 1.25;

function Divider() {
  return <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden />;
}

export function TopBar() {
  const [exportOpen, setExportOpen] = useState(false);
  const undoLabel = useEditorStore((state) => state.past.at(-1)?.label);
  const redoLabel = useEditorStore((state) => state.future[0]?.label);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const stageScale = useEditorStore((state) => state.stageScale);
  const zoomMode = useEditorStore((state) => state.zoomMode);
  const zoomTo = useEditorStore((state) => state.zoomTo);
  const fitToViewport = useEditorStore((state) => state.fitToViewport);
  const hasLayers = useEditorStore((state) => state.layers.length > 0);

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 overflow-x-auto border-b border-border bg-card px-3">
      <h1 className="mr-2 shrink-0 text-sm font-semibold tracking-tight text-foreground">
        Darkroom
      </h1>

      <ImagePickerButton
        mode="document"
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
      >
        <ImagePlus className="size-3.5" />
        New / Open Image
      </ImagePickerButton>

      <Divider />

      <IconButton
        label={undoLabel ? `Undo ${undoLabel}` : "Undo"}
        disabled={!undoLabel}
        onClick={undo}
      >
        <Undo2 />
      </IconButton>
      <IconButton
        label={redoLabel ? `Redo ${redoLabel}` : "Redo"}
        disabled={!redoLabel}
        onClick={redo}
      >
        <Redo2 />
      </IconButton>

      <div className="flex-1" />

      <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Zoom">
        <IconButton label="Zoom out" onClick={() => zoomTo(stageScale / ZOOM_STEP)}>
          <Minus />
        </IconButton>
        <output
          aria-label="Zoom level"
          className="w-12 text-center font-mono text-xs tabular-nums text-foreground"
        >
          {Math.round(stageScale * 100)}%
        </output>
        <IconButton label="Zoom in" onClick={() => zoomTo(stageScale * ZOOM_STEP)}>
          <Plus />
        </IconButton>
        <Divider />
        <ChipButton active={zoomMode === "fit"} onClick={fitToViewport}>
          Fit
        </ChipButton>
        {ZOOM_PRESETS.map((preset) => (
          <ChipButton
            key={preset}
            active={zoomMode === "custom" && Math.abs(stageScale - preset) < 0.001}
            onClick={() => zoomTo(preset)}
          >
            {preset * 100}%
          </ChipButton>
        ))}
      </div>

      <Divider />

      <button
        type="button"
        disabled={!hasLayers}
        onClick={() => setExportOpen(true)}
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Download className="size-3.5" />
        Export
      </button>

      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </header>
  );
}
