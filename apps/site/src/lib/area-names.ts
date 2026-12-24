// Browsers load this file. Which fields belong to an area is in areas.ts.

export const AREA_NAMES = {
  math: 'Mathematics and computing',
  physical: 'Physical world',
  life: 'Life and health',
  society: 'Mind and society',
} as const;
export type AreaSlug = keyof typeof AREA_NAMES;
