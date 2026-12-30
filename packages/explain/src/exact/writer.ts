import { type Dataset, type Explanation, medicalProblems, parseId } from '@whatssettled/core';
import { Batches, MISSING } from '../batches.ts';
import { copiedFrom } from '../copied.ts';
import type { ExtraReading } from '../extra-reading.ts';
import type { Notice } from '../limits.ts';
import { lintExact } from '../lint.ts';
import type { BatchModel, ModelReply, ModelRequest, ModelSettings } from '../model.ts';
import { type Charge, MODEL, type Round, TYPICAL_USD, worstCost } from '../money.ts';
import { buildPack, type Pack, type PackReader, partsOf, wordingOf } from '../pack.ts';
import { packText } from '../prompts.ts';
import { ReferenceUnavailable } from '../references.ts';
import { checkSchema, isBlocking } from '../schema.ts';
import { CurrentVersions } from '../versions.ts';
import {
  EXACT_CHECK_PROMPT,
  EXACT_PROMPT,
  EXACT_PROMPT_VERSION,
  exactDraftSchema,
} from './schema.ts';
import type { ExactItem, ExactState } from './state.ts';

const ROUND: Round = 'full-details';
const MAX_ATTEMPTS = 3;
const WRITER: ModelSettings = { model: MODEL, effort: 'medium', maxOutputTokens: 10_000 };

/** Lists that give only names, each the name of one mathematical statement. */
const NAMES_OF_STATEMENTS = ['thousand-theorems:', 'solved-conjectures:'];

export interface ExactWriterWork {
  readonly data: Dataset;
  readonly state: ExactState;
  readonly extra: ExtraReading;
  readonly reader: PackReader;
  readonly model: BatchModel;
  /** Writes explanations and state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly otherCharges?: () => readonly Charge[];
  /** At most so many new pages in this run. */
  readonly limit?: number;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
}

/**
 * Adds the full statement to explanations from before the prompts asked for one. The rest of
 * the text stays as it is, and so does its version, because an answer belongs to one version.
 */
export class ExactWriter {
  readonly #work: ExactWriterWork;
  readonly #versions: CurrentVersions;
  readonly #batches: Batches;
  readonly #packs = new Map<string, Pack>();
  /** Those whose sources did not answer. Left for the next run. */
  readonly #unavailable = new Set<string>();
  #begun = false;

  constructor(work: ExactWriterWork) {
    this.#work = work;
    this.#versions = new CurrentVersions(work.data);
    this.#batches = new Batches({ ...work, batches: work.state.batches });
  }

  /** Limits that hold work back, and keys that failed. */
  get notices(): Notice[] {
    return this.#batches.notices;
  }

  /** The explanations whose pages only name the problem or have it as code. */
  candidates(): Explanation[] {
    const { data, state } = this.#work;
    const newest = new Map<string, Explanation>();
    for (const row of data.explanations) {
      const other = newest.get(row.problem_id);
      if (row.language === 'en' && row.version > (other?.version ?? 0)) {
        newest.set(row.problem_id, row);
      }
    }
    const handled = new Set([
      ...state.items.map((item) => item.explanation_id),
      ...state.dropped
        .filter((each) => each.prompt_version === EXACT_PROMPT_VERSION)
        .map((each) => each.explanation_id),
    ]);
    const medical = medicalProblems(data);
    const statements = new Map<string, Dataset['statements']>();
    for (const row of data.statements) {
      const list = statements.get(row.problem_id);
      if (list) list.push(row);
      else statements.set(row.problem_id, [row]);
    }
    const lacksStatement = (id: string) => {
      const parts = partsOf(id, { statements: statements.get(id) ?? [] }, this.#versions);
      const wording = wordingOf(parts);
      if (wording === 'formal') return !parts[0]?.version.context_json.in_words;
      return (
        wording === 'words' &&
        parts.length > 0 &&
        parts.every(
          ({ version }) =>
            version.body === null &&
            NAMES_OF_STATEMENTS.some((list) => version.source_record_version_id?.startsWith(list)),
        )
      );
    };
    return data.problems
      .filter((row) => row.lifecycle === 'active' && !medical.has(row.id))
      .sort(
        (a, b) =>
          (a.featured_rank ?? Number.POSITIVE_INFINITY) -
            (b.featured_rank ?? Number.POSITIVE_INFINITY) || numberOf(a.id) - numberOf(b.id),
      )
      .flatMap(({ id }) => {
        const row = newest.get(id);
        // What a person has read and approved is not changed behind their back.
        if (row?.state !== 'ai_checked' || row.body_json.exact_statement) return [];
        return handled.has(row.id) || !lacksStatement(id) ? [] : [row];
      });
  }

  /** Returns true while a batch is running, so that calling again later will help. */
  async advance(): Promise<boolean> {
    const { state, save, limit } = this.#work;
    this.#batches.forgetLost();
    await this.#batches.collect((batchId, replies) => {
      for (const item of state.items.filter((each) => each.batch_id === batchId)) {
        item.batch_id = null;
        this.#receive(item, replies.get(requestId(item)) ?? MISSING);
      }
    });
    state.items = state.items.filter((item) => item.batch_id !== null || this.#rowOf(item));
    if (!this.#begun) {
      this.#begun = true;
      for (const { id } of this.candidates().slice(0, limit)) {
        state.items.push({
          explanation_id: id,
          prompt_version: EXACT_PROMPT_VERSION,
          stage: 'exact',
          attempt: 1,
          retried: false,
          batch_id: null,
          draft: null,
          issues: [],
          entries: [],
        });
      }
    }
    await save();
    await this.#submit();
    return this.#batches.running;
  }

