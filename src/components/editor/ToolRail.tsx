import { Layers } from "lucide-react";

import { useEditorStore } from "@/store/useEditorStore";

import { IconButton } from "./controls";
import { TOOLS } from "./tools";

export function ToolRail() {
  const activeTool = useEditorStore((state) => state.activeTool);
  const setActiveTool = useEditorStore((state) => state.setActiveTool);
  const layersPanelOpen = useEditorStore((state) => state.layersPanelOpen);
  const toggleLayersPanel = useEditorStore((state) => state.toggleLayersPanel);

  return (
    <nav
      aria-label="Tools"
      className="flex w-12 shrink-0 flex-col items-center gap-1 border-r border-border bg-card py-2"
    >
      {TOOLS.map((tool) => {
        const active = tool.id === activeTool;
        return (
          <div key={tool.id} className="relative flex w-full justify-center">
            {active && (
              <span className="absolute inset-y-1 left-0 w-0.5 rounded-r bg-primary" aria-hidden />
            )}
            <IconButton
              label={tool.label}
              active={active}
              aria-pressed={active}
              className="size-9"
              onClick={() => setActiveTool(tool.id)}
            >
              <tool.icon />
            </IconButton>
          </div>
        );
      })}
      <div className="my-1 h-px w-6 bg-border" aria-hidden />
      <IconButton
        label="Layers"
        active={layersPanelOpen}
        aria-pressed={layersPanelOpen}
        className="size-9"
        onClick={toggleLayersPanel}
      >
        <Layers />
      </IconButton>
    </nav>
  );
}
