import type { Dataset } from '@whatssettled/core';
import type { BatchModel, ModelSettings } from '../model.ts';
import { type Charge, type ModelName, PRICES } from '../money.ts';
import type { ReferenceReader } from '../references.ts';
import type { BatchRecord } from '../state.ts';
import type { QuestionCandidate } from './select.ts';
import { emptyQuestionState, type QuestionState } from './state.ts';
import { QuestionWriter, WRITER } from './writer.ts';

export interface TrialWork {
  readonly data: Dataset;
  readonly reader: Pick<ReferenceReader, 'readSourceFile'>;
  readonly model: BatchModel;
  readonly problems: readonly QuestionCandidate[];
  readonly writers: readonly ModelSettings[];
  readonly otherCharges: () => readonly Charge[];
  /** Gets every batch of the trial, so that its cost counts even if the run dies. */
  readonly save: (batches: readonly BatchRecord[]) => Promise<void>;
  readonly log?: (line: string) => void;
}

/** Reads a list such as "opus:low,haiku:medium". */
export function parseWriters(text: string): ModelSettings[] {
  return text.split(',').map((each) => {
    const [name, effort = 'low'] = each.split(':');
    const model = (Object.keys(PRICES) as ModelName[]).find((id) => id.split('-')[1] === name);
    if (!model) throw new Error(`There is no model "${name}"`);
    if (effort !== 'low' && effort !== 'medium' && effort !== 'high') {
      throw new Error(`There is no effort "${effort}"`);
    }
    return { ...WRITER, model, effort };
  });
}

/** Problems spread evenly over a list, so that a sample holds old and new, easy and hard. */
export function spread<T>(list: readonly T[], count: number): T[] {
  const size = Math.min(count, list.length);
  return Array.from({ length: size }, (_, i) => list[Math.floor((i * list.length) / size)] as T);
}

/**
 * Lets several models write questions for the same problems, under the same
 * checker, to compare quality and cost. Publishes nothing.
 */
export class Trial {
  readonly #arms: { name: string; data: Dataset; state: QuestionState; writer: QuestionWriter }[];
  readonly #work: TrialWork;

  constructor(work: TrialWork) {
    this.#work = work;
    this.#arms = work.writers.map((settings) => {
      const name = `${settings.model} (${settings.effort})`;
      const state = emptyQuestionState();
      const data = { ...work.data, questions: [] };
      const others = () =>
        this.#arms.filter((arm) => arm.state !== state).flatMap((arm) => arm.state.batches);
      const writer = new QuestionWriter({
        data,
        state,
        reader: work.reader,
        model: work.model,
        writer: settings,
        only: work.problems,
        otherCharges: () => [...work.otherCharges(), ...others()],
        save: () => work.save(this.#arms.flatMap((arm) => arm.state.batches)),
        log: (line) => work.log?.(`${name}: ${line}`),
      });
      return { name, data, state, writer };
    });
  }

  async advance(): Promise<boolean> {
    let running = false;
    for (const { writer } of this.#arms) running = (await writer.advance()) || running;
    return running;
  }

  report(): string {
    const titles = new Map(this.#work.data.problems.map((row) => [row.id, row.title]));
    const summary = this.#arms.map(({ name, data, state }) => {
      const usd = state.batches.reduce((sum, batch) => sum + (batch.settled?.usd ?? 0), 0);
      const written = data.questions.length;
      const each = written > 0 ? (usd / written).toFixed(4) : 'none';
      return `- ${name}: ${written} written, ${state.dropped.length} dropped, ${state.items.length} unfinished, $${usd.toFixed(3)} in all, $${each} each, ${state.batches.length} batches`;
    });
    const lines = this.#work.problems.map(({ problem_id }) => {
      const answers = this.#arms.map(({ name, data, state }) => {
        const text = data.questions.find((row) => row.problem_id === problem_id)?.text;
        const dropped = state.dropped.find((entry) => entry.problem_id === problem_id);
        return `  - ${name}: ${text ?? `(none: ${dropped?.reasons.join(' | ') ?? 'unfinished'})`}`;
      });
      return [`- ${problem_id} ${titles.get(problem_id)}`, ...answers].join('\n');
    });
    return [...summary, '', ...lines].join('\n');
  }
}
