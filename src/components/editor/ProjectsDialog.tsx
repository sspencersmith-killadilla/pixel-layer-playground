import { FilePlus2, FolderOpen, Save, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ProjectSummary } from "@/lib/editor/projectDb";
import { PROJECT_FILE_EXTENSION } from "@/lib/editor/projectFormat";
import {
  deleteSavedProject,
  downloadProjectFile,
  flushAutosave,
  listSavedProjects,
  openProjectFile,
  openSavedProject,
  startNewProject,
} from "@/lib/editor/projects";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/store/useEditorStore";

import { IconButton } from "./controls";

const ACTION_CLASS =
  "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-muted px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-3.5";

function timeAgo(timestamp: number): string {
  const minutes = Math.round((Date.now() - timestamp) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function ProjectsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const currentId = useEditorStore((state) => state.project.id);
  const hasLayers = useEditorStore((state) => state.layers.length > 0);
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () =>
    listSavedProjects().then(
      (list) => {
        setProjects(list);
        setUnavailable(false);
      },
      () => setUnavailable(true),
    );

  useEffect(() => {
    if (!open) return;
    setConfirmDelete(null);
    // Include the latest changes of the open project in the list.
    void flushAutosave().then(refresh);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-4 border-border bg-card">
        <DialogHeader>
          <DialogTitle className="text-base">Projects</DialogTitle>
          <DialogDescription>
            Your work is saved automatically in this browser, with all its layers.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            className={ACTION_CLASS}
            onClick={() => void startNewProject().then(() => onOpenChange(false))}
          >
            <FilePlus2 />
            New project
          </button>
          <button type="button" className={ACTION_CLASS} onClick={() => fileRef.current?.click()}>
            <FolderOpen />
            Open project file
          </button>
          <button
            type="button"
            className={ACTION_CLASS}
            disabled={!hasLayers}
            onClick={() => void downloadProjectFile()}
          >
            <Save />
            Save project file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept={`.${PROJECT_FILE_EXTENSION}`}
            className="hidden"
            tabIndex={-1}
            aria-label="Project file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void openProjectFile(file).then((opened) => {
                if (opened) onOpenChange(false);
              });
            }}
          />
        </div>

        <div className="space-y-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Recent projects
          </h3>
          {unavailable ? (
            <p className="text-xs text-muted-foreground">
              This browser is not letting Darkroom save projects (private windows often block it).
              Use “Save project file” to keep your work.
            </p>
          ) : projects === null ? (
            <p className="text-xs text-muted-foreground">Loading…</p>
          ) : projects.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nothing saved yet. Open a photo and it will appear here.
            </p>
          ) : (
            <ul className="max-h-80 space-y-1 overflow-y-auto" aria-label="Recent projects">
              {projects.map((project) => (
                <li
                  key={project.id}
                  className={cn(
                    "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-transparent pr-1.5 hover:bg-accent",
                    project.id === currentId && "border-primary/60 bg-accent",
                  )}
                >
                  <button
                    type="button"
                    className="flex min-w-0 cursor-pointer items-center gap-3 rounded-md p-1.5 text-left focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
                    onClick={() =>
                      void openSavedProject(project.id).then((opened) => {
                        if (opened) onOpenChange(false);
                      })
                    }
                  >
                    <span className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-checker-a">
                      {project.thumbnail && (
                        <img src={project.thumbnail} alt="" className="max-h-full max-w-full" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-foreground">{project.name}</span>
                      <span className="block truncate font-mono text-[11px] text-muted-foreground">
                        {project.canvas.width} × {project.canvas.height} px ·{" "}
                        {project.id === currentId ? "open now" : timeAgo(project.updatedAt)}
                      </span>
                    </span>
                  </button>
                  {confirmDelete === project.id ? (
                    <button
                      type="button"
                      className="h-7 cursor-pointer rounded-md bg-destructive px-2 text-xs font-medium text-destructive-foreground"
                      onClick={() => void deleteSavedProject(project.id).then(refresh)}
                    >
                      Delete?
                    </button>
                  ) : (
                    <IconButton
                      label={`Delete ${project.name}`}
                      className="size-7"
                      onClick={() => setConfirmDelete(project.id)}
                    >
                      <Trash2 />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          Saved projects stay on this device. To back one up or move it to another device, save a
          project file — it keeps every layer and the original photos.
        </p>
      </DialogContent>
    </Dialog>
  );
}
