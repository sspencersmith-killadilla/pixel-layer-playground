import { useEffect } from "react";

import { restoreLastProject, startAutosave } from "@/lib/editor/projects";

let restored: Promise<void> | null = null;

/** Reopens the last project on startup, then keeps the current one saved in the browser. */
export function useProjectAutosave(): void {
  useEffect(() => {
    let stop: (() => void) | null = null;
    let cancelled = false;
    restored ??= restoreLastProject();
    void restored.then(() => {
      if (!cancelled) stop = startAutosave();
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);
}
