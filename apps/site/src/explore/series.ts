/**
 * Collections: entries that a list supplies by the hundred, and that all ask the same question of
 * another thing, such as "Is this planet real?". A search shows a few of each, and in a ring they
 * count in small groups (lib/groups.ts). Which sources they come from is in lib/series.ts.
 * The catalog keeps the place of each kind plus one in 8 bits, so new ones go at the end.
 */
export const SERIES = [
  { slug: 'detections', name: 'gravitational wave detections' },
  { slug: 'planets', name: 'planets around other stars' },
  { slug: 'particles', name: 'particles' },
  { slug: 'genes', name: 'links between a gene and a disease' },
  { slug: 'species', name: 'mammal species' },
  { slug: 'volcanoes', name: 'volcanoes' },
  { slug: 'proteins', name: 'human proteins' },
  { slug: 'places', name: 'ancient places' },
  { slug: 'ages', name: 'geologic ages' },
  { slug: 'periods', name: 'dated periods' },
  { slug: 'materials', name: 'predicted materials' },
  { slug: 'crystals', name: 'withdrawn crystal structures' },
  { slug: 'schemes', name: 'encryption schemes' },
  { slug: 'approvals', name: 'early drug approvals' },
  { slug: 'reruns', name: 'computing papers run again' },
  { slug: 'languages', name: 'language families and isolates' },
  { slug: 'ciphers', name: 'coded historical documents' },
  { slug: 'roads', name: 'Roman roads' },
  { slug: 'gamma-rays', name: 'gamma-ray sources' },
  { slug: 'asteroids', name: 'asteroids that might hit Earth' },
  { slug: 'enhancers', name: 'stretches of DNA tested as switches' },
  { slug: 'motifs', name: 'proteins that control genes' },
  { slug: 'cell-genes', name: 'genes of the minimal cell' },
  { slug: 'programs', name: 'school and college programs' },
  { slug: 'lost-species', name: 'lost animals that were found' },
  { slug: 'faults', name: 'faults in the United States' },
  { slug: 'tsunamis', name: 'reported tsunamis' },
  { slug: 'craters', name: 'impact craters' },
  { slug: 'films', name: 'films once lost' },
  { slug: 'masters', name: 'artists without a name' },
  { slug: 'islands', name: 'islands that were never there' },
  { slug: 'crime-programs', name: 'programs against crime' },
  { slug: 'job-programs', name: 'programs that help people find work' },
  { slug: 'family-programs', name: 'programs for families' },
  { slug: 'paintings', name: 'paintings with a doubtful painter' },
  { slug: 'minerals', name: 'minerals' },
  { slug: 'solar-cells', name: 'solar cell records' },
  { slug: 'carcinogens', name: 'chemicals that may cause cancer' },
  { slug: 'health-claims', name: 'health claims about food' },
  { slug: 'eu-drugs', name: 'European drug decisions' },
  { slug: 'variants', name: 'changes in genes' },
  { slug: 'birds', name: 'bird species' },
  { slug: 'marine-species', name: 'marine species' },
  { slug: 'plans', name: 'planning problems' },
  { slug: 'schedules', name: 'workshop schedules' },
  { slug: 'tours', name: 'shortest round trips' },
  { slug: 'knots', name: 'knots' },
  { slug: 'exact-numbers', name: 'exact numbers' },
  { slug: 'accidents', name: 'chemical accidents' },
  { slug: 'solid-reactions', name: 'reactions between solids' },
  { slug: 'grammar-questions', name: 'questions about grammar' },
  { slug: 'proof-topics', name: 'topics of a proof library' },
  { slug: 'english-waters', name: 'waters of one English catchment' },
  { slug: 'marine-families', name: 'families of marine species' },
  { slug: 'rare-diseases', name: 'medicines for a rare disease' },
  { slug: 'investigations', name: 'accidents and blackouts' },
  { slug: 'projects', name: 'project schedules' },
  { slug: 'layouts', name: 'cheapest layouts' },
  { slug: 'schedule-rules', name: 'fast ways to make a schedule' },
  { slug: 'music-manuscripts', name: 'music with a doubtful composer' },
  { slug: 'looted-art', name: 'works of art to give back' },
  { slug: 'wrecks', name: 'ships whose wreck was found' },
  { slug: 'dated-manuscripts', name: 'dates of old manuscripts' },
  { slug: 'liver-harm', name: 'drugs that may harm the liver' },
  { slug: 'recoveries', name: 'species that left the endangered list' },
  { slug: 'stopping', name: 'collections of programs that may never stop' },
  { slug: 'measurements', name: 'particle measurements that do not agree' },
  { slug: 'wars', name: 'wars and how they ended' },
  { slug: 'bank-projects', name: 'World Bank projects' },
  { slug: 'competition-cases', name: 'UK competition cases' },
  { slug: 'test-scores', name: 'scores of AI models on a test' },
  { slug: 'wildlife-actions', name: 'ways to protect wildlife' },
] as const;
export type SeriesSlug = (typeof SERIES)[number]['slug'];

/** The title of each of these says what it is about, so a search shows them all. */
const TELLING: ReadonlySet<SeriesSlug> = new Set([
  'approvals',
  'eu-drugs',
  'reruns',
  'test-scores',
]);
/** By the place of its kind plus one. */
export const isFoldable = (kind: number) => {
  const slug = SERIES[kind - 1]?.slug;
  return slug !== undefined && !TELLING.has(slug);
};
