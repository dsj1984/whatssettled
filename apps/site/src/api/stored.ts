import type {
  ChangeItem,
  DiscrepancyItem,
  Position,
  ProblemItem,
  ProblemOut,
  SourceItem,
} from './contract.ts';

// The files that the build writes and the Worker reads. They are not public API
// and can change with any deploy, because both sides are deployed together.

/** Below the site root. */
export const API_FILES = '/data/api';

export interface Meta {
  /** Changes when any answer does. */
  build: string;
  data_as_of: string;
  /** Every field ID, to tell a wrong filter from one that finds nothing. */
  fields: string[];
  sources: string[];
  discrepancy_types: string[];
}

/** An entry that is not matched to any statement. */
export interface UnmatchedEntry {
  title: string;
  url: string;
  position: Position | null;
}

/** One thing that an identifier can stand for. */
export interface Target {
  /** The identifier in full. Null for a name, where only the key has to match. */
  text: string | null;
  /** How it was tied to the problem. */
  rule: string;
  problem?: string;
  statement?: string;
  claim?: string;
  record?: string;
  redirected_from?: string;
  removed?: true;
  /** For an unmatched record. Left out where it was found by address, to keep files small. */
  entry?: UnmatchedEntry;
}

export type RefFile = Record<string, Target[]>;
export type ProblemFile = Record<string, ProblemOut>;
export interface ListFiles {
  problems: ProblemItem[];
  discrepancies: DiscrepancyItem[];
  changes: ChangeItem[];
  sources: SourceItem[];
}
