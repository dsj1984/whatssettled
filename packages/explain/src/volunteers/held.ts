import { type Dataset, medicalProblems, type VolunteerDraft } from '@whatssettled/core';

/** `health` covers genes and the brain too. A `finding` is what one paper reported. */
export type DraftKind = 'health' | 'finding' | 'question';

/**
 * Kinds of texts that stay off the site until somebody has read a sample, at
 * https://my.whatssettled.com/drafts.json. Remove one here, and the next run adds all of its
 * texts, old ones too.
 */
export const HELD: readonly DraftKind[] = ['health', 'finding'];

const statementOf = (version: string) => version.replace(/\.v\d+$/, '');

export function kindsOf(
  data: Pick<Dataset, 'fields' | 'problem_fields' | 'claim_statements'>,
): (draft: Pick<VolunteerDraft, 'problem' | 'based_on'>) => DraftKind {
  const medical = medicalProblems(data);
  const reported = new Set(
    data.claim_statements.flatMap(({ effect, statement_version_id }) =>
      effect === 'reports' ? [statementOf(statement_version_id)] : [],
    ),
  );
  return ({ problem, based_on }) => {
    if (medical.has(problem)) return 'health';
    return based_on.some((version) => reported.has(statementOf(version))) ? 'finding' : 'question';
  };
}
