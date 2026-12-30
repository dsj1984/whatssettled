import type { Dataset, Statement } from '@whatssettled/core';
import { refutedIn } from '../negation.ts';
import { namedParts, type PackPart, partsOf, shorten, textOf, wordingOf } from '../pack.ts';
import { CurrentVersions } from '../versions.ts';

/** The agent can open the source itself for the rest. */
const MOST_CHARACTERS = 5000;

/** What a volunteer's agent gets to explain. */
export interface ExplainWording {
  readonly based_on: string[];
  readonly parts: string[];
  readonly wording: string;
  readonly source: { readonly name: string; readonly url: string };
}

type Data = Pick<
  Dataset,
  | 'statements'
  | 'statement_versions'
  | 'source_records'
  | 'source_record_versions'
  | 'sources'
  | 'positions'
>;

/** Finds what a text about a problem has to explain. Made once, because the tables are long. */
export class Wordings {
  readonly #versions: CurrentVersions;
  readonly #statements = new Map<string, Statement[]>();
  readonly #records: ReadonlyMap<string, Data['source_records'][number]>;
  readonly #sources: ReadonlyMap<string, string>;
  readonly #refuted: ReadonlySet<string>;

  constructor(data: Data) {
    this.#versions = new CurrentVersions(data);
    for (const row of data.statements) {
      const list = this.#statements.get(row.problem_id);
      if (list) list.push(row);
      else this.#statements.set(row.problem_id, [row]);
    }
    this.#records = new Map(data.source_records.map((row) => [row.id, row]));
    this.#sources = new Map(data.sources.map((row) => [row.id, row.name]));
    this.#refuted = refutedIn(data);
  }

  /** The wordings that a text about this problem has to be based on now. */
  basedOn(problem: string): string[] {
    return this.#partsOf(problem).map(({ version }) => version.id);
  }

  /** Null for a problem that has no statement, or none that an agent can go and read. */
  of(problem: string): ExplainWording | null {
    const parts = this.#partsOf(problem);
    const [first] = parts;
    const wording = wordingOf(parts);
    // The exact question of a posed one is only on a page that agents are told to stay away from.
    if (!first || wording === 'posed') return null;
    const seen = this.#versions.recordVersions.get(first.version.source_record_version_id ?? '');
    const record = this.#records.get(seen?.source_record_id ?? '');
    if (!record) return null;
    const ids = parts.map(({ statement }) => statement.id);
    return {
      based_on: parts.map(({ version }) => version.id),
      parts: [...namedParts(ids, wording)],
      wording: shorten(
        parts.map((part) => textOf(part, this.#refuted)).join('\n\n'),
        MOST_CHARACTERS,
      ),
      source: { name: this.#sources.get(record.source_id) ?? record.source_id, url: record.url },
    };
  }

  #partsOf(problem: string): PackPart[] {
    return partsOf(problem, { statements: this.#statements.get(problem) ?? [] }, this.#versions);
  }
}
