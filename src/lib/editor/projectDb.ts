import type { Layer, Size } from "@/types/editor";

/**
 * Saved projects in the browser's own database (IndexedDB). Images are stored
 * once each, as the original bytes, next to the project that uses them.
 */

export interface ProjectSummary {
  id: string;
  name: string;
  updatedAt: number;
  canvas: Size;
  /** Small preview as a data URL, or null when none could be made. */
  thumbnail: string | null;
}

/** `layers` hold asset keys in image `src`. */
export interface ProjectRecord extends ProjectSummary {
  layers: Layer[];
}

interface AssetRecord {
  id: string;
  projectId: string;
  key: string;
  blob: Blob;
}

const DB_NAME = "darkroom";
const PROJECTS = "projects";
const ASSETS = "assets";

let opening: Promise<IDBDatabase> | null = null;

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Browser storage failed."));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Browser storage failed."));
    tx.onabort = () => reject(tx.error ?? new Error("Browser storage failed."));
  });
}

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser cannot save projects."));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore(PROJECTS, { keyPath: "id" });
      db.createObjectStore(ASSETS, { keyPath: "id" }).createIndex("projectId", "projectId");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("This browser cannot save projects."));
  }).catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

function assetId(projectId: string, key: string): string {
  return `${projectId}/${key}`;
}

/** Saved projects, most recently edited first. */
export async function listProjects(): Promise<ProjectSummary[]> {
  const db = await open();
  const records = await request<ProjectRecord[]>(
    db.transaction(PROJECTS).objectStore(PROJECTS).getAll(),
  );
  return records
    .map(({ id, name, updatedAt, canvas, thumbnail }) => ({ id, name, updatedAt, canvas, thumbnail }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Writes the project, adds `newAssets`, and drops stored images whose key is not
 * in `usedKeys`. All in one transaction, so a failed save changes nothing.
 */
export async function saveProject(
  record: ProjectRecord,
  newAssets: Map<string, Blob>,
  usedKeys: readonly string[],
): Promise<void> {
  const db = await open();
  const tx = db.transaction([PROJECTS, ASSETS], "readwrite");
  const finished = done(tx);
  const assets = tx.objectStore(ASSETS);
  tx.objectStore(PROJECTS).put(record);
  for (const [key, blob] of newAssets) {
    const asset: AssetRecord = { id: assetId(record.id, key), projectId: record.id, key, blob };
    assets.put(asset);
  }
  const keep = new Set(usedKeys.map((key) => assetId(record.id, key)));
  const stored = assets.index("projectId").getAllKeys(record.id);
  stored.onsuccess = () => {
    for (const id of stored.result) if (!keep.has(String(id))) assets.delete(id);
  };
  await finished;
}

export async function loadProject(
  id: string,
): Promise<{ record: ProjectRecord; assets: Map<string, Blob> } | null> {
  const db = await open();
  const tx = db.transaction([PROJECTS, ASSETS]);
  const [record, stored] = await Promise.all([
    request<ProjectRecord | undefined>(tx.objectStore(PROJECTS).get(id)),
    request<AssetRecord[]>(tx.objectStore(ASSETS).index("projectId").getAll(id)),
  ]);
  if (!record) return null;
  return { record, assets: new Map(stored.map((asset) => [asset.key, asset.blob])) };
}

export async function deleteProject(id: string): Promise<void> {
  const db = await open();
  const tx = db.transaction([PROJECTS, ASSETS], "readwrite");
  const finished = done(tx);
  tx.objectStore(PROJECTS).delete(id);
  const assets = tx.objectStore(ASSETS);
  const stored = assets.index("projectId").getAllKeys(id);
  stored.onsuccess = () => {
    for (const key of stored.result) assets.delete(key);
  };
  await finished;
}
