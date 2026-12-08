import { UNTITLED_PROJECT, useEditorStore } from "@/store/useEditorStore";
import type { EditorState, Layer, Size, StoredDocument } from "@/types/editor";

import { downloadBlob, renderDocument } from "./exportImage";
import { loadImageElement } from "./imageFiles";
import { createId } from "./layerFactory";
import * as db from "./projectDb";
import {
  imageSources,
  mapImageSources,
  packProject,
  parseStoredDocument,
  PROJECT_FILE_EXTENSION,
  unpackProject,
} from "./projectFormat";

/**
 * Saving and reopening projects: autosave to the browser, the saved projects
 * list, and the layered project file. Undo history is not saved.
 */

const AUTOSAVE_DELAY_MS = 700;
const THUMBNAIL_SIDE = 240;

/** The stored image behind each image URL in use this session. */
const assetsByUrl = new Map<string, { key: string; blob: Blob }>();
/** Asset keys already written to the browser, per project. */
const persistedKeys = new Map<string, Set<string>>();

interface CleanMark {
  id: string;
  name: string;
  canvas: Size;
  layers: Layer[];
}

let clean: CleanMark | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let queue: Promise<void> = Promise.resolve();
let askedToPersist = false;

function mark(state: EditorState): CleanMark {
  return {
    id: state.project.id,
    name: state.project.name,
    canvas: state.canvas,
    layers: state.layers,
  };
}

function isDirty(state: EditorState): boolean {
  return (
    clean === null ||
    clean.id !== state.project.id ||
    clean.name !== state.project.name ||
    clean.canvas !== state.canvas ||
    clean.layers !== state.layers
  );
}

async function assetFor(url: string): Promise<{ key: string; blob: Blob }> {
  const known = assetsByUrl.get(url);
  if (known) return known;
  const response = await fetch(url);
  const asset = { key: createId(), blob: await response.blob() };
  assetsByUrl.set(url, asset);
  return asset;
}

/** The document with image URLs swapped for asset keys, plus those assets. */
async function detach(
  name: string,
  canvas: Size,
  layers: Layer[],
): Promise<{ document: StoredDocument; assets: Map<string, Blob> }> {
  const keyByUrl = new Map<string, string>();
  const assets = new Map<string, Blob>();
  for (const url of imageSources(layers)) {
    const asset = await assetFor(url);
    keyByUrl.set(url, asset.key);
    assets.set(asset.key, asset.blob);
  }
  return {
    document: { name, canvas, layers: mapImageSources(layers, (url) => keyByUrl.get(url) ?? url) },
    assets,
  };
}

/** Layers with asset keys swapped for decoded, ready-to-draw image URLs. */
async function attach(layers: Layer[], assets: Map<string, Blob>): Promise<Layer[]> {
  const urlByKey = new Map<string, string>();
  for (const key of imageSources(layers)) {
    const blob = assets.get(key);
    if (!blob) throw new Error("An image of this project is missing.");
    const url = URL.createObjectURL(blob);
    await loadImageElement(url);
    assetsByUrl.set(url, { key, blob });
    urlByKey.set(key, url);
  }
  return mapImageSources(layers, (key) => urlByKey.get(key) ?? key);
}

function makeThumbnail(canvas: Size): string | null {
  try {
    const scale = Math.min(1, THUMBNAIL_SIDE / Math.max(canvas.width, canvas.height));
    return renderDocument(scale).toDataURL("image/webp", 0.75);
  } catch {
    return null;
  }
}

async function saveNow(): Promise<void> {
  const store = useEditorStore.getState();
  if (!isDirty(store)) return;
  const known = store.project.id ? persistedKeys.get(store.project.id) : undefined;
  if (store.layers.length === 0 && !known) {
    // Nothing worth keeping yet: an empty project that was never saved.
    clean = mark(store);
    return;
  }

  store.setSaveStatus("saving");
  try {
    const id = store.ensureProjectId();
    const state = useEditorStore.getState();
    const name = state.project.name.trim() || UNTITLED_PROJECT;
    const { document, assets } = await detach(name, state.canvas, state.layers);
    const persisted = persistedKeys.get(id) ?? new Set<string>();
    const fresh = new Map([...assets].filter(([key]) => !persisted.has(key)));
    await db.saveProject(
      {
        id,
        name,
        updatedAt: Date.now(),
        canvas: document.canvas,
        thumbnail: makeThumbnail(state.canvas),
        layers: document.layers,
      },
      fresh,
      [...assets.keys()],
    );
    persistedKeys.set(id, new Set(assets.keys()));
    clean = mark(state);
    if (!askedToPersist) {
      askedToPersist = true;
      // Ask the browser not to clear saved projects when the device runs low on space.
      void navigator.storage?.persist?.().catch(() => false);
    }
    const latest = useEditorStore.getState();
    if (latest.project.id === id) latest.setSaveStatus(isDirty(latest) ? "saving" : "saved");
  } catch {
    useEditorStore.getState().setSaveStatus("error");
    // Do not retry the same state in a loop; the next change tries again.
    clean = mark(useEditorStore.getState());
  }
}

