import { useEditorStore } from "@/store/useEditorStore";

import { loadImageFile } from "./imageFiles";

export type ImportMode = "document" | "layer";

/** Loads a local image into the editor and reports problems as a notice. */
export async function importImageFile(file: File, mode: ImportMode): Promise<void> {
  const store = useEditorStore.getState();
  try {
    const image = await loadImageFile(file);
    if (mode === "document") store.openImage(image);
    else store.addImageLayer(image);
  } catch (error) {
    store.setNotice(error instanceof Error ? error.message : "The image could not be opened.");
  }
}
