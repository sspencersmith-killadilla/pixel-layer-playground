export interface CanvasTheme {
  primary: string;
  foreground: string;
  border: string;
  scrim: string;
  checkerA: string;
  checkerB: string;
}

/** Reads the design tokens the canvas draws with, so it matches the rest of the UI. */
export function readCanvasTheme(): CanvasTheme {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string) => styles.getPropertyValue(name).trim();
  return {
    primary: token("--primary"),
    foreground: token("--foreground"),
    border: token("--border"),
    scrim: token("--scrim"),
    checkerA: token("--checker-a"),
    checkerB: token("--checker-b"),
  };
}

export const CHECKER_SIZE = 12;

/** A two-tone tile used as the repeating transparency pattern, as an image data URL. */
export function createCheckerTileUrl(theme: CanvasTheme): string {
  const tile = document.createElement("canvas");
  tile.width = CHECKER_SIZE * 2;
  tile.height = CHECKER_SIZE * 2;
  const context = tile.getContext("2d");
  if (context) {
    context.fillStyle = theme.checkerA;
    context.fillRect(0, 0, tile.width, tile.height);
    context.fillStyle = theme.checkerB;
    context.fillRect(0, 0, CHECKER_SIZE, CHECKER_SIZE);
    context.fillRect(CHECKER_SIZE, CHECKER_SIZE, CHECKER_SIZE, CHECKER_SIZE);
  }
  return tile.toDataURL();
}
