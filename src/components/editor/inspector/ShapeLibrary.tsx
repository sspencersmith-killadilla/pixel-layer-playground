import { Circle, Square, Star, Triangle, type LucideIcon } from "lucide-react";

import { createShapeLayer, createStickerLayer } from "@/lib/editor/layerFactory";
import { useEditorStore } from "@/store/useEditorStore";
import type { ShapeKind } from "@/types/editor";

import { PanelSection } from "../controls";

const SHAPES: readonly { id: ShapeKind; label: string; icon: LucideIcon }[] = [
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "ellipse", label: "Ellipse", icon: Circle },
  { id: "triangle", label: "Triangle", icon: Triangle },
  { id: "star", label: "Star", icon: Star },
];

const STICKERS = ["⭐", "❤️", "🔥", "✨", "😎", "🎉", "👍", "💬"] as const;

const tileClass =
  "flex aspect-square cursor-pointer items-center justify-center rounded-md border border-border bg-muted text-muted-foreground transition-colors hover:border-primary/60 hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring";

export function ShapeLibrary() {
  const canvas = useEditorStore((state) => state.canvas);
  const addLayer = useEditorStore((state) => state.addLayer);

  return (
    <>
      <PanelSection title="Shapes">
        <div className="grid grid-cols-4 gap-1.5">
          {SHAPES.map((shape) => (
            <button
              key={shape.id}
              type="button"
              aria-label={`Add ${shape.label.toLowerCase()}`}
              title={shape.label}
              className={tileClass}
              onClick={() => addLayer(createShapeLayer(shape.id, canvas), "Add shape")}
            >
              <shape.icon className="size-5" />
            </button>
          ))}
        </div>
      </PanelSection>
      <PanelSection title="Stickers">
        <div className="grid grid-cols-4 gap-1.5">
          {STICKERS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={`Add sticker ${emoji}`}
              className={`${tileClass} text-xl`}
              onClick={() => addLayer(createStickerLayer(emoji, canvas), "Add sticker")}
            >
              {emoji}
            </button>
          ))}
        </div>
      </PanelSection>
    </>
  );
}
