import { AREA_NAMES, type AreaSlug } from './area-names.ts';

// Readers know four kinds of science before they know our field names. An area has a
// color and a drawing, so that a page shows at a glance where it belongs.

export interface Area {
  slug: AreaSlug;
  name: string;
  /** IDs of whole fields. areas.test.ts fails when a field of packages/core has none. */
  fields: readonly string[];
}

export const AREAS: readonly Area[] = [
  {
    slug: 'math',
    name: AREA_NAMES.math,
    fields: ['mathematics', 'computer-science', 'cryptography'],
  },
  {
    slug: 'physical',
    name: AREA_NAMES.physical,
    fields: [
      'physics',
      'chemistry',
      'materials',
      'earth-science',
      'environment',
      'energy',
      'engineering',
      'chemical-engineering',
    ],
  },
  {
    slug: 'life',
    name: AREA_NAMES.life,
    fields: [
      'medicine',
      'biology',
      'agriculture-and-biology',
      'neuroscience',
      'pharmacology',
      'immunology-and-microbiology',
      'nursing',
      'health-professions',
      'dentistry',
      'veterinary-medicine',
    ],
  },
  {
    slug: 'society',
    name: AREA_NAMES.society,
    fields: [
      'psychology',
      'social-sciences',
      'arts-and-humanities',
      'business',
      'decision-sciences',
      'economics',
    ],
  },
];

/** The area of a field or a part of one, such as `mathematics/number-theory`. */
export function areaOf(field: string | null | undefined): Area | null {
  const whole = field?.split('/')[0] ?? '';
  return AREAS.find((area) => area.fields.includes(whole)) ?? null;
}
