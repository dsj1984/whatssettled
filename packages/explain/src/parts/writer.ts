import {
  compareText,
  type Dataset,
  medicalProblems,
  namesake,
  type Statement,
  type StatementVersion,
  shortHash,
} from '@whatssettled/core';
import { Batches, MISSING } from '../batches.ts';
import type { Notice } from '../limits.ts';
import { lintPart } from '../lint.ts';
import type { BatchModel, ModelReply, ModelRequest, ModelSettings } from '../model.ts';
import { type Charge, TYPICAL_USD, worstCost } from '../money.ts';
import { meaningOfNot, refutedIn } from '../negation.ts';
import { excerpt, headOf, textOf } from '../questions/wording.ts';
import { type ReferenceReader, ReferenceUnavailable } from '../references.ts';
import { CurrentVersions } from '../versions.ts';
import {
  PART_CHECK_PROMPT,
  PART_PROMPT,
  PART_PROMPT_VERSION,
  partCheckSchema,
  partDraftSchema,
} from './schema.ts';
import type { PartItem, PartState, PartWork } from './state.ts';

const ROUND = 'parts';
const MAX_ATTEMPTS = 3;
/** Asked about together, so that the file is read once and the sentences differ. */
const MAX_TOGETHER = 8;
const FILE_CHARS = 14_000;
const WRITER: ModelSettings = { model: 'claude-opus-5-6', effort: 'low', maxOutputTokens: 6_000 };

export interface PartWriterWork {
  readonly data: Dataset;
  readonly state: PartState;
  readonly reader: Pick<ReferenceReader, 'readSourceFile'>;
  readonly model: BatchModel;
  /** Writes sentences and state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly otherCharges?: () => readonly Charge[];
  /** At most so many new problems in this run. */
  readonly limit?: number;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
}

interface Part {
  readonly statement: Statement;
  readonly version: StatementVersion;
}

/**
 * Writes one plain sentence for each part of a problem that only has a name from code.
 * One request writes and another checks, for a few parts at a time. A part that fails goes on
 * alone, and the others are published.
 */
export class PartWriter {
  readonly #work: PartWriterWork;
  readonly #versions: CurrentVersions;
  readonly #batches: Batches;
  readonly #statements: ReadonlyMap<string, Statement>;
  readonly #refuted: ReadonlySet<string>;
  readonly #chosen: ReadonlySet<string>;
  /** Problems whose file did not answer. Left for the next run. */
  readonly #unavailable = new Set<string>();

  constructor(work: PartWriterWork) {
    this.#work = work;
    this.#versions = new CurrentVersions(work.data);
    this.#batches = new Batches({ ...work, batches: work.state.batches });
    this.#statements = new Map(work.data.statements.map((row) => [row.id, row]));
    this.#refuted = refutedIn(work.data);
    this.#chosen = new Set([...this.candidates().keys()].slice(0, work.limit));
  }

  /** Limits that hold work back, and keys that failed. */
  get notices(): Notice[] {
    return this.#batches.notices;
  }

