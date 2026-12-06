import {
  Brush,
  Crop,
  Eraser,
  Lasso,
  MousePointer2,
  Shapes,
  SlidersHorizontal,
  Type,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";

import type { ToolId } from "@/types/editor";

export interface ToolDefinition {
  id: ToolId;
  label: string;
  icon: LucideIcon;
}

export const TOOLS: readonly ToolDefinition[] = [
  { id: "select", label: "Select / Move", icon: MousePointer2 },
  { id: "crop", label: "Crop", icon: Crop },
  { id: "lasso", label: "Lasso Cutout", icon: Lasso },
  { id: "wand", label: "Remove Background", icon: WandSparkles },
  { id: "eraser", label: "Eraser", icon: Eraser },
  { id: "brush", label: "Brush", icon: Brush },
  { id: "adjust", label: "Adjustments & Filters", icon: SlidersHorizontal },
  { id: "text", label: "Text", icon: Type },
  { id: "shapes", label: "Shapes / Stickers", icon: Shapes },
];

export function getTool(id: ToolId): ToolDefinition {
  return TOOLS.find((tool) => tool.id === id) ?? { id, label: id, icon: MousePointer2 };
}
