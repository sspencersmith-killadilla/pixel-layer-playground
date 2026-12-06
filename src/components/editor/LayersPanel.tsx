import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  ImagePlus,
  Lock,
  LockOpen,
  Shapes,
  Trash2,
  Type,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useEditorStore } from "@/store/useEditorStore";
import type { LayerKind } from "@/types/editor";

import { IconButton } from "./controls";
import { ImagePickerButton } from "./ImagePickerButton";

const KIND_ICONS: Record<LayerKind, typeof ImageIcon> = {
  image: ImageIcon,
  text: Type,
  shape: Shapes,
};

export function LayersPanel() {
  const layers = useEditorStore((state) => state.layers);
  const selectedLayerId = useEditorStore((state) => state.selectedLayerId);
  const selectLayer = useEditorStore((state) => state.selectLayer);
  const updateLayer = useEditorStore((state) => state.updateLayer);
  const removeLayer = useEditorStore((state) => state.removeLayer);
  const duplicateLayer = useEditorStore((state) => state.duplicateLayer);
  const reorderLayer = useEditorStore((state) => state.reorderLayer);

  const selectedIndex = layers.findIndex((layer) => layer.id === selectedLayerId);
  const hasSelection = selectedIndex !== -1;
  const topFirst = [...layers].reverse();

  return (
    <section aria-label="Layers" className="flex max-h-[45%] min-h-32 shrink-0 flex-col border-t border-border">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border px-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Layers
        </h3>
        <div className="flex items-center">
          <ImagePickerButton
            mode="layer"
            label="Add image layer"
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
          >
            <ImagePlus className="size-3.5" />
          </ImagePickerButton>
          <IconButton
            label="Bring forward"
            className="size-7"
            disabled={!hasSelection || selectedIndex === layers.length - 1}
            onClick={() => selectedLayerId && reorderLayer(selectedLayerId, "forward")}
          >
            <ArrowUp />
          </IconButton>
          <IconButton
            label="Send backward"
            className="size-7"
            disabled={!hasSelection || selectedIndex === 0}
            onClick={() => selectedLayerId && reorderLayer(selectedLayerId, "backward")}
          >
            <ArrowDown />
          </IconButton>
          <IconButton
            label="Duplicate layer"
            className="size-7"
            disabled={!hasSelection}
            onClick={() => selectedLayerId && duplicateLayer(selectedLayerId)}
          >
            <Copy />
          </IconButton>
          <IconButton
            label="Delete layer"
            className="size-7"
            disabled={!hasSelection}
            onClick={() => selectedLayerId && removeLayer(selectedLayerId)}
          >
            <Trash2 />
          </IconButton>
        </div>
      </div>

      {topFirst.length === 0 ? (
        <p className="px-3 py-4 text-xs text-muted-foreground">
          No layers yet. Open an image to start.
        </p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {topFirst.map((layer) => {
            const Icon = KIND_ICONS[layer.kind];
            const selected = layer.id === selectedLayerId;
            return (
              <li
                key={layer.id}
                className={cn(
                  "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 rounded-md border border-transparent pr-1",
                  selected ? "border-primary/60 bg-accent" : "hover:bg-muted",
                )}
              >
                <IconButton
                  label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                  className="size-7 hover:bg-transparent"
                  onClick={() =>
                    updateLayer(layer.id, (current) => ({ ...current, visible: !current.visible }), {
                      label: layer.visible ? "Hide layer" : "Show layer",
                    })
                  }
                >
                  {layer.visible ? <Eye /> : <EyeOff />}
                </IconButton>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectLayer(layer.id)}
                  className="flex h-8 min-w-0 cursor-pointer items-center gap-2 text-left text-xs text-foreground outline-hidden focus-visible:text-primary"
                >
                  <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className={cn("truncate", !layer.visible && "text-muted-foreground")}>
                    {layer.name}
                  </span>
                </button>
                <IconButton
                  label={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
                  className={cn("size-7 hover:bg-transparent", layer.locked && "text-primary")}
                  onClick={() =>
                    updateLayer(layer.id, (current) => ({ ...current, locked: !current.locked }), {
                      label: layer.locked ? "Unlock layer" : "Lock layer",
                    })
                  }
                >
                  {layer.locked ? <Lock /> : <LockOpen />}
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
