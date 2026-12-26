import type { Problem } from '@whatssettled/core';
import { SERIES, type SeriesSlug } from '../explore/series.ts';
import type { SiteIndex } from './dataset.ts';

/**
 * The sources of each collection. One belongs here when all its entries ask the same question and
 * only the name changes. Lists of theorems, open questions or studies do not.
 */
const SOURCES: Readonly<Record<string, SeriesSlug>> = {
  gwosc: 'detections',
  'ias-gravitational-waves': 'detections',
  'nasa-exoplanets': 'planets',
  'exoplanet-eu': 'planets',
  'particle-data-group': 'particles',
  'particle-measurements': 'measurements',
  gencc: 'genes',
  'mammal-diversity': 'species',
  itis: 'species',
  'smithsonian-volcanoes': 'volcanoes',
  uniprot: 'proteins',
  pleiades: 'places',
  'ics-chart': 'ages',
  periodo: 'periods',
  chronontology: 'periods',
  alab: 'materials',
  'alab-review': 'materials',
  'arc-melting': 'materials',
  synthesizability: 'materials',
  'high-entropy-borides': 'materials',
  'high-entropy-carbides': 'materials',
  'high-entropy-ceramics': 'materials',
  'high-entropy-oxides': 'materials',
  'predicted-superconductors': 'materials',
  cod: 'crystals',
  'pqc-zoo': 'schemes',
  'ngcc-dev': 'schemes',
  'crypto-status': 'schemes',
  'fda-early-approvals': 'approvals',
  reprodb: 'reruns',
  glottolog: 'languages',
  'historical-ciphers': 'ciphers',
  'roman-roads': 'roads',
  'fermi-lat': 'gamma-rays',
  'nasa-sentry': 'asteroids',
  'vista-enhancers': 'enhancers',
  'gene-control-proteins': 'motifs',
  'minimal-cell': 'cell-genes',
  'wwc-programs': 'programs',
  'rediscovered-species': 'lost-species',
  'us-faults': 'faults',
  tsunamis: 'tsunamis',
  'impact-craters': 'craters',
  'lost-films': 'films',
  'anonymous-masters': 'masters',
  'phantom-islands': 'islands',
  'crime-solutions': 'crime-programs',
  'job-programs': 'job-programs',
  'family-programs': 'family-programs',
  'museum-paintings': 'paintings',
  'bible-places': 'places',
  minerals: 'minerals',
  'solar-cells': 'solar-cells',
  'epa-iris': 'carcinogens',
  'ntp-carcinogens': 'carcinogens',
  'eu-health-claims': 'health-claims',
  'ema-decisions': 'eu-drugs',
  'clingen-variants': 'variants',
  'bird-lists': 'birds',
  'marine-names': 'marine-species',
  'marine-species': 'marine-species',
  miplib: 'plans',
  minlplib: 'plans',
  'scheduling-benchmarks': 'schedules',
  'salesman-tours': 'tours',
  knotinfo: 'knots',
  'exact-numbers': 'exact-numbers',
  'chemical-accidents': 'accidents',
  'accident-investigations': 'investigations',
  'power-failures': 'investigations',
  'solid-reactions': 'solid-reactions',
  grambank: 'grammar-questions',
  'mathlib-topics': 'proof-topics',
  'physlib-topics': 'proof-topics',
  'england-waters': 'english-waters',
  'marine-families': 'marine-families',
  orphanet: 'rare-diseases',
  psplib: 'projects',
  'termination-competition': 'stopping',
  qaplib: 'layouts',
  'scheduling-theory': 'schedule-rules',
  'music-manuscripts': 'music-manuscripts',
  'looted-art': 'looted-art',
  'spoliation-panel': 'looted-art',
  'uk-wrecks': 'wrecks',
  'isidore-manuscripts': 'dated-manuscripts',
  'fda-dilirank': 'liver-harm',
  livertox: 'liver-harm',
  'esa-delistings': 'recoveries',
  'armed-conflicts': 'wars',
  'world-bank-projects': 'bank-projects',
  'uk-competition-cases': 'competition-cases',
};

/** The place of its kind in SERIES plus one, or 0 for a page that is not one of many. */
export function seriesOf(index: SiteIndex, problem: Problem): number {
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  const sources = statements.flatMap(({ id }) => [
    ...(index.positionsByStatement.get(id) ?? []).map((p) => p.source_id),
    // A paper has no list that takes a position on it, only the source of its wording.
    ...(index.versionsByStatement.get(id) ?? []).flatMap(
      (v) => v.source_record_version_id?.split(':')[0] ?? [],
    ),
  ]);
  // Something that another list names too, such as a prize, is known for more than this.
  const kinds = new Set(sources.map((source) => SOURCES[source]));
  const [kind] = kinds;
  return kinds.size === 1 && kind ? SERIES.findIndex(({ slug }) => slug === kind) + 1 : 0;
}