function enqueueSave(): Promise<void> {
  queue = queue.then(saveNow, saveNow);
  return queue;
}

/** Saves any pending changes right away and waits for them to be written. */
export function flushAutosave(): Promise<void> {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  return enqueueSave();
}

/** Saves the project shortly after every document change. Returns a stop function. */
export function startAutosave(): () => void {
  clean ??= mark(useEditorStore.getState());
  const unsubscribe = useEditorStore.subscribe((state) => {
    if (!isDirty(state)) return;
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void enqueueSave();
    }, AUTOSAVE_DELAY_MS);
  });
  const onHide = () => {
    if (document.visibilityState === "hidden") void flushAutosave();
  };
  document.addEventListener("visibilitychange", onHide);
  return () => {
    unsubscribe();
    document.removeEventListener("visibilitychange", onHide);
  };
}

function fail(error: unknown, fallback: string): void {
  useEditorStore.getState().setNotice(error instanceof Error ? error.message : fallback);
}

export function listSavedProjects(): Promise<db.ProjectSummary[]> {
  return db.listProjects();
}

/** Opens a project saved in this browser. Returns whether it opened. */
export async function openSavedProject(id: string): Promise<boolean> {
  try {
    await flushAutosave();
    const stored = await db.loadProject(id);
    if (!stored) throw new Error("That project is no longer saved in this browser.");
    const document = parseStoredDocument(stored.record);
    const layers = await attach(document.layers, stored.assets);
    useEditorStore.getState().loadProject({ id, name: document.name }, { canvas: document.canvas, layers });
    persistedKeys.set(id, new Set(stored.assets.keys()));
    clean = mark(useEditorStore.getState());
    useEditorStore.getState().setSaveStatus("saved");
    return true;
  } catch (error) {
    fail(error, "The project could not be opened.");
    return false;
  }
}

/** On startup: reopens the most recently edited project, unless work has begun. */
export async function restoreLastProject(): Promise<void> {
  try {
    const [latest] = await db.listProjects();
    if (!latest || useEditorStore.getState().layers.length > 0) return;
    await openSavedProject(latest.id);
  } catch {
    // Without browser storage the editor still works; it just starts empty.
  }
}

export async function startNewProject(): Promise<void> {
  await flushAutosave();
  useEditorStore.getState().newProject();
  clean = mark(useEditorStore.getState());
}

export async function deleteSavedProject(id: string): Promise<void> {
  await flushAutosave();
  await db.deleteProject(id);
  persistedKeys.delete(id);
  if (useEditorStore.getState().project.id === id) {
    useEditorStore.getState().newProject();
    clean = mark(useEditorStore.getState());
  }
}

/** Downloads the current project, with all layers and original images, as one file. */
export async function downloadProjectFile(): Promise<void> {
  try {
    const state = useEditorStore.getState();
    const name = state.project.name.trim() || UNTITLED_PROJECT;
    const { document, assets } = await detach(name, state.canvas, state.layers);
    downloadBlob(packProject(document, assets), `${name}.${PROJECT_FILE_EXTENSION}`);
  } catch (error) {
    fail(error, "The project file could not be saved.");
  }
}

export function isProjectFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(`.${PROJECT_FILE_EXTENSION}`);
}

/** Opens a project file as a new project; it is then autosaved like any other. */
export async function openProjectFile(file: File): Promise<boolean> {
  try {
    await flushAutosave();
    const { document, assets } = await unpackProject(file);
    const layers = await attach(document.layers, assets);
    useEditorStore
      .getState()
      .loadProject({ id: createId(), name: document.name }, { canvas: document.canvas, layers });
    return true;
  } catch (error) {
    fail(error, "The project file could not be opened.");
    return false;
  }
}
