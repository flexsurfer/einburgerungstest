export const TABLET_BREAKPOINT = 600;
// Includes the 16 dp gutters shared by the card and navigation.
export const QUESTION_COLUMN_WIDTH = 640 + 2 * 16;
export const HOME_IMAGE_ASPECT_RATIO = 1774 / 887;
export const MAP_ASPECT_RATIO = 800.504 / 591.504;

// Keep phone artwork unchanged; tablet artwork should not grow with the window.
export function backgroundImageWidth(width: number, height: number): number {
  return width < TABLET_BREAKPOINT
    ? width
    : Math.min(width, 560, height * 0.32 * HOME_IMAGE_ASPECT_RATIO);
}

export function tabletMapWidth(containerWidth: number, height: number): number {
  return Math.max(
    0,
    Math.min(containerWidth, 480, (height * 0.6) / MAP_ASPECT_RATIO),
  );
}

// Two to six cards per row on wide screens, with 20-point gutters.
export function questionColumns(width: number): number {
  return Math.max(2, Math.min(6, Math.floor((width - 20) / 300)));
}

// FlatList scrolls by row with numColumns, while its callbacks use item indices.
export function questionRow(
  index: number,
  count: number,
  columns: number,
): number {
  return Math.floor(Math.max(0, Math.min(index, count - 1)) / columns);
}
