// Kept apart from the drawing, so pages do not load the image library.

export const PREVIEW_SIZE = { width: 1200, height: 630 } as const;
/** For every page that is not about one problem. */
export const DEFAULT_PREVIEW = '/social/default.png';

export function problemPreviewPath(id: string): string {
  return `/social/${id}.png`;
}
