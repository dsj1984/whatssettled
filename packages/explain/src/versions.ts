import { type Dataset, type Row, type StatementVersion, versionNumber } from '@whatssettled/core';

/** Its problems come with a title only, because no license lets us keep the wording. */
const NAMED_ONLY = 'left-to-solve-science:';

/** A question of a list whose own page has the exact wording, for the model to read once. */
export function isPosed(version: StatementVersion): boolean {
  return version.body === null && !!version.source_record_version_id?.startsWith(NAMED_ONLY);
}

type Records = Pick<Dataset, 'statement_versions' | 'source_record_versions'>;

/**
 * The wordings that are in force. A wording is replaced by a later one
 * from the same source record. Another source's wording does not replace it.
 */
export class CurrentVersions {
  readonly #byStatement = new Map<string, StatementVersion[]>();
  readonly #current = new Set<string>();
  readonly #formal = new Set<string>();
  readonly #posed = new Set<string>();
  readonly recordVersions: ReadonlyMap<string, Row<'source_record_versions'>>;

  constructor(data: Records) {
    this.recordVersions = new Map(data.source_record_versions.map((row) => [row.id, row]));
    const newest = new Map<string, StatementVersion>();
    for (const version of data.statement_versions) {
      const record = this.recordVersions.get(version.source_record_version_id ?? '');
      const key = `${version.statement_id} ${version.kind} ${version.language} ${record?.source_record_id ?? ''}`;
      const other = newest.get(key);
      if (!other || versionNumber(version) > versionNumber(other)) newest.set(key, version);
    }
    for (const version of newest.values()) {
      this.#current.add(version.id);
      if (version.kind === 'formal') this.#formal.add(version.id);
      if (isPosed(version)) this.#posed.add(version.id);
      const list = this.#byStatement.get(version.statement_id) ?? [];
      this.#byStatement.set(version.statement_id, [...list, version]);
    }
  }

  isCurrent(versionId: string): boolean {
    return this.#current.has(versionId);
  }

  /** Whether any of these wordings, which are in force, is formal. */
  isFormal(versionIds: readonly string[]): boolean {
    return versionIds.some((id) => this.#formal.has(id));
  }

  /** Whether a list that we may not quote poses all of these. */
  arePosed(versionIds: readonly string[]): boolean {
    return versionIds.length > 0 && versionIds.every((id) => this.#posed.has(id));
  }

  /** The formal wording to explain: the first one recorded whose text we may show. */
  of(statementId: string): StatementVersion | null {
    return this.#first(statementId, (version) => version.kind === 'formal');
  }

  /** An entry of a list that gives a name and no text. */
  nameOnly(statementId: string): StatementVersion | null {
    const all = this.#byStatement.get(statementId) ?? [];
    return all.every((version) => version.body === null) ? (all[0] ?? null) : null;
  }

  /** For fields without formal wordings: what a source says in English, if we may show it. */
  inWords(statementId: string): StatementVersion | null {
    return this.#first(
      statementId,
      (version) => version.kind === 'natural' && version.language === 'en',
    );
  }

  #first(
    statementId: string,
    wanted: (version: StatementVersion) => boolean,
  ): StatementVersion | null {
    return (
      (this.#byStatement.get(statementId) ?? [])
        .filter((version) => version.body !== null && wanted(version))
        .sort((a, b) => versionNumber(a) - versionNumber(b))[0] ?? null
    );
  }
}
