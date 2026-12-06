import { Copy, Scissors, Trash2, WandSparkles, X } from "lucide-react";
import type { ReactNode } from "react";

import { applyLasso, removeBackground } from "@/lib/editor/imageActions";
import { useEditorStore } from "@/store/useEditorStore";

import { PanelSection, SliderRow } from "../controls";

function ActionButton({
  onClick,
  disabled,
  primary,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled ?? false}
      onClick={onClick}
      className={
        primary
          ? "flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-primary text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-3.5"
          : "flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-muted text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-3.5"
      }
    >
      {children}
    </button>
  );
}

/** Lasso: draw an outline on the canvas, then cut with it. */
export function LassoSection() {
  const hasSelection = useEditorStore((state) => state.selection !== null);
  const feather = useEditorStore((state) => state.toolSettings.lassoFeather);
  const setToolSettings = useEditorStore((state) => state.setToolSettings);
  const setSelection = useEditorStore((state) => state.setSelection);

  return (
    <PanelSection title="Lasso">
      <p className="text-xs text-muted-foreground">
        {hasSelection
          ? "Choose what to do with the outlined area."
          : "Draw around an area of the image on the canvas."}
      </p>
      <SliderRow
        label="Soft edge"
        value={feather}
        min={0}
        max={40}
        format={(value) => `${Math.round(value)} px`}
        onChange={(value) => setToolSettings({ lassoFeather: value })}
      />
      <ActionButton primary disabled={!hasSelection} onClick={() => void applyLasso("keep")}>
        <Scissors />
        Keep selection, remove the rest
      </ActionButton>
      <ActionButton disabled={!hasSelection} onClick={() => void applyLasso("erase")}>
        <Trash2 />
        Delete selection
      </ActionButton>
      <ActionButton disabled={!hasSelection} onClick={() => void applyLasso("copy")}>
        <Copy />
        Copy selection to new layer
      </ActionButton>
      <ActionButton disabled={!hasSelection} onClick={() => setSelection(null)}>
        <X />
        Clear selection
      </ActionButton>
    </PanelSection>
  );
}

/** Background remover: removes colors, from the edges inward or from a clicked point. */
export function WandSection() {
  const tolerance = useEditorStore((state) => state.toolSettings.wandTolerance);
  const contiguous = useEditorStore((state) => state.toolSettings.wandContiguous);
  const setToolSettings = useEditorStore((state) => state.setToolSettings);

  return (
    <PanelSection title="Remove background">
      <ActionButton primary onClick={() => void removeBackground(null)}>
        <WandSparkles />
        Remove background
      </ActionButton>
      <p className="text-xs text-muted-foreground">
        Works best on plain backgrounds. You can also click any color on the image to remove it.
      </p>
      <SliderRow
        label="Tolerance"
        value={tolerance}
        min={1}
        max={100}
        onChange={(value) => setToolSettings({ wandTolerance: value })}
      />
      <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
        <input
          type="checkbox"
          checked={contiguous}
          onChange={(event) => setToolSettings({ wandContiguous: event.target.checked })}
          className="size-3.5 accent-primary"
        />
        Only remove connected areas when clicking
      </label>
    </PanelSection>
  );
}

export function EraserSection() {
  const size = useEditorStore((state) => state.toolSettings.eraserSize);
  const softness = useEditorStore((state) => state.toolSettings.eraserSoftness);
  const setToolSettings = useEditorStore((state) => state.setToolSettings);

  return (
    <PanelSection title="Eraser">
      <p className="text-xs text-muted-foreground">Drag over the image to erase it.</p>
      <SliderRow
        label="Size"
        value={size}
        min={4}
        max={400}
        format={(value) => `${Math.round(value)} px`}
        onChange={(value) => setToolSettings({ eraserSize: value })}
      />
      <SliderRow
        label="Softness"
        value={softness}
        min={0}
        max={100}
        format={(value) => `${Math.round(value)}%`}
        onChange={(value) => setToolSettings({ eraserSoftness: value })}
      />
    </PanelSection>
  );
}
