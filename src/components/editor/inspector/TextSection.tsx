import { AlignCenter, AlignLeft, AlignRight, Bold, Italic } from "lucide-react";

import { useEditorStore } from "@/store/useEditorStore";
import type { TextAlign, TextLayer, TextStyle } from "@/types/editor";

import { ColorField, IconButton, NumberField, PanelSection } from "../controls";

const FONTS = ["Arial", "Georgia", "Times New Roman", "Courier New", "Verdana", "Impact"] as const;
const ALIGNMENTS: readonly { id: TextAlign; label: string; icon: typeof AlignLeft }[] = [
  { id: "left", label: "Align left", icon: AlignLeft },
  { id: "center", label: "Align center", icon: AlignCenter },
  { id: "right", label: "Align right", icon: AlignRight },
];

function toStyle(bold: boolean, italic: boolean): TextStyle {
  if (bold && italic) return "bold italic";
  if (bold) return "bold";
  return italic ? "italic" : "normal";
}

type TextProps = Pick<TextLayer, "text" | "fontSize" | "fontFamily" | "fontStyle" | "align" | "fill">;

export function TextSection({ layer }: { layer: TextLayer }) {
  const updateLayer = useEditorStore((state) => state.updateLayer);
  const bold = layer.fontStyle.includes("bold");
  const italic = layer.fontStyle.includes("italic");

  const change = (patch: Partial<TextProps>, label: string, coalesce?: string) =>
    updateLayer(
      layer.id,
      (current) => (current.kind === "text" ? { ...current, ...patch } : current),
      coalesce ? { label, coalesce: `text:${layer.id}:${coalesce}` } : { label },
    );

  return (
    <PanelSection title="Text">
      <textarea
        aria-label="Text content"
        value={layer.text}
        rows={3}
        onChange={(event) => change({ text: event.target.value }, "Edit text", "content")}
        className="w-full resize-none rounded-md border border-border bg-muted px-2 py-1.5 text-xs text-foreground outline-hidden focus:border-primary"
      />
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-1.5">
        <select
          aria-label="Font"
          value={layer.fontFamily}
          onChange={(event) => change({ fontFamily: event.target.value }, "Font")}
          className="h-8 min-w-0 rounded-md border border-border bg-muted px-2 text-xs text-foreground outline-hidden focus:border-primary"
        >
          {FONTS.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </select>
        <NumberField
          label="px"
          name="Font size"
          min={6}
          value={layer.fontSize}
          onChange={(value) => change({ fontSize: Math.max(6, value) }, "Font size", "size")}
        />
      </div>
      <div className="flex items-center gap-0.5">
        <IconButton
          label="Bold"
          active={bold}
          aria-pressed={bold}
          onClick={() => change({ fontStyle: toStyle(!bold, italic) }, "Text style")}
        >
          <Bold />
        </IconButton>
        <IconButton
          label="Italic"
          active={italic}
          aria-pressed={italic}
          onClick={() => change({ fontStyle: toStyle(bold, !italic) }, "Text style")}
        >
          <Italic />
        </IconButton>
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        {ALIGNMENTS.map((option) => (
          <IconButton
            key={option.id}
            label={option.label}
            active={layer.align === option.id}
            aria-pressed={layer.align === option.id}
            onClick={() => change({ align: option.id }, "Text alignment")}
          >
            <option.icon />
          </IconButton>
        ))}
      </div>
      <ColorField
        label="Color"
        value={layer.fill}
        onChange={(value) => change({ fill: value }, "Text color", "fill")}
      />
    </PanelSection>
  );
}
