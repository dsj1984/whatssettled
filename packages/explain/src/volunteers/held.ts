import { type Dataset, medicalProblems, type VolunteerDraft } from '@whatssettled/core';

/** `health` covers genes and the brain too. A `finding` is what one paper reported. */
export type DraftKind = 'health' | 'health finding' | 'finding' | 'question';

/**
 * Kinds of texts that stay off the site until somebody has read a sample, at
 * https://my.whatssettled.com/drafts.json. Remove one here, and the next run adds all of its
 * texts, old ones too.
 */
export const HELD: readonly DraftKind[] = ['health finding'];

const statementOf = (version: string) => version.replace(/\.v\d+$/, '');

export function kindsOf(
  data: Pick<Dataset, 'fields' | 'problem_fields' | 'problems' | 'claim_statements'>,
): (draft: Pick<VolunteerDraft, 'problem' | 'based_on'>) => DraftKind {
  const medical = medicalProblems(data);
  const reported = new Set(
    data.claim_statements.flatMap(({ effect, statement_version_id }) =>
      effect === 'reports' ? [statementOf(statement_version_id)] : [],
    ),
  );
  return ({ problem, based_on }) => {
    const isFinding = based_on.some((version) => reported.has(statementOf(version)));
    if (medical.has(problem)) return isFinding ? 'health finding' : 'health';
    return isFinding ? 'finding' : 'question';
  };
}
