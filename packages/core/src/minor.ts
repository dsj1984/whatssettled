import type { Dataset } from './tables.ts';

/**
 * Sources whose questions few people know by name. Such a question gives way to a problem
 * that it only mentions, stands last in lists, and is not looked for in new papers.
 */
export const MINOR_SOURCES: ReadonlySet<string> = new Set([
  'activity-guidelines',
  'anonymous-masters',
  'arxiv-problems',
  'astronomy-questions',
  'bible-places',
  'biology-questions',
  'bird-lists',
  'chemistry-questions',
  'clingen-variants',
  'community-guide',
  'computing-papers',
  'crime-solutions',
  'culture-lists',
  'designed-binders',
  'dietary-guidelines',
  'doe-key-questions',
  'earth-questions',
  'ema-decisions',
  'engineering-answers',
  'engineering-questions',
  'environment-reviews',
  'epa-iris',
  'epa-lead',
  'eu-health-claims',
  'family-programs',
  'fermi-lat',
  'forensic-methods',
  'gene-control-proteins',
  'glottolog',
  'grammar-universals',
  'health-reviews',
  'historical-ciphers',
  'historical-problems',
  'humanities-questions',
  'impact-craters',
  'ipbes',
  'job-programs',
  'lost-films',
  'marine-species',
  'mathoverflow',
  'medicine-questions',
  'minerals',
  'minimal-cell',
  'museum-paintings',
  'nasa-sentry',
  'nasa-shortfalls',
  'ntp-carcinogens',
  'phantom-islands',
  'physical-reviews',
  'pleiades',
  'policy-reviews',
  'priority-lists',
  'rediscovered-species',
  'research-methods',
  'rewild-lost-species',
  'road-safety',
  'roman-roads',
  'rtaloop',
  'smithsonian-volcanoes',
  'solar-cells',
  'tlca',
  'tsunamis',
  'uk-research-questions',
  'uniprot',
  'us-faults',
  'uspstf',
  'vista-enhancers',
  'weather-attribution',
  'wwc-guides',
  'wwc-programs',
  'youth-violence',
]);

/** The problems whose wording comes from one of these sources. */
export function minorProblems(
  data: Pick<Dataset, 'statements' | 'statement_versions'>,
): ReadonlySet<string> {
  const minor = new Set(
    data.statement_versions
      .filter((row) => MINOR_SOURCES.has(row.source_record_version_id?.split(':')[0] ?? ''))
      .map((row) => row.statement_id),
  );
  return new Set(data.statements.flatMap((row) => (minor.has(row.id) ? row.problem_id : [])));
}
