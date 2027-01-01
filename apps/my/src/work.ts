import { type Answer, envelopeSchema, quoteOf, readAnswer } from './desk/answers.ts';
import type { Refusal, RemoteDesk, TakeAsk, Task } from './desk/desk.ts';
import type { Outcome, QuoteState } from './desk/rules.ts';
import { draftProblems, reviewProblem, withLine } from './drafts.ts';
import { listProblem } from './lists.ts';
import { passageProblem } from './passages.ts';
import { checkQuote } from './quotes.ts';
import { readStatement } from './statements.ts';

export interface Tools {
  desk: RemoteDesk;
  fetch: typeof fetch;
  now: () => number;
  /** Left to Solve, or its stand-in in tests. */
  statements: string;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Tries at jobs that need a text from elsewhere, before only the others are handed out. */
const TRIES = 5;

/** Takes jobs, and reads the texts of proofs from their owner, one at a time and not in a hurry. */
export async function takeJobs(tools: Tools, ask: Omit<TakeAsk, 'now'>) {
  const { desk } = tools;
  let refusal: Refusal | null = null;
  // Another round when none of the jobs could be used. Proofs that cannot be read gather at the
  // front of the line, since the others get done, so after some tries it goes on without proofs.
  let failed = 0;
  while (true) {
    const withProofs = failed < TRIES;
    const kinds = withProofs ? ask.kinds : ask.kinds.filter((kind) => kind !== 'claim');
    const taken = await desk.take({ ...ask, kinds, now: tools.now() });
    if (!taken.ok) {
      refusal = taken.why;
      break;
    }
    const { again = false } = taken;
    const ready: Task[] = [];
    let asked = 0;
    for (const task of taken.tasks) {
      if (task.asks !== 'claim' || task.text || task.job.kind !== 'claim') {
        ready.push(task);
        continue;
      }
      if (asked++ > 0) await pause(1000);
      const statement = await readStatement(tools.fetch, tools.statements, task.job.entry);
      if (statement === 'closed') await desk.close(task.job.id);
      else if (statement === 'later') await desk.postpone(task.job.id);
      else {
        await desk.keepText(ask.user, task.job.id, statement.text);
        ready.push({ ...task, text: statement.text });
      }
    }
    if (ready.length > 0 || taken.tasks.length === 0 || !withProofs)
      return { tasks: ready, refusal, again };
    failed += taken.tasks.length;
  }
  return { tasks: [] as Task[], refusal, again: false };
}

export type Sent =
  | { title: string; ok: true; outcome: Outcome; quote: QuoteState; again?: true }
  | { title: string; ok: false; problem: string };

/** Keeps the answers that can be read and whose quotes hold. The others stay with their sender. */
export async function sendAnswers(
  { desk, fetch, now }: Tools,
  user: string,
  agent: string | null,
  values: readonly unknown[],
): Promise<Sent[]> {
  const held = new Map((await desk.held(user, agent, now())).map((task) => [task.job.id, task]));
  type Checked =
    | { job: string; problem: string }
    | { job: string; before: Outcome }
    | { job: string; model: string | null; answer: Answer; quote: QuoteState };
  const checked = await Promise.all(
    values.slice(0, 10).map(async (value): Promise<Checked> => {
      const envelope = envelopeSchema.safeParse(value);
      if (!envelope.success) return { job: '?', problem: 'The answer does not name its job' };
      const { job, model } = envelope.data;
      const task = held.get(job);
      if (!task) {
        const before = await desk.sentBefore(user, agent, job, now());
        return before
          ? { job, before }
          : { job, problem: 'You do not have this job, or no longer' };
      }
      const read = readAnswer(task.asks, value);
      if (!read.ok) return { job, problem: read.problem };
      if (task.job.kind === 'explain') {
        let { answer } = read;
        let problem: string | null = null;
        if ('result' in answer && answer.result === 'draft') {
          answer = withLine(task.job, answer);
          problem = (await draftProblems(fetch, task.job, answer)).join(' | ');
        } else if (task.draft && 'issues' in answer) {
          problem = reviewProblem(task.job, task.draft, answer);
        }
        if (problem) return { job, problem };
        // Only a draft whose quotes hold gets this far.
        return { job, model: model ?? null, answer, quote: 'none' };
      }
      if (task.job.kind === 'source') {
        const { answer } = read;
        const problem =
          'result' in answer && answer.result === 'list'
            ? await listProblem(fetch, desk, task.job, answer)
            : null;
        return problem ? { job, problem } : { job, model: model ?? null, answer, quote: 'none' };
      }
      if (task.job.kind === 'passage') {
        const { answer } = read;
        const problem =
          'result' in answer && answer.result === 'question'
            ? passageProblem(task.job.paper, answer)
            : null;
        return problem ? { job, problem } : { job, model: model ?? null, answer, quote: 'none' };
      }
      const source = quoteOf(read.answer);
      const quote = source ? await checkQuote(fetch, source.url, source.quote) : 'none';
      if (quote === 'no_page') {
        return { job, problem: `There is no page at ${source?.url}` };
      }
      return { job, model: model ?? null, answer: read.answer, quote };
    }),
  );
  const nameOf = (id: string) => {
    const job = held.get(id)?.job;
    return job?.question ?? job?.title ?? id;
  };
  const sent: Sent[] = [];
  for (const one of checked) {
    const { job } = one;
    const title = nameOf(job);
    if ('problem' in one) {
      sent.push({ title, ok: false, problem: one.problem });
      continue;
    }
    if ('before' in one) {
      sent.push({ title, ok: true, outcome: one.before, quote: 'none', again: true });
      continue;
    }
    const { model, answer, quote } = one;
    const outcome = await desk.answer({ user, job, model, answer, quote, now: now() });
    // Only when the same job is in the list twice.
    if (!outcome)
      sent.push({ title, ok: false, problem: 'You do not have this job, or no longer' });
    else sent.push({ title, ok: true, outcome, quote });
  }
  return sent;
}
