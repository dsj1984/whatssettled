// Browsers load this file. Which fields belong to an area is in areas.ts.

export const AREA_NAMES = {
  math: 'Mathematics and Computing',
  physical: 'Physical World',
  engineering: 'Engineering and Technology',
  life: 'Life and Health',
  society: 'Mind and Society',
  humanities: 'Humanities and History',
} as const;
export type AreaSlug = keyof typeof AREA_NAMES;
