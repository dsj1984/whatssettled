import { type Dataset, medicalProblems, parseId } from '@whatssettled/core';
import type { Round } from '../money.ts';
import type { CurrentVersions } from '../versions.ts';
import { NAME_LISTS } from './named.ts';
import type { QuestionState } from './state.ts';

/**
 * The fields whose problems get a question. Each one costs about $0.03, and a new field
 * can bring thousands, so a field is left out until its cost has been approved.
 */
const FIELDS: ReadonlySet<string> = new Set(['mathematics']);

/** Its problems are all in mathematics too, so being here says nothing about what was approved. */
const THEORY_OF_COMPUTING = 'computer-science/theory';

/** Problems that belong to these fields and to no other. */
function inPaidFields(data: Pick<Dataset, 'problem_fields'>): ReadonlySet<string> {
  const inside = new Set<string>();
  const outside = new Set<string>();
  for (const { problem_id, field_id } of data.problem_fields) {
    if (field_id === THEORY_OF_COMPUTING) continue;
    const [top = ''] = field_id.split('/');
    (FIELDS.has(top) ? inside : outside).add(problem_id);
  }
  return new Set([...inside].filter((id) => !outside.has(id)));
}

/** The lists whose problems have a round of their own to pay for their questions. */
const LISTS: ReadonlyMap<string, Round> = new Map([
  ['qiqcop', 'lists'],
  ['open-quantum', 'lists'],
  ['topp', 'lists'],
  ...NAME_LISTS.map((id) => [id, 'settled'] as const),
]);

/**
 * Problems that are here because a list asked for a page (rule A9). The value is the round
 * that pays for their questions, or null while nobody has approved the cost.
 */
export function listedProblems(
  data: Pick<Dataset, 'positions' | 'statements'>,
): ReadonlyMap<string, Round | null> {
  const problemOf = new Map(data.statements.map((row) => [row.id, row.problem_id]));
  const listed = new Map<string, Round | null>();
  for (const { match_rule, source_id, statement_id } of data.positions) {
    const problem = problemOf.get(statement_id);
    if (match_rule !== 'A9' || !problem) continue;
    const paid = listed.get(problem) === null ? null : LISTS.get(source_id);
    listed.set(problem, paid ?? null);
  }
  return listed;
}

export interface QuestionCandidate {
  readonly problem_id: string;
  readonly based_on: readonly string[];
}

/**
 * Every problem that needs a question, most wanted first: questions whose
 * statement changed, problems on which sources disagree, and the rest in order.
 * An explanation has an opening question of its own.
 */
export function selectQuestions(
  data: Dataset,
  state: Pick<QuestionState, 'items' | 'dropped'>,
  basis: ReadonlyMap<string, readonly string[]>,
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
  const paid = inPaidFields(data);
  const listed = listedProblems(data);
  const rank = (id: string) => (written.has(id) ? 0 : disputed.has(id) ? 1 : 2);

  return data.problems
    .filter(({ id, lifecycle }) => {
      if (lifecycle !== 'active' || explained.has(id) || busy.has(id)) return false;
      // Nobody with medical training reads them yet, and without that none may show.
      if (medical.has(id) || listed.get(id) === null) return false;
      // The round for settled problems was approved for its lists, whatever their field.
      if (!paid.has(id) && listed.get(id) !== 'settled') return false;
      if (!basis.has(id) || givenUp.get(id)?.every((each) => versions.isCurrent(each))) {
        return false;
      }
      const row = written.get(id);
      // A withdrawn question stays withdrawn until someone decides otherwise.
      return !row || row.state === 'out_of_date';
    })
    .map(({ id }) => ({ id, rank: rank(id), number: parseId('problem', id) ?? 0 }))
    .sort((a, b) => a.rank - b.rank || a.number - b.number)
    .map(({ id }) => ({ problem_id: id, based_on: basis.get(id) ?? [] }));
}
