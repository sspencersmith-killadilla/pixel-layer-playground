<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Editor architecture

- The header logo uses the project-owned asset pointer, and the favicon is a small raster derived from that same mark. Why: the editor and browser tab must share one identity without shipping a full-size favicon.
- All editor state lives in `src/store/useEditorStore.ts` (zustand) with its types in `src/types/editor.ts`; components never keep document state locally. Why: undo/redo snapshots must capture every document change.
- Every document change goes through a store action that calls `record()`, with a `coalesce` key for continuous input (sliders, typing). Why: one gesture should be one undo step.
- Konva and react-konva are imported only under `src/components/editor/` (loaded lazily behind `<ClientOnly>` from `src/routes/index.tsx`); `src/types`, `src/store` and `src/lib/editor` use type-only Konva imports at most. Why: Konva needs the browser and must not be evaluated during SSR.
- Pure math and layer construction live in `src/lib/editor/` (`geometry.ts`, `layerFactory.ts`) and are covered by `src/test/editor-store.test.ts`. Why: fit, zoom, crop and history rules stay testable without a canvas.
- Export renders the content Konva layer registered in `src/lib/editor/stageRegistry.ts`, never the whole stage. Why: the checkerboard and editing handles must not appear in exported files.
- Canvas UI colors are read from the CSS tokens in `src/styles.css` via `canvas/canvasTheme.ts`. Why: the canvas chrome must match the design tokens instead of hard-coding colors.
- Pixel edits (lasso, eraser, brush, color and AI background removal, flip) never mutate a bitmap: `src/lib/editor/pixelOps.ts` returns a new bitmap and `imageActions.ts` swaps the layer's `src` through `updateLayer`. Why: undo snapshots keep pointing at the old bitmap.
- AI background removal runs in the `cutOutSubjectWithAi` server function (`src/lib/backgroundRemoval.functions.ts`, `@lovable.dev/ai-gateway` `editImage`); the client uses only the result's alpha as a mask over the original pixels. Why: the model redraws images, so its pixels must not replace the user's photo. Regenerate types with `bunx ai-gateway generate --model <slug>` when the model changes.
- Projects persist in the browser only: `src/lib/editor/projectDb.ts` (IndexedDB) stores documents and original image bytes, `projects.ts` owns autosave and open/save flows, `projectFormat.ts` is the pure, tested project-file format. Why: the editor must work with no account or backend.
- Stored documents hold asset keys in image `src`; blob URLs exist only in the live store and are swapped in `projects.ts`. Why: blob URLs die on reload.
- Anything that replaces the open project awaits `flushAutosave()` first. Why: a pending autosave would otherwise write the new document over nothing and lose the old one.
- Random ids are created inside store actions, never in the store's initial state. Why: module-scope randomness breaks server rendering on Workers.
- "Full size" export scale comes from `fullResolutionScale` in `geometry.ts`, and `renderDocument` re-filters cached images at that detail. Why: exports must keep the photo's own pixels, not the on-screen canvas size.
