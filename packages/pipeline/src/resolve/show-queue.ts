import { compareText, problemPath, SITE_ORIGIN } from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { type MatchAnswer, saveAnswer } from './curation.ts';

const BODY_LINES = 8;

/** The review queue for a terminal: each entry beside the statement it may be about. */
export async function showQueue(store: RecordStore): Promise<string> {
  const queued = (await store.read('match_decisions')).filter((row) => row.state === 'queued');
  if (queued.length === 0) return 'Nothing is waiting for an answer.';
  const records = new Map((await store.read('source_records')).map((row) => [row.id, row]));
  const titles = new Map(
    (await store.read('source_record_versions')).map((row) => [row.source_record_id, row.title]),
  );
  const statements = new Map((await store.read('statements')).map((row) => [row.id, row]));
  const problems = new Map((await store.read('problems')).map((row) => [row.id, row]));
  // The newest wording comes last, so it is the one that stays.
  const versions = (await store.read('statement_versions')).toSorted((a, b) =>
    compareText(a.created_at, b.created_at),
  );
  const bodies = new Map(versions.map((row) => [row.statement_id, row.body]));
  const items = queued.map((row) => {
    const problem = problems.get(statements.get(row.right_ref)?.problem_id ?? '');
    const body = (bodies.get(row.right_ref) ?? '').split('\n').slice(0, BODY_LINES);
    return [
      `${row.id}  score ${row.score}  ${JSON.stringify(row.signals_json.signals)}`,
      `  entry      ${titles.get(row.left_ref) ?? row.left_ref}`,
      `             ${records.get(row.left_ref)?.url ?? ''}`,
      `  statement  ${row.right_ref} of ${problem?.title ?? 'an unknown problem'}`,
      `             ${problem ? SITE_ORIGIN + problemPath(problem) : ''}`,
      ...body.map((line) => `             ${line}`),
    ].join('\n');
  });
  return [
    ...items,
    `${queued.length} waiting. Answer with: pnpm queue <id> same|variant|different`,
  ].join('\n\n');
}

export function isAnswer(text: string | undefined): text is MatchAnswer['answer'] {
  return text === 'same' || text === 'variant' || text === 'different';
}

/** Saves an answer in the curation folder. It takes effect when that is merged. */
export async function answerQueue(
  store: RecordStore,
  repoRoot: string,
  id: string,
  answer: MatchAnswer['answer'],
  now = new Date(),
): Promise<MatchAnswer> {
  const row = (await store.read('match_decisions')).find((each) => each.id === id);
  if (row?.state !== 'queued') throw new Error(`${id} is not waiting for an answer`);
  const given: MatchAnswer = {
    record: row.left_ref,
    statement: row.right_ref,
    answer,
    on: now.toISOString().slice(0, 10),
  };
  await saveAnswer(repoRoot, given);
  return given;
}
