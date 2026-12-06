import { useEffect } from "react";

import { applyLasso } from "@/lib/editor/imageActions";
import { useEditorStore } from "@/store/useEditorStore";

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/** Undo/redo, delete and deselect from the keyboard. */
export function useEditorShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      const store = useEditorStore.getState();
      const modifier = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (modifier && key === "z") {
        event.preventDefault();
        if (event.shiftKey) store.redo();
        else store.undo();
      } else if (modifier && key === "y") {
        event.preventDefault();
        store.redo();
      } else if ((key === "delete" || key === "backspace") && store.selection) {
        event.preventDefault();
        void applyLasso("erase");
      } else if ((key === "delete" || key === "backspace") && store.selectedLayerId) {
        if (store.activeTool === "crop") return;
        event.preventDefault();
        store.removeLayer(store.selectedLayerId);
      } else if (key === "escape") {
        if (store.selection) store.setSelection(null);
        else if (store.activeTool === "crop") store.setActiveTool("select");
        else store.selectLayer(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
