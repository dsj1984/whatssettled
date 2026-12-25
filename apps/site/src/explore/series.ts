/**
 * Kinds of pages that a list supplies by the hundred, one for each thing it names. In a search
 * they would push the pages about a question out of sight, so a few stand for all of them.
 * The catalog keeps the place of each kind plus one in 8 bits.
 */
export const SERIES = [
  { slug: 'detections', name: 'gravitational wave detections' },
  { slug: 'planets', name: 'planets around other stars' },
  { slug: 'particles', name: 'particles' },
  { slug: 'genes', name: 'links between a gene and a disease' },
  { slug: 'species', name: 'mammal species' },
  { slug: 'volcanoes', name: 'volcanoes' },
  { slug: 'proteins', name: 'human proteins' },
] as const;
export type SeriesSlug = (typeof SERIES)[number]['slug'];
