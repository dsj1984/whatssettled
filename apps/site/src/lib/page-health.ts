import type { Problem } from '@whatssettled/core';
import type { SiteIndex } from './dataset.ts';
import type { ProblemPage } from './problem-page.ts';
import { seriesOf } from './series.ts';

// What a complete page has, for each type of page. This is the only definition: /admin and
// every count of complete pages use it.

/**
 * `question`: somebody asks it, or asked it. `finding`: a paper reports it, and others tried it
 * again. `entry`: one of many in a collection, such as a planet or a paper that was run again.
 */
export type PageType = 'question' | 'finding' | 'entry';
export const PAGE_TYPES: readonly { type: PageType; name: string }[] = [
  { type: 'question', name: 'Questions' },
  { type: 'finding', name: 'Study findings' },
  { type: 'entry', name: 'Collection entries' },
];

/** The order is the order of the bits in the stored record, so new parts go at the end. */
export const PARTS = [
  { part: 'asked', name: 'Exact question' },
  { part: 'line', name: 'One-line question' },
  { part: 'explained', name: 'Plain explanation' },
  { part: 'implications', name: 'Real-world implications' },
  { part: 'result', name: 'Answer or result' },
] as const;
export type Part = (typeof PARTS)[number]['part'];

/**
 * What each type needs. A question has no result to need, because it can be open. Nobody has to
 * explain one planet of thousands, but its page has to say why such an entry matters.
 */
export const NEEDS: Readonly<Record<PageType, readonly Part[]>> = {
  question: ['asked', 'explained', 'implications'],
  finding: ['asked', 'explained', 'implications', 'result'],
  entry: ['asked', 'implications', 'result'],
};

export interface PageHealth {
  type: PageType;
  /** The source of its wording, by its ID. Null for a page that only we have put into words. */
  source: string | null;
  has: readonly Part[];
  /** Health, genes and the brain: no text by AI until somebody with that training reads it. */
  isHeld: boolean;
  /** One of our texts describes an earlier version of the statement. */
  isOutdated: boolean;
  /** When something on the page last changed. */
  updated: string;
  /** The sources on the page. When they were last read is in `sourceChecks`. */
  sources: readonly string[];
}

export type HealthState = 'complete' | 'partial' | 'bare';

export function missingParts({ type, has }: Pick<PageHealth, 'type' | 'has'>): Part[] {
  return NEEDS[type].filter((part) => !has.includes(part));
}

/** An outdated text is as good as a missing one, because it describes something else. */
export function stateOf(health: Pick<PageHealth, 'type' | 'has' | 'isOutdated'>): HealthState {
  const missing = missingParts(health).length;
  if (missing === 0 && !health.isOutdated) return 'complete';
  return missing === NEEDS[health.type].length ? 'bare' : 'partial';
}

/**
 * Whether a reader finds the question itself, in words or in mathematics. The name of a theorem
 * and code alone do not count. Outside mathematics a title that asks is the published question,
 * and so is our own line. Every entry of a collection asks what the collection asks.
 */
function isAsked(page: ProblemPage): boolean {
  const { title, statements, explanation, listed, finding, question, sharedQuestion } = page;
  if (sharedQuestion) return true;
  if (explanation?.body.exact_statement) return true;
  if (statements[0]?.formal.some(({ inWords }) => inWords)) return true;
  if (finding) return Boolean(finding.says?.text ?? question);
  if (!listed) return false;
  return (
    Boolean(listed.says?.text || listed.abstract.length) ||
    (!listed.isQuestion && (question !== null || title.trim().endsWith('?')))
  );
}

function partsOf(page: ProblemPage): Part[] {
  const { answer, collection, explanation, finding, listed, outcome, question } = page;
  const has: Record<Part, boolean> = {
    asked: isAsked(page),
    line: question !== null,
    explained: explanation !== null,
    // The entries of a collection share one text, because the same is at stake in each.
    implications: collection !== null || (explanation?.body.real_world.text.length ?? 0) > 0,
    result: Boolean(finding || outcome || answer || listed?.lines.length),
  };
  return PARTS.flatMap(({ part }) => (has[part] ? [part] : []));
}

function sourceOf(index: SiteIndex, page: ProblemPage): string | null {
  const [statement] = page.statements;
  const versions = index.versionsByStatement.get(statement?.id ?? '') ?? [];
  const record = versions.findLast((version) => version.source_record_version_id !== null);
  return record?.source_record_version_id?.split(':')[0] ?? null;
}

export function pageHealth(index: SiteIndex, problem: Problem, page: ProblemPage): PageHealth {
  const { dates, explanation, finding, questionNote } = page;
  return {
    type: seriesOf(index, problem) > 0 ? 'entry' : finding ? 'finding' : 'question',
    source: sourceOf(index, page),
    has: partsOf(page),
    isHeld: index.medical.has(problem.id),
    isOutdated: Boolean(explanation?.note ?? questionNote),
    updated: dates.lastChanged,
    sources: dates.sources,
  };
}
