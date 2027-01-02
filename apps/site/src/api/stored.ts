import type {
  ChangeItem,
  DiscrepancyItem,
  DomainItem,
  FieldItem,
  Position,
  ProblemItem,
  SourceItem,
} from './contract.ts';

// The files that the build writes and the Worker reads. They are not public API
// and can change with any deploy, because both sides are deployed together.

/** Below the site root. */
export const API_FILES = '/data/api';

/** A list that is cut into files, and the values its filters know. See lists.ts. */
export interface ListMeta {
  total: number;
  filters: Readonly<Record<string, readonly string[]>>;
}

export interface Meta {
  /** Changes when any answer does. */
  build: string;
  data_as_of: string;
  /** How many packs hold the problems, and the identifiers. See packs.ts. */
  packs: { problems: number; refs: number };
  lists: { problems: ListMeta; discrepancies: ListMeta };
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

/** Lists that are cut into files. */
export interface LongLists {
  problems: ProblemItem;
  discrepancies: DiscrepancyItem;
}
/** Lists in one file each. */
export interface ShortLists {
  changes: ChangeItem[];
  sources: SourceItem[];
  domains: DomainItem[];
  fields: FieldItem[];
}
