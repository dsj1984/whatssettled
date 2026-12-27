import { traitsOf } from './source-traits.ts';
import type { Dataset } from './tables.ts';

/** Sources whose questions few people know by name. */
export const isMinorSource = (source: string): boolean => traitsOf(source)?.isMinor ?? false;

/** The problems whose wording comes from one of these sources. */
export function minorProblems(
  data: Pick<Dataset, 'statements' | 'statement_versions'>,
): ReadonlySet<string> {
  const minor = new Set(
    data.statement_versions
      .filter((row) => isMinorSource(row.source_record_version_id?.split(':')[0] ?? ''))
      .map((row) => row.statement_id),
  );
  return new Set(data.statements.flatMap((row) => (minor.has(row.id) ? row.problem_id : [])));
}
