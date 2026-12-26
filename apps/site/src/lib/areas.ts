import { AREA_NAMES, type AreaSlug } from './area-names.ts';

// Readers know six kinds of knowledge before they know our field names. An area has a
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
    fields: [
      'mathematics',
      'statistics',
      'computer-science',
      'artificial-intelligence',
      'cryptography',
    ],
  },
  {
    slug: 'physical',
    name: AREA_NAMES.physical,
    fields: ['physics', 'astronomy', 'chemistry', 'earth-science', 'climate', 'environment'],
  },
  {
    slug: 'engineering',
    name: AREA_NAMES.engineering,
    fields: ['engineering', 'energy', 'materials', 'chemical-engineering'],
  },
  {
    slug: 'life',
    name: AREA_NAMES.life,
    fields: [
      'medicine',
      'public-health',
      'biology',
      'ecology',
      'agriculture-and-biology',
      'neuroscience',
      'immunology-and-microbiology',
    ],
  },
  {
    slug: 'society',
    name: AREA_NAMES.society,
    fields: [
      'psychology',
      'social-sciences',
      'education',
      'law-and-politics',
      'economics',
      'business',
    ],
  },
  {
    slug: 'humanities',
    name: AREA_NAMES.humanities,
    fields: ['history', 'archaeology', 'arts', 'arts-and-humanities', 'linguistics'],
  },
];

/** For the cards of the home page, where a field has the width of one word. */
export const SHORT_NAMES: Readonly<Record<string, string>> = {
  statistics: 'Statistics',
  'computer-science': 'Computing',
  'artificial-intelligence': 'AI',
  materials: 'Materials',
  'chemical-engineering': 'Chemical eng.',
  climate: 'Climate',
  'earth-science': 'Earth',
  environment: 'Environment',
  biology: 'Genetics',
  ecology: 'Ecology',
  'agriculture-and-biology': 'Agriculture',
  'public-health': 'Public health',
  'immunology-and-microbiology': 'Immunology',
  'social-sciences': 'Social science',
  'law-and-politics': 'Law, politics',
  archaeology: 'Archaeology',
  arts: 'Arts',
  'arts-and-humanities': 'Philosophy',
  business: 'Business',
  economics: 'Economics',
};

/** The area of a field or a part of one, such as `mathematics/number-theory`. */
export function areaOf(field: string | null | undefined): Area | null {
  const whole = field?.split('/')[0] ?? '';
  return AREAS.find((area) => area.fields.includes(whole)) ?? null;
}
