import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

// The editor draws on a canvas and needs the browser, so it loads on the client only.
const EditorApp = lazy(() => import("@/components/editor/EditorApp"));

const title = "Darkroom — Free Photo Editor · CivicPlexus";
const description =
  "Darkroom by CivicPlexus: edit photos, remove backgrounds, and export full-resolution transparent PNGs. Free, no watermark, no account, with browser autosave.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function EditorLoading() {
  return (
    <div className="flex h-dvh items-center justify-center bg-background text-sm text-muted-foreground">
      Loading editor…
    </div>
  );
}

function Index() {
  return (
    <ClientOnly fallback={<EditorLoading />}>
      <Suspense fallback={<EditorLoading />}>
        <EditorApp />
      </Suspense>
    </ClientOnly>
  );
}