  /**
   * The parts that need a sentence, by problem. Problems with an explanation come first,
   * because those are the best known, and then those with a question.
   * Otherwise the order is random, and always the same, so that a small first run is a fair sample.
   */
  candidates(): Map<string, Part[]> {
    const { data, state } = this.#work;
    const explained = new Set<string>();
    const have = new Set<string>();
    for (const row of data.explanations) {
      if (row.language !== 'en' || !['ai_checked', 'human_reviewed'].includes(row.state)) continue;
      explained.add(row.problem_id);
      for (const { statement_id } of row.body_json.parts) have.add(statement_id);
    }
    for (const row of data.part_sentences) {
      if (row.state !== 'out_of_date') have.add(row.statement_id);
    }
    for (const { parts } of state.items) for (const each of parts) have.add(each.statement_id);
    for (const row of state.dropped) {
      const same = row.prompt_version === PART_PROMPT_VERSION;
      if (same && this.#versions.isCurrent(row.based_on)) have.add(row.statement_id);
    }
    const asked = new Set(data.questions.map((row) => row.problem_id));
    const rank = (id: string) => (explained.has(id) ? 0 : asked.has(id) ? 1 : 2);
    const active = data.statements.filter((row) => row.lifecycle === 'active');
    const byProblem = grouped(active, (row) => row.problem_id);
    const medical = medicalProblems(data);
    return new Map(
      data.problems
        // On a page that a person arranged, a person also named the parts.
        .filter((row) => row.lifecycle === 'active' && row.featured_rank === null)
        .filter((row) => !medical.has(row.id) && (byProblem.get(row.id)?.length ?? 0) > 1)
        .sort((a, b) => rank(a.id) - rank(b.id) || compareText(shortHash(a.id), shortHash(b.id)))
        .map(({ id, title }): [string, Part[]] => {
          const all = byProblem.get(id) ?? [];
          const leads = all.filter((row) => row.role === 'main');
          // The part that the page is about keeps its name, and the page's question is about it.
          const main = leads.length === 1 ? leads[0] : namesake(title, leads);
          return [
            id,
            all.flatMap((statement) => {
              const version = this.#versions.of(statement.id);
              const isWanted = statement !== main && !have.has(statement.id);
              return version && isWanted ? [{ statement, version }] : [];
            }),
          ];
        })
        .filter(([, parts]) => parts.length > 0),
    );
  }

  /** Returns true while a batch is running, so that calling again later will help. */
  async advance(): Promise<boolean> {
    const { data, state, save } = this.#work;
    this.#batches.forgetLost();
    const isCurrent = (id: string) => this.#versions.isCurrent(id);
    for (const row of data.part_sentences) {
      if (row.state === 'ai_checked' && !row.based_on_json.every(isCurrent)) {
        row.state = 'out_of_date';
      }
    }
    await this.#batches.collect((batchId, replies) => {
      for (const item of state.items.filter((each) => each.batch_id === batchId)) {
        item.batch_id = null;
        this.#receive(item, replies.get(requestId(item)) ?? MISSING);
      }
    });
    state.items = state.items.filter(
      (item) => item.batch_id !== null || item.parts.every((each) => isCurrent(each.based_on)),
    );
    for (const [problem_id, parts] of this.candidates()) {
      if (!this.#chosen.has(problem_id)) continue;
      for (const together of inGroups(parts)) {
        this.#add(problem_id, 'part', 1, together.map(toWork));
      }
    }
    await save();
    await this.#submit();
    return this.#batches.running;
  }

