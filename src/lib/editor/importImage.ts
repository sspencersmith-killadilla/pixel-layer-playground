import { useEditorStore } from "@/store/useEditorStore";

import { loadImageFile } from "./imageFiles";
import { flushAutosave, isProjectFile, openProjectFile } from "./projects";

export type ImportMode = "document" | "layer";

/** Loads a local image (or a project file) into the editor and reports problems as a notice. */
export async function importImageFile(file: File, mode: ImportMode): Promise<void> {
  if (isProjectFile(file)) {
    await openProjectFile(file);
    return;
  }
  const store = useEditorStore.getState();
  try {
    const image = await loadImageFile(file);
    if (mode === "document") {
      // The image starts a new project: make sure the current one is saved first.
      await flushAutosave();
      store.openImage(image);
    } else {
      store.addImageLayer(image);
    }
  } catch (error) {
    store.setNotice(error instanceof Error ? error.message : "The image could not be opened.");
  }
}
