import {
  type ComputerCheck,
  type Dataset,
  isFiniteCase,
  isOpenRule,
  medicalProblems,
  parseId,
  shortHash,
} from '@whatssettled/core';
import { Batches, MISSING } from '../batches.ts';
import type { BatchModel, ModelReply, ModelRequest, ModelSettings } from '../model.ts';
import { type Charge, worstCost } from '../money.ts';
import type { QuestionReader } from '../questions/writer.ts';
import { QuestionWriter } from '../questions/writer.ts';
import { ReferenceUnavailable } from '../references.ts';
import { CurrentVersions } from '../versions.ts';
import {
  CHECKABLE_PROMPT,
  CHECKABLE_PROMPT_VERSION,
  type CheckableAnswer,
  checkableSchema,
  SCREEN_PROMPT,
  screenSchema,
} from './schema.ts';
import type { CheckableItem, CheckableState } from './state.ts';

const SCREENER: ModelSettings = {
  model: 'claude-haiku-5-5',
  effort: 'low',
  maxOutputTokens: 2_000,
};
export const JUDGE: ModelSettings = {
  model: 'claude-opus-5-6',
  effort: 'low',
  maxOutputTokens: 4_000,
};
/** One in so many of the problems that the first reader turns away is judged all the same. */
const AUDIT_ONE_IN = 25;
const ROUND = 'checkable';

export interface CheckableWork {
  readonly data: Dataset;
  readonly state: CheckableState;
  readonly reader: QuestionReader;
  readonly model: BatchModel;
  /** Writes answers and state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly otherCharges?: () => readonly Charge[];
  /** At most so many problems in this run. */
  readonly limit?: number;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
}

/**
 * Finds open problems of mathematics that a computer could settle. A cheap reader turns away
 * the plain cases, and two careful ones have to agree on the rest. Works like `Explainer`:
 * each call to `advance` takes every step that can be taken now.
 */
export class CheckableSorter {
  readonly #work: CheckableWork;
  readonly #versions: CurrentVersions;
  readonly #batches: Batches;
  /** Knows how to describe a problem to a model. It writes nothing here. */
  readonly #describer: QuestionWriter;
  readonly #chosen: ReadonlySet<string>;
  readonly #unavailable = new Set<string>();

