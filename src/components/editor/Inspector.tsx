import { Type } from "lucide-react";

import { createTextLayer } from "@/lib/editor/layerFactory";
import { selectSelectedLayer, useEditorStore } from "@/store/useEditorStore";
import type { Layer } from "@/types/editor";

import { PanelSection } from "./controls";
import { BrushSection, EraserSection, LassoSection, WandSection } from "./inspector/CutoutSections";
import { CropSection } from "./inspector/CropSection";
import { DocumentSection } from "./inspector/DocumentSection";
import { ImageAdjustSection } from "./inspector/ImageAdjustSection";
import { ShapeLibrary } from "./inspector/ShapeLibrary";
import { ShapeSection } from "./inspector/ShapeSection";
import { TextSection } from "./inspector/TextSection";
import { TransformSection } from "./inspector/TransformSection";
import { LayersPanel } from "./LayersPanel";
import { getTool } from "./tools";

function Hint({ children }: { children: string }) {
  return <p className="px-3 py-3 text-xs text-muted-foreground">{children}</p>;
}

/** Properties of whichever layer is selected, regardless of the tool. */
function LayerProperties({ layer }: { layer: Layer }) {
  return (
    <>
      {layer.kind === "text" && <TextSection layer={layer} />}
      {layer.kind === "shape" && <ShapeSection layer={layer} />}
      <TransformSection layer={layer} />
      {layer.kind === "image" && <ImageAdjustSection layer={layer} />}
    </>
  );
}

function AddTextSection() {
  const canvas = useEditorStore((state) => state.canvas);
  const addLayer = useEditorStore((state) => state.addLayer);
  return (
    <PanelSection title="New text">
      <button
        type="button"
        onClick={() => addLayer(createTextLayer(canvas), "Add text")}
        className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-muted text-xs font-medium text-foreground transition-colors hover:bg-accent"
      >
        <Type className="size-3.5" />
        Add text
      </button>
      <p className="text-xs text-muted-foreground">Or click anywhere on the canvas.</p>
    </PanelSection>
  );
}

function ToolContent() {
  const activeTool = useEditorStore((state) => state.activeTool);
  const layer = useEditorStore(selectSelectedLayer);

  switch (activeTool) {
    case "crop":
      return <CropSection />;
    case "brush":
      return <BrushSection />;
    case "lasso":
    case "wand":
    case "eraser":
      if (layer?.kind !== "image") {
        return <Hint>Select an image layer to cut out, erase or remove its background.</Hint>;
      }
      if (activeTool === "lasso") return <LassoSection />;
      return activeTool === "wand" ? <WandSection /> : <EraserSection />;
    case "adjust":
      return layer?.kind === "image" ? (
        <ImageAdjustSection layer={layer} />
      ) : (
        <Hint>Select an image layer to adjust its light, color and filters.</Hint>
      );
    case "text":
      return (
        <>
          <AddTextSection />
          {layer?.kind === "text" && (
            <>
              <TextSection layer={layer} />
              <TransformSection layer={layer} />
            </>
          )}
        </>
      );
    case "shapes":
      return (
        <>
          <ShapeLibrary />
          {layer?.kind === "shape" && (
            <>
              <ShapeSection layer={layer} />
              <TransformSection layer={layer} />
            </>
          )}
        </>
      );
    case "select":
      return layer ? <LayerProperties layer={layer} /> : <DocumentSection />;
  }
}

export function Inspector() {
  const activeTool = useEditorStore((state) => state.activeTool);
  const layer = useEditorStore(selectSelectedLayer);
  const layersPanelOpen = useEditorStore((state) => state.layersPanelOpen);
  const tool = getTool(activeTool);

  return (
    <aside
      aria-label="Inspector"
      className="flex h-72 shrink-0 flex-col border-t border-border bg-card md:h-auto md:w-72 md:border-l md:border-t-0"
    >
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3">
        <tool.icon className="size-4 shrink-0 text-primary" />
        <h2 className="truncate text-sm font-medium text-foreground">{tool.label}</h2>
        {layer && activeTool !== "crop" && (
          <span className="ml-auto max-w-24 truncate text-xs text-muted-foreground">
            {layer.name}
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ToolContent />
      </div>
      {layersPanelOpen && <LayersPanel />}
    </aside>
  );
}
