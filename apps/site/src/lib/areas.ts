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
      'software',
      'cryptography',
      'decision-sciences',
      'quantum-information',
    ],
  },
  {
    slug: 'physical',
    name: AREA_NAMES.physical,
    fields: [
      'physics',
      'particle-physics',
      'condensed-matter-and-optics',
      'astronomy',
      'chemistry',
      'earth-science',
      'natural-hazards',
      'weather',
      'climate',
      'hydrology',
      'oceanography',
      'ancient-life',
      'environment',
    ],
  },
  {
    slug: 'engineering',
    name: AREA_NAMES.engineering,
    fields: [
      'engineering',
      'mechanical-and-manufacturing',
      'electrical-engineering',
      'energy',
      'civil-engineering',
      'aerospace',
      'robotics',
      'transportation',
      'materials',
      'chemical-engineering',
    ],
  },
  {
    slug: 'life',
    name: AREA_NAMES.life,
    fields: [
      'medicine',
      'cancer',
      'infectious-diseases',
      'genetic-conditions',
      'public-health',
      'biology',
      'ecology',
      'agriculture-and-biology',
      'neuroscience',
      'immunology-and-microbiology',
      'pharmacology',
      'mental-health',
      'cell-biology',
      'biochemistry-and-biophysics',
      'zoology',
      'plant-science',
      'conservation',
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
      'conflict',
      'economics',
      'business',
      'criminology',
      'labor',
      'sociology',
      'urban-planning',
    ],
  },
  {
    slug: 'humanities',
    name: AREA_NAMES.humanities,
    fields: [
      'history',
      'historical-events',
      'archaeology',
      'decipherment',
      'art-history',
      'literature',
      'music',
      'film',
      'arts-and-humanities',
      'linguistics',
    ],
  },
];

/** For the cards of the home page, where a field has the width of one word. */
export const SHORT_NAMES: Readonly<Record<string, string>> = {
  statistics: 'Statistics',
  'computer-science': 'Computing',
  'artificial-intelligence': 'AI',
  materials: 'Materials',
  'chemical-engineering': 'Chemical Eng.',
  climate: 'Climate',
  'earth-science': 'Earth',
  environment: 'Environment',
  biology: 'Genetics',
  ecology: 'Ecology',
  'agriculture-and-biology': 'Agriculture',
  'public-health': 'Public Health',
  'immunology-and-microbiology': 'Immunology',
  'social-sciences': 'Social Science',
  'law-and-politics': 'Law, Politics',
  archaeology: 'Archaeology',
  decipherment: 'Decipherment',
  'genetic-conditions': 'Genetic Illness',
  'infectious-diseases': 'Infections',
  'biochemistry-and-biophysics': 'Biochemistry',
  'particle-physics': 'Particles',
  'condensed-matter-and-optics': 'Matter, Optics',
  'quantum-information': 'Quantum',
  'mechanical-and-manufacturing': 'Mechanical',
  conflict: 'Conflict',
  'urban-planning': 'Cities',
  'arts-and-humanities': 'Philosophy',
  business: 'Business',
  economics: 'Economics',
  'decision-sciences': 'Optimization',
  'natural-hazards': 'Hazards',
  weather: 'Weather',
  hydrology: 'Water',
  transportation: 'Transport',
  pharmacology: 'Pharmacology',
  'mental-health': 'Mental Health',
  'cell-biology': 'Cells',
  zoology: 'Animals',
  conservation: 'Conservation',
  criminology: 'Crime',
  labor: 'Jobs',
  sociology: 'Sociology',
  'art-history': 'Art History',
  software: 'Software',
  'ancient-life': 'Fossils',
  oceanography: 'Oceans',
  'electrical-engineering': 'Electrical',
  'civil-engineering': 'Civil, Buildings',
  aerospace: 'Aerospace',
  'plant-science': 'Plants',
  'historical-events': 'Mysteries',
};

/** The area of a field or a part of one, such as `mathematics/number-theory`. */
export function areaOf(field: string | null | undefined): Area | null {
  const whole = field?.split('/')[0] ?? '';
  return AREAS.find((area) => area.fields.includes(whole)) ?? null;
}