  #add(problem_id: string, stage: PartItem['stage'], attempt: number, parts: PartWork[]): void {
    if (parts.length === 0) return;
    this.#work.state.items.push({
      problem_id,
      parts,
      prompt_version: PART_PROMPT_VERSION,
      stage,
      attempt,
      retried: false,
      batch_id: null,
    });
  }

  #receive(item: PartItem, reply: ModelReply): void {
    if (item.stage === 'part') {
      const draft = partDraftSchema.safeParse(reply.json);
      if (!draft.success) {
        this.#noAnswer(item, reply);
        return;
      }
      const texts = new Map(draft.data.parts.map((each) => [each.statement_id, each.text.trim()]));
      this.#split(item, (part) => {
        const text = texts.get(part.statement_id);
        if (text === '') return 'drop';
        part.draft = text ?? null;
        return text === undefined ? ['There was no sentence for this part.'] : lintPart(text);
      });
      return;
    }
    const check = partCheckSchema.safeParse(reply.json);
    if (!check.success) {
      this.#noAnswer(item, reply);
      return;
    }
    const { issues } = check.data;
    this.#split(item, (part) =>
      issues
        .filter((issue) => issue.statement_id === part.statement_id)
        .map(({ type, reason }) => `${type}: ${reason}`),
    );
  }

  /** Good parts take the next step, and the others are written again without them. */
  #split(item: PartItem, judge: (part: PartWork) => string[] | 'drop'): void {
    const { state } = this.#work;
    state.items = state.items.filter((each) => each !== item);
    const good: PartWork[] = [];
    const bad: PartWork[] = [];
    for (const part of item.parts) {
      const issues = judge(part);
      if (issues === 'drop') this.#drop(item, part, ['the statement does not say enough']);
      else if (issues.length === 0) good.push({ ...part, issues: [] });
      else if (item.attempt >= MAX_ATTEMPTS) this.#drop(item, part, issues);
      else bad.push({ ...part, issues });
    }
    if (item.stage === 'part') this.#add(item.problem_id, 'part-check', item.attempt, good);
    else for (const part of good) this.#publish(item, part);
    this.#add(item.problem_id, 'part', item.attempt + 1, bad);
  }

  /** One more try for a reply that never came. */
  #noAnswer(item: PartItem, reply: ModelReply): void {
    if (!item.retried) {
      item.retried = true;
      return;
    }
    const { state } = this.#work;
    state.items = state.items.filter((each) => each !== item);
    for (const part of item.parts) this.#drop(item, part, [reply.reason ?? 'the wrong shape']);
  }

  #drop({ prompt_version }: PartItem, part: PartWork, reasons: string[]): void {
    const { state, log } = this.#work;
    const { statement_id, based_on } = part;
    state.dropped = state.dropped.filter((each) => each.statement_id !== statement_id);
    state.dropped.push({ statement_id, based_on, prompt_version, reasons });
    log?.(`${statement_id} gets no sentence: ${reasons.join(' | ')}`);
  }

  #publish({ prompt_version }: PartItem, { statement_id, based_on, draft }: PartWork): void {
    const { data, state, now } = this.#work;
    state.dropped = state.dropped.filter((each) => each.statement_id !== statement_id);
    data.part_sentences = data.part_sentences.filter((row) => row.statement_id !== statement_id);
    data.part_sentences.push({
      statement_id,
      text: draft ?? '',
      based_on_json: [based_on],
      state: 'ai_checked',
      model: WRITER.model,
      prompt_version,
      created_at: (now?.() ?? new Date()).toISOString(),
    });
  }

  /** What the model reads about these parts. Null when the file cannot be read today. */
  async #describe({ problem_id, parts }: PartItem): Promise<string | null> {
    const { data, reader, log } = this.#work;
    const problem = data.problems.find((row) => row.id === problem_id);
    if (!problem) throw new Error(`${problem_id} is not a problem`);
    const wordings = parts.flatMap(({ statement_id }) => {
      const statement = this.#statements.get(statement_id);
      const version = this.#versions.of(statement_id);
      if (!statement || !version) return [];
      return [{ statement, version, not: meaningOfNot(statement, version, this.#refuted) }];
    });
    const { url, commit } = wordings[0]?.version.context_json ?? {};
    let file: string | null = null;
    try {
      if (typeof url === 'string') {
        file = await reader.readSourceFile(url, typeof commit === 'string' ? commit : null);
      }
    } catch (error) {
      if (!(error instanceof ReferenceUnavailable)) throw error;
      this.#unavailable.add(problem_id);
      log?.(`${problem_id} waits for the next run. ${error.message}.`);
      return null;
    }
    // Most of the room goes to what stands above the last part, such as the definitions.
    const line = Math.max(...wordings.map(({ version }) => lineOf(version)));
    const question =
      data.explanations.findLast((row) => row.problem_id === problem_id && row.state !== 'draft')
        ?.body_json.one_line.text ??
      data.questions.find((row) => row.problem_id === problem_id)?.text;
    const fields = data.problem_fields
      .filter((row) => row.problem_id === problem_id)
      .flatMap((row) => data.fields.find((field) => field.id === row.field_id)?.name ?? []);
    const aliases = data.aliases
      .filter((row) => row.problem_id === problem_id)
      .map((row) => row.alias);
    return [
      ...headOf(problem, { aliases, fields }),
      ...(question ? [`Question on the page: ${question}`] : []),
      `<parts>\n${wordings
        .map((each) => `<part id="${each.statement.id}">\n${textOf(each)}\n</part>`)
        .join('\n\n')}\n</parts>`,
      ...(file ? [`<file>\n${excerpt(file, line, FILE_CHARS)}\n</file>`] : []),
    ].join('\n\n');
  }

  async #requestFor(item: PartItem): Promise<ModelRequest | null> {
    if (this.#unavailable.has(item.problem_id)) return null;
    const about = await this.#describe(item);
    if (about === null) return null;
    const checking = item.stage === 'part-check';
    const drafts = item.parts
      .filter(({ draft }) => draft !== null)
      .map(({ statement_id, draft }) => `<sentence id="${statement_id}">${draft}</sentence>`);
    const issues = item.parts.flatMap((part) =>
      part.issues.map((issue) => `- ${part.statement_id}: ${issue}`),
    );
    return {
      id: requestId(item),
      stage: item.stage,
      settings: WRITER,
      system: checking ? PART_CHECK_PROMPT : PART_PROMPT,
      user: [
        about,
        ...(drafts.length > 0 ? [drafts.join('\n')] : []),
        ...(issues.length > 0
          ? [`These earlier sentences had problems:\n${issues.join('\n')}`]
          : []),
        checking ? 'Check the sentences.' : 'Write one sentence for each part.',
      ].join('\n\n'),
    };
  }

  async #submit(): Promise<void> {
    const place = (item: PartItem) => item.attempt * 2 + (item.stage === 'part-check' ? 1 : 0);
    // Finish what is started before starting more.
    const waiting = this.#work.state.items
      .filter((item) => item.batch_id === null)
      .sort((a, b) => place(b) - place(a));
    const requests: ModelRequest[] = [];
    const sent: PartItem[] = [];
    let reserved = 0;
    for (const item of waiting) {
      const request = await this.#requestFor(item);
      if (!request) continue;
      const cost = worstCost(request.system + request.user, WRITER.model, WRITER.maxOutputTokens);
      if (!this.#batches.hasRoomFor(reserved + cost, ROUND)) {
        this.#batches.hold(waiting.length - requests.length, TYPICAL_USD.parts);
        break;
      }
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

/** The groups never share a part, so the first one tells them apart. */
function requestId({ problem_id, parts, stage, attempt }: PartItem): string {
  return `${problem_id}-${parts[0]?.statement_id}-${stage}-${attempt}`;
}

function toWork({ statement, version }: Part): PartWork {
  return { statement_id: statement.id, based_on: version.id, draft: null, issues: [] };
}

function lineOf({ context_json: { line } }: StatementVersion): number {
  return typeof line === 'number' ? line : 0;
}

function grouped<T>(rows: readonly T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(keyOf(row));
    if (group) group.push(row);
    else groups.set(keyOf(row), [row]);
  }
  return groups;
}

/** Parts from the same file, in the order they stand there, a few at a time. */
function inGroups(parts: readonly Part[]): Part[][] {
  const byFile = grouped(parts, ({ version }) => String(version.context_json.url));
  return [...byFile.values()].flatMap((list) => {
    const sorted = list.toSorted(
      (a, b) =>
        lineOf(a.version) - lineOf(b.version) || compareText(a.statement.id, b.statement.id),
    );
    const count = Math.ceil(sorted.length / MAX_TOGETHER);
    return Array.from({ length: count }, (_, index) =>
      sorted.slice(index * MAX_TOGETHER, (index + 1) * MAX_TOGETHER),
    );
  });
}
