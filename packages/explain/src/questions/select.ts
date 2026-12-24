import { type Dataset, medicalProblems, parseId } from '@whatssettled/core';
import type { CurrentVersions } from '../versions.ts';
import type { QuestionState } from './state.ts';
import type { Wording } from './wording.ts';

export interface QuestionCandidate {
  readonly problem_id: string;
  readonly based_on: readonly string[];
}

export function versionIds(wordings: readonly Wording[]): string[] {
  return wordings.map((wording) => wording.version.id);
}

/**
 * Every problem that needs a question, most wanted first: questions whose
 * statement changed, problems on which sources disagree, and the rest in order.
 * An explanation has an opening question of its own.
 */
export function selectQuestions(
  data: Dataset,
  state: Pick<QuestionState, 'items' | 'dropped'>,
  wordings: ReadonlyMap<string, readonly Wording[]>,
  versions: CurrentVersions,
  promptVersion: string,
): QuestionCandidate[] {
  const explained = new Set(
    data.explanations
      .filter((row) => row.language === 'en' && !['draft', 'withdrawn'].includes(row.state))
      .map((row) => row.problem_id),
  );
  const written = new Map(
    data.questions.filter((row) => row.language === 'en').map((row) => [row.problem_id, row]),
  );
  const busy = new Set(state.items.map((item) => item.problem_id));
  const givenUp = new Map(
    state.dropped
      .filter((entry) => entry.prompt_version === promptVersion)
      .map((entry) => [entry.problem_id, entry.based_on]),
  );
  const problemOf = new Map(data.statements.map((row) => [row.id, row.problem_id]));
  const disputed = new Set(
    data.discrepancies
      .filter((row) => row.closed_at === null)
      .map((row) => problemOf.get(row.statement_id)),
  );
  const medical = medicalProblems(data);
  const rank = (id: string) => (written.has(id) ? 0 : disputed.has(id) ? 1 : 2);

  return data.problems
    .filter(({ id, lifecycle }) => {
      if (lifecycle !== 'active' || explained.has(id) || busy.has(id)) return false;
      // Nobody with medical training reads them yet, and without that none may show.
      if (medical.has(id)) return false;
      if (!wordings.has(id) || givenUp.get(id)?.every((each) => versions.isCurrent(each))) {
        return false;
      }
      const row = written.get(id);
      // A withdrawn question stays withdrawn until someone decides otherwise.
      return !row || row.state === 'out_of_date';
    })
    .map(({ id }) => ({ id, rank: rank(id), number: parseId('problem', id) ?? 0 }))
    .sort((a, b) => a.rank - b.rank || a.number - b.number)
    .map(({ id }) => ({ problem_id: id, based_on: versionIds(wordings.get(id) ?? []) }));
}
