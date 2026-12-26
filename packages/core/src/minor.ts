import type { Dataset } from './tables.ts';

/**
 * Sources whose questions few people know by name. Such a question gives way to a problem
 * that it only mentions, stands last in lists, and is not looked for in new papers.
 */
export const MINOR_SOURCES: ReadonlySet<string> = new Set([
  'anonymous-masters',
  'arxiv-problems',
  'astronomy-questions',
  'bible-places',
  'biology-questions',
  'chemistry-questions',
  'community-guide',
  'computing-papers',
  'computing-reviews',
  'crime-solutions',
  'culture-lists',
  'designed-binders',
  'doe-key-questions',
  'earth-questions',
  'engineering-answers',
  'engineering-questions',
  'environment-reviews',
  'exact-numbers',
  'family-programs',
  'fermi-lat',
  'forensic-methods',
  'gene-control-proteins',
  'glottolog',
  'grammar-universals',
  'historical-ciphers',
  'historical-problems',
  'humanities-questions',
  'impact-craters',
  'job-programs',
  'knotinfo',
  'lost-films',
  'mathoverflow',
  'medicine-questions',
  'minerals',
  'minimal-cell',
  'minlplib',
  'miplib',
  'museum-paintings',
  'nasa-sentry',
  'nasa-shortfalls',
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
  'salesman-tours',
  'scheduling-benchmarks',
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
