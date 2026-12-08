import { ImagePlus } from "lucide-react";
import { useEffect } from "react";

import { useEditorShortcuts } from "@/hooks/useEditorShortcuts";
import { useProjectAutosave } from "@/hooks/useProjectAutosave";
import { useEditorStore } from "@/store/useEditorStore";

import { CanvasViewport } from "./canvas/CanvasViewport";
import { ImagePickerButton } from "./ImagePickerButton";
import { Inspector } from "./Inspector";
import { ToolRail } from "./ToolRail";
import { TopBar } from "./TopBar";

const NOTICE_MS = 4000;

function EmptyState() {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
      <div className="pointer-events-auto max-w-xs rounded-lg border border-border bg-card/95 p-5 text-center">
        <p className="text-sm font-medium text-foreground">Drop a photo here</p>
        <p className="mt-1 text-xs text-muted-foreground">PNG, JPG or WebP from your device</p>
        <ImagePickerButton
          mode="document"
          className="mt-4 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          <ImagePlus className="size-3.5" />
          Choose image
        </ImagePickerButton>
        <p className="mt-4 text-[11px] text-muted-foreground">
          Free: full-size export, no watermark, no account. Your work saves itself in this browser.
        </p>
      </div>
    </div>
  );
}

function StatusBar() {
  const canvas = useEditorStore((state) => state.canvas);
  const stageScale = useEditorStore((state) => state.stageScale);
  return (
    <div className="pointer-events-none absolute bottom-2 left-2 rounded-md border border-border bg-card/90 px-2 py-1 font-mono text-[11px] text-muted-foreground">
      {canvas.width} × {canvas.height} px · {Math.round(stageScale * 100)}% · Hold Space to pan
    </div>
  );
}

function BusyOverlay() {
  const busy = useEditorStore((state) => state.busy);
  if (!busy) return null;
  return (
    <div
      role="status"
      className="absolute inset-0 flex items-center justify-center bg-scrim"
    >
      <p className="flex items-center gap-2 rounded-md border border-border bg-card px-4 py-2.5 text-sm text-foreground">
        <span className="size-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        {busy}
      </p>
    </div>
  );
}

function Notice() {
  const notice = useEditorStore((state) => state.notice);
  const setNotice = useEditorStore((state) => state.setNotice);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);

  if (!notice) return null;
  return (
    <div
      role="alert"
      className="absolute left-1/2 top-3 -translate-x-1/2 rounded-md border border-destructive/60 bg-card px-3 py-2 text-xs text-foreground"
    >
      {notice}
    </div>
  );
}

export default function EditorApp() {
  useEditorShortcuts();
  useProjectAutosave();
  // The brush can start on an empty canvas, so the prompt must not cover it.
  const isEmpty = useEditorStore(
    (state) => state.layers.length === 0 && state.activeTool !== "brush",
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <TopBar />
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1">
          <ToolRail />
          <main className="relative min-h-0 min-w-0 flex-1 bg-background">
            <CanvasViewport />
            {isEmpty && <EmptyState />}
            <StatusBar />
            <Notice />
            <BusyOverlay />
          </main>
        </div>
        <Inspector />
      </div>
    </div>
  );
}