  constructor(work: CheckableWork) {
    this.#work = work;
    this.#versions = new CurrentVersions(work.data);
    this.#batches = new Batches({ ...work, batches: work.state.batches });
    this.#describer = new QuestionWriter({
      ...work,
      state: { batches: [], items: [], dropped: [] },
      save: async () => {},
    });
    this.#chosen = new Set(this.candidates().slice(0, work.limit));
  }

  #log(line: string): void {
    this.#work.log?.(line);
  }

  /** Open problems of mathematics that nobody has sorted yet, oldest first. */
  candidates(): string[] {
    const { data, state } = this.#work;
    const { basis } = this.#describer;
    const rules = new Map(data.statement_status.map((row) => [row.statement_id, row]));
    const open = new Set(
      data.statements
        .filter(({ id, role }) => role === 'main' && isOpenRule(rules.get(id)?.headline_rule ?? ''))
        .map((row) => row.problem_id),
    );
    const mathematics = new Set(
      data.problem_fields
        .filter(({ field_id }) => field_id.split('/')[0] === 'mathematics')
        .map((row) => row.problem_id),
    );
    const medical = medicalProblems(data);
    const byRule = this.#byRule();
    const sorted = new Set([
      ...state.items.map((item) => item.problem_id),
      ...state.no
        .filter((entry) => entry.based_on.every((id) => this.#versions.isCurrent(id)))
        .map((entry) => entry.problem_id),
      ...data.computer_checks
        .filter((row) => row.based_on_json.every((id) => this.#versions.isCurrent(id)))
        .map((row) => row.problem_id),
    ]);
    return data.problems
      .filter(
        ({ id, lifecycle }) =>
          lifecycle === 'active' &&
          open.has(id) &&
          mathematics.has(id) &&
          basis.has(id) &&
          !medical.has(id) &&
          !byRule.has(id) &&
          !sorted.has(id),
      )
      .map(({ id }) => id)
      .sort((a, b) => (parseId('problem', a) ?? 0) - (parseId('problem', b) ?? 0));
  }

  /** Those that the site lists by rule: a question in Lean, or a test case. */
  #byRule(): ReadonlySet<string> {
    const { data } = this.#work;
    const problemOf = new Map(data.statements.map((row) => [row.id, row.problem_id]));
    return new Set(
      data.statement_versions.flatMap(({ id, kind, source_record_version_id, statement_id }) => {
        if (!this.#versions.isCurrent(id)) return [];
        const record = this.#versions.recordVersions.get(source_record_version_id ?? '');
        const listed =
          isFiniteCase(source_record_version_id) ||
          (kind === 'formal' && record?.fields_json.question !== 'value');
        return listed ? (problemOf.get(statement_id) ?? []) : [];
      }),
    );
  }

  /** Returns true while a batch is running, so that calling again later will help. */
  async advance(): Promise<boolean> {
    const { data, state, save } = this.#work;
    const current = (ids: readonly string[]) => ids.every((id) => this.#versions.isCurrent(id));
    this.#batches.forgetLost();
    for (const row of data.computer_checks) {
      if (!current(row.based_on_json)) row.state = 'out_of_date';
    }
    state.items = state.items.filter((item) => current(item.based_on));
    await this.#batches.collect((batchId, replies) => {
      for (const item of state.items.filter((each) => each.batch_id === batchId)) {
        item.batch_id = null;
        this.#receive(item, replies.get(requestId(item)) ?? MISSING);
      }
    });
    const known = new Set(this.candidates());
    for (const problem_id of [...this.#chosen].filter((id) => known.has(id))) {
      state.items.push({
        problem_id,
        based_on: [...(this.#describer.basis.get(problem_id) ?? [])],
        prompt_version: CHECKABLE_PROMPT_VERSION,
        stage: 'screen',
        audit: false,
        retried: false,
        batch_id: null,
        answer: null,
      });
    }
    await save();
    await this.#submit();
    return this.#batches.running;
  }

  #receive(item: CheckableItem, reply: ModelReply): void {
    if (item.stage === 'screen') {
      const screen = screenSchema.safeParse(reply.json);
      if (!screen.success) this.#noAnswer(item, reply);
      else if (screen.data.possible) this.#next(item, 'judge');
      else if (isAudited(item.problem_id)) {
        item.audit = true;
        this.#next(item, 'judge');
      } else this.#no(item, 'screen');
      return;
    }
    const answer = checkableSchema.safeParse(reply.json);
    if (!answer.success) this.#noAnswer(item, reply);
    else if (answer.data.verdict === 'neither' || answer.data.verdict === 'unclear') {
      this.#no(item, `${item.stage}: ${answer.data.verdict}`);
    } else if (item.stage === 'judge') {
      item.answer = answer.data;
      this.#next(item, 'judge-again');
    } else this.#yes(item, item.answer ?? answer.data, answer.data);
  }

  #next(item: CheckableItem, stage: CheckableItem['stage']): void {
    Object.assign(item, { stage, retried: false });
  }

  /** One more try for a reply that never came. */
  #noAnswer(item: CheckableItem, reply: ModelReply): void {
    if (item.retried) this.#no(item, `${item.stage}: ${reply.reason ?? 'the wrong shape'}`);
    else item.retried = true;
  }

  #finish(item: CheckableItem): void {
    const { state } = this.#work;
    state.items = state.items.filter((each) => each !== item);
    state.no = state.no.filter((each) => each.problem_id !== item.problem_id);
  }

  #no(item: CheckableItem, by: string): void {
    this.#finish(item);
    const { problem_id, based_on, prompt_version, audit } = item;
    this.#work.state.no.push({ problem_id, based_on, prompt_version, by, audit });
  }

  /** Both said yes. Where they differ in kind, the weaker claim counts. */
  #yes(item: CheckableItem, first: CheckableAnswer, second: CheckableAnswer): void {
    this.#finish(item);
    const kind =
      first.verdict === 'calculation' && second.verdict === 'calculation'
        ? 'calculation'
        : 'example';
    const row: ComputerCheck = {
      problem_id: item.problem_id,
      kind,
      object: (kind === second.verdict ? second : first).object.trim(),
      based_on_json: item.based_on,
      state: 'ai_checked',
      model: JUDGE.model,
      prompt_version: item.prompt_version,
      created_at: (this.#work.now?.() ?? new Date()).toISOString(),
    };
    const { data } = this.#work;
    data.computer_checks = data.computer_checks.filter(
      (each) => each.problem_id !== item.problem_id,
    );
    data.computer_checks.push(row);
    if (item.audit) this.#log(`${item.problem_id}: the first reader was wrong to turn it away.`);
  }

  async #requestFor(item: CheckableItem): Promise<ModelRequest | null> {
    if (this.#unavailable.has(item.problem_id)) return null;
    let description: string | null;
    try {
      description = await this.#describer.describe(item.problem_id);
    } catch (error) {
      if (!(error instanceof ReferenceUnavailable)) throw error;
      this.#unavailable.add(item.problem_id);
      this.#log(`${item.problem_id} waits for the next run. ${error.message}.`);
      return null;
    }
    if (description === null) {
      this.#no(item, 'there is no text to read');
      return null;
    }
    const screening = item.stage === 'screen';
    return {
      id: requestId(item),
      stage: screening ? 'checkable-screen' : 'checkable',
      settings: screening ? SCREENER : JUDGE,
      system: screening ? SCREEN_PROMPT : CHECKABLE_PROMPT,
      user: description,
    };
  }

  async #submit(): Promise<void> {
    const order = ['judge-again', 'judge', 'screen'];
    const waiting = this.#work.state.items
      .filter((item) => item.batch_id === null)
      .sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage));
    const requests: ModelRequest[] = [];
    const sent: CheckableItem[] = [];
    let reserved = 0;
    for (const item of waiting) {
      const request = await this.#requestFor(item);
      if (!request) continue;
      const { model, maxOutputTokens } = request.settings ?? JUDGE;
      const cost = worstCost(request.system + request.user, model, maxOutputTokens);
      if (!this.#batches.hasRoomFor(reserved + cost, ROUND)) break;
      reserved += cost;
      requests.push(request);
      sent.push(item);
    }
    const onSent = (batchId: string) => {
      for (const item of sent) item.batch_id = batchId;
    };
    await this.#batches.send(requests, reserved, onSent, ROUND);
  }
}

/** The same problems every time, so that a second run tests nothing twice. */
function isAudited(problemId: string): boolean {
  return Number.parseInt(shortHash(problemId).slice(0, 6), 16) % AUDIT_ONE_IN === 0;
}

function requestId({ problem_id, stage }: CheckableItem): string {
  return `${problem_id}-${stage}`;
}
