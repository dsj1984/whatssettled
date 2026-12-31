import {
  type Dataset,
  type Explanation,
  medicalProblems,
  VOLUNTEER_HEALTH_VERSION,
  VOLUNTEER_PROMPT_VERSION,
  type VolunteerDraft,
} from '@whatssettled/core';
import { lintDraft, lintHealth, withoutLine } from '../lint.ts';
import { type DraftKind, HELD, kindsOf } from './held.ts';
import { Wordings } from './wording.ts';

/**
 * Adds the drafts that passed to the explanations. The portal checked each of them before, but it
 * is another machine that takes in what strangers send, so the rules are checked again.
 */
export function takeIn(
  data: Dataset,
  drafts: readonly VolunteerDraft[],
  /** Problems that a paid job is at work on. */
  busy: ReadonlySet<string> = new Set(),
  log: (line: string) => void = () => {},
  held: readonly DraftKind[] = HELD,
): Explanation[] {
  const wordings = new Wordings(data);
  const medical = medicalProblems(data);
  const kindOf = kindsOf(data);
  const active = new Set(
    data.problems.flatMap(({ id, lifecycle }) => (lifecycle === 'active' ? [id] : [])),
  );
  const earlier = new Map<string, Explanation[]>();
  for (const row of data.explanations) {
    if (row.language !== 'en') continue;
    earlier.set(row.problem_id, [...(earlier.get(row.problem_id) ?? []), row]);
  }

  // The question that the page shows now passed a check of its own, so it stays. Pages about
  // health show none.
  const lines = new Map(
    data.questions.flatMap(({ problem_id, language, state, text }) =>
      language === 'en' && state === 'ai_checked' && !medical.has(problem_id)
        ? [[problem_id, text] as const]
        : [],
    ),
  );

  const refusalOf = (draft: VolunteerDraft): string | null => {
    const { problem, based_on, body, citations } = draft;
    if (!active.has(problem)) return 'the problem takes no such text';
    if (busy.has(problem)) return 'a text is being written';
    const kind = kindOf(draft);
    if (held.includes(kind)) return `nobody has read a sample of the kind "${kind}" yet`;
    // A withdrawn text stays withdrawn until someone decides otherwise.
    const rows = earlier.get(problem) ?? [];
    if (rows.some(({ state }) => state !== 'out_of_date')) return 'it has a text, or had one';
    if (wordings.basedOn(problem).join(' ') !== based_on.join(' ')) return 'the wording changed';
    const parts = wordings.of(problem)?.parts;
    if (!parts) return 'there is nothing to explain';
    const entries = citations.map(({ id }) => ({
      id,
      kind: id === 'question' ? ('question' as const) : ('reference' as const),
    }));
    const checked = lines.has(problem) ? withoutLine(body) : body;
    const faults = lintDraft(checked, entries, parts, body.exact_statement !== undefined);
    if (medical.has(problem)) faults.push(...lintHealth(body));
    return faults[0] ?? null;
  };

  const added: Explanation[] = [];
  for (const draft of drafts) {
    const refusal = refusalOf(draft);
    if (refusal) {
      log(`${draft.problem} not taken: ${refusal}`);
      continue;
    }
    const rows = earlier.get(draft.problem) ?? [];
    const version = Math.max(0, ...rows.map((row) => row.version)) + 1;
    const { one_line } = draft.body;
    const text = lines.get(draft.problem) ?? one_line.text;
    const row: Explanation = {
      id: `${draft.problem}.en.v${version}`,
      problem_id: draft.problem,
      language: 'en',
      version,
      body_json: { ...draft.body, one_line: { ...one_line, text } },
      citations_json: draft.citations,
      based_on_json: draft.based_on,
      state: 'ai_checked',
      model: draft.company,
      prompt_version: medical.has(draft.problem)
        ? VOLUNTEER_HEALTH_VERSION
        : VOLUNTEER_PROMPT_VERSION,
      reviewer_id: null,
      created_at: draft.decided_at,
    };
    data.explanations.push(row);
    earlier.set(draft.problem, [...rows, row]);
    added.push(row);
  }
  return added;
}