  /** The text on the page. Undefined once it was replaced, taken down or described old wording. */
  #rowOf({ explanation_id }: ExactItem): Explanation | undefined {
    return this.#work.data.explanations.find(
      (row) =>
        row.id === explanation_id &&
        row.state === 'ai_checked' &&
        row.based_on_json.every((id) => this.#versions.isCurrent(id)),
    );
  }

  #receive(item: ExactItem, reply: ModelReply): void {
    if (item.stage === 'exact') {
      const draft = exactDraftSchema.safeParse(reply.json);
      if (!draft.success) {
        this.#noAnswer(item, reply);
        return;
      }
      item.draft = draft.data.exact_statement;
      Object.assign(item, { stage: 'exact-check', retried: false, issues: [] });
      return;
    }
    const check = checkSchema.safeParse(reply.json);
    if (!check.success) {
      this.#noAnswer(item, reply);
      return;
    }
    const issues = check.data.issues.filter(isBlocking);
    if (issues.length === 0) this.#add(item);
    else
      this.#sendBack(
        item,
        issues.map(({ type, quote, reason }) => `${type}: "${quote}" ${reason}`),
      );
  }

  /** One more try for a reply that never came. */
  #noAnswer(item: ExactItem, reply: ModelReply): void {
    if (item.retried) this.#drop(item, [reply.reason ?? 'the wrong shape']);
    else item.retried = true;
  }

  #sendBack(item: ExactItem, issues: string[]): void {
    if (item.attempt >= MAX_ATTEMPTS) this.#drop(item, issues);
    else {
      const attempt = item.attempt + 1;
      Object.assign(item, { stage: 'exact', attempt, retried: false, issues });
    }
  }

  #drop(item: ExactItem, reasons: string[]): void {
    const { state, log } = this.#work;
    const { explanation_id, prompt_version } = item;
    state.items = state.items.filter((each) => each !== item);
    state.dropped = state.dropped.filter((each) => each.explanation_id !== explanation_id);
    state.dropped.push({ explanation_id, prompt_version, reasons });
    log?.(`${explanation_id} gets no statement: ${reasons.join(' | ')}`);
  }

  #add(item: ExactItem): void {
    const { state, log, now } = this.#work;
    const { explanation_id, prompt_version, draft } = item;
    state.items = state.items.filter((each) => each !== item);
    const row = this.#rowOf(item);
    if (!row || !draft) return;
    // The text was written from an earlier pack, whose ids can stand for other pages.
    const names = new Map<string, string>();
    const citations = [...row.citations_json];
    for (const id of new Set(draft.flatMap(({ cites }) => cites))) {
      const entry = item.entries.find((each) => each.id === id);
      if (!entry) continue;
      const known = citations.find(({ url }) => url === entry.url);
      const name = known?.id ?? (citations.some((each) => each.id === id) ? `exact-${id}` : id);
      names.set(id, name);
      if (!known) citations.push({ id: name, title: entry.title, url: entry.url });
    }
    row.citations_json = citations;
    row.body_json = {
      ...row.body_json,
      exact_statement: draft.map(({ text, cites }) => ({
        text,
        cites: [...new Set(cites.map((id) => names.get(id) ?? id))],
      })),
    };
    state.dropped = state.dropped.filter((each) => each.explanation_id !== explanation_id);
    const at = (now?.() ?? new Date()).toISOString();
    state.added.push({ explanation_id, prompt_version, at });
    log?.(`${explanation_id} has its statement.`);
  }

  async #packFor(item: ExactItem): Promise<Pack | null> {
    const { data, extra, reader, log } = this.#work;
    const id = item.explanation_id;
    const known = this.#packs.get(id);
    if (known || this.#unavailable.has(id)) return known ?? null;
    const row = this.#rowOf(item);
    const problem = data.problems.find((each) => each.id === row?.problem_id);
    if (!problem) return null;
    try {
      const exact = new Set([problem.id]);
      const versions = this.#versions;
      const pack = await buildPack(problem, data, versions, extra, reader, undefined, exact);
      this.#packs.set(id, pack);
      return pack;
    } catch (error) {
      if (!(error instanceof ReferenceUnavailable)) throw error;
      this.#unavailable.add(id);
      log?.(`${id} waits for the next run. ${error.message}.`);
      return null;
    }
  }

  /** What code finds wrong, before a check is paid for. */
  #faultsIn({ draft }: ExactItem, { entries }: Pack): string[] {
    if (!draft) return [];
    const source = entries.filter(({ kind }) => kind === 'brief' || kind === 'reference');
    const texts = source.map(({ text }) => text).join('\n');
    return [
      ...lintExact(draft, entries),
      ...draft
        .flatMap(({ text }) => copiedFrom(texts, text) ?? [])
        .map((run) => `It copies these words from the pack: "${run} ...". Say it your own way.`),
    ];
  }

  #requestFor(item: ExactItem, pack: Pack): ModelRequest {
    const checking = item.stage === 'exact-check';
    const row = this.#rowOf(item);
    const plain = row?.body_json.what_is_asked.map(({ text }) => text).join('\n\n');
    return {
      id: requestId(item),
      stage: item.stage,
      settings: WRITER,
      system: checking ? EXACT_CHECK_PROMPT : EXACT_PROMPT,
      user: [
        packText(pack),
        ...(checking ? [] : [`<on_the_page>\n${plain}\n</on_the_page>`]),
        ...(item.draft ? [`<draft>\n${JSON.stringify(item.draft, null, 2)}\n</draft>`] : []),
        ...(item.issues.length > 0
          ? [`That draft had problems:\n${item.issues.map((each) => `- ${each}`).join('\n')}`]
          : []),
        checking ? 'Check the draft.' : 'Write the exact statement.',
      ].join('\n\n'),
    };
  }

  async #submit(): Promise<void> {
    const place = (item: ExactItem) => item.attempt * 2 + (item.stage === 'exact-check' ? 1 : 0);
    // Finish what is started before starting more.
    const waiting = this.#work.state.items
      .filter((item) => item.batch_id === null)
      .sort((a, b) => place(b) - place(a));
    const requests: ModelRequest[] = [];
    const sent: ExactItem[] = [];
    let reserved = 0;
    for (const item of waiting) {
      const pack = await this.#packFor(item);
      if (!pack) continue;
      if (item.stage === 'exact-check') {
        const faults = this.#faultsIn(item, pack);
        if (faults.length > 0) this.#sendBack(item, faults);
        if (!this.#work.state.items.includes(item)) continue;
      }
      item.entries = pack.entries.map(({ id, title, url }) => ({ id, title, url }));
      const request = this.#requestFor(item, pack);
      const cost = worstCost(request.system + request.user, WRITER.model, WRITER.maxOutputTokens);
      if (!this.#batches.hasRoomFor(reserved + cost, ROUND)) {
        this.#batches.hold(waiting.length - requests.length, TYPICAL_USD.exact);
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

function numberOf(problemId: string): number {
  return parseId('problem', problemId) ?? 0;
}

/** Without the dots of the explanation's id, which the provider does not take. */
function requestId({ explanation_id, stage, attempt }: ExactItem): string {
  return `${explanation_id.replaceAll('.', '-')}-${stage}-${attempt}`;
}
