import type { JsonObject } from '@whatssettled/core';
import type { ExternalRef, FactsInput } from './facts.ts';
import type { HttpClient } from './http.ts';
import type { SourceManifest } from './manifest.ts';

/** One file or one response, exactly as received. */
export interface RawItem {
  /** Path in the repository, or page name. Unique within a fetch. */
  readonly name: string;
  readonly url: string;
  readonly body: string;
  /** Facts about the fetch that the body does not carry, such as the commit. */
  readonly context: Readonly<Record<string, string>>;
}

/** An entry in a source, before the kit drops what the manifest does not list. */
export interface ParsedRecord {
  readonly native_id: string;
  readonly url: string;
  readonly title: string | null;
  readonly fields: JsonObject;
  /**
   * Where the entry was found, such as a commit and a line. Saved with each new
   * version but not compared, because it moves when nothing we care about has.
   */
  readonly locator?: JsonObject;
  /** ID of the record this one was copied from, as `{source}:{native_id}`. */
  readonly derived_from?: string | null;
  /** Upstream version it was copied at. */
  readonly derived_version?: string | null;
}

/** A record after filtering. This is all `emit` may use, so facts can be rebuilt offline. */
export interface StoredRecord {
  readonly native_id: string;
  readonly url: string;
  readonly title: string | null;
  readonly fields: JsonObject;
  readonly locator: JsonObject;
  readonly derived_from: string | null;
  readonly derived_version: string | null;
}

export interface FetchContext {
  readonly http: HttpClient;
  /** Root of the code repository, for sources that live in it. */
  readonly repoRoot: string;
  /**
   * For a source in `lookup` mode: the identifiers of one kind that the entries
   * we hold say are their own, sorted. It asks about these and nothing else. With
   * `withEvidence`, also those of the papers that entries give as evidence.
   */
  known(scheme: ExternalRef['scheme'], withEvidence?: boolean): readonly string[];
  /**
   * Also for `lookup`: what other sources have an entry about without opening a page, by
   * the part of the page's key before the colon. For `arxiv-problem` that gives papers.
   */
  asked(scheme: string): readonly string[];
}

/** Limits outside which a run is held instead of published. */
export interface Guards {
  readonly minRecords: number;
  /** Largest share of known records whose status may change in one run, in percent. */
  readonly maxChangePct: number;
  /** Largest share of known records that may go missing in one run, in percent. */
  readonly maxGonePct: number;
}

export interface AdapterDefinition {
  readonly manifest: SourceManifest;
  /** Raise on any change to `parse` or `emit`, so unchanged sources are read again. */
  readonly parserVersion: string;
  /** Pure: no network, no clock. */
  parse(item: RawItem): ParsedRecord[];
  /** Pure. Turns a saved record into facts, without deciding identity. */
  emit(record: StoredRecord): FactsInput;
  /**
   * The values whose names and types should stay the same from run to run.
   * Needed when the body is not JSON, or when the entries sit below the top level.
   */
  shapeOf(item: RawItem): readonly unknown[];
  readonly guards: Guards;
}

export interface Adapter extends AdapterDefinition {
  /** Cheap check. The upstream version, or null if the source cannot tell. */
  probe(context: FetchContext): Promise<string | null>;
  fetch(context: FetchContext): AsyncIterable<RawItem>;
}
