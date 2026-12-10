# Pixel Layer Playground

Build a Pixlr X style browser photo editor shell in React and TypeScript using `konva` and `react-konva`.

Design & Layout:

- Dark charcoal studio UI (#121316 outer frame, #1a1c20 panels, #252830 active states, crisp 1px #2e323b borders, electric blue #3b82f6 active accents).

- Top bar: app title, "New / Open Image" button, Undo/Redo buttons (UI wired to a typed history stack), Zoom controls (fit, 50%, 100%, 200%, and wheel zoom), and an "Export" modal trigger.

- Left slim tool rail: Select/Move, Crop, Adjustments & Filters, Text, Shapes/Stickers, and Layers toggle.

- Center viewport: responsive Konva `<Stage>` centered on a subtle checkerboard transparency pattern, supporting drag-to-pan when zoomed or spacebar is held.

- Right contextual inspector panel: adapts to the active tool or selected Konva node.

State & Guardrails:

- Create a clean centralized editor state store (e.g., `src/types/editor.ts` and `src/store/useEditorStore.ts`) holding `layers`, `selectedLayerId`, `stageScale`, `stagePosition`, `activeTool`, and `past/future` history snapshots.

- Support dragging/dropping or picking local PNG, JPG, and WebP images to load as the base image layer scaled cleanly to fit the initial canvas while preserving aspect ratio.

- Do not add backend auth, cloud storage, or complex filter math yet. Keep the code modular and well-typed.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://pixel-layer-playground.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4a42479b-6da2-420e-a439-b1fc0cc9cca8).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
