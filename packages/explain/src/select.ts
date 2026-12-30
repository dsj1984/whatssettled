import {
  compareText,
  type Dataset,
  isByVolunteer,
  medicalProblems,
  parseId,
  type Statement,
} from '@whatssettled/core';
import type { ExtraReading } from './extra-reading.ts';
import { isArticle, linksOf, partsOf, type Wording, wordingOf } from './pack.ts';
import type { ExplainState } from './state.ts';
import type { CurrentVersions } from './versions.ts';

/**
 * How many problems may have an explanation. In mathematics, the first 26 and the 100
 * well-known ones that the owner approved on 2026-12-24. In other fields, the 150 well-known
 * ones approved on 2026-12-25. Of the long list that covers every field, 2,150: 1,000
 * approved on 2026-12-26, and the rest on 2026-12-27. That day the owner also approved the 416
 * that qualified but were past these numbers: 376 in mathematics, 2 in other fields and 38 on
 * the long list. Raise a number in a pull request, once the latest texts have been read and the
 * cost of more is approved.
 */
const MAX_BY_GROUP: Readonly<Record<Exclude<Group, 'recent' | 'posed' | 'best'>, number>> = {
  formal: 502,
  words: 152,
  more: 2_188,
};
export const MAX_EXPLAINED = Object.values(MAX_BY_GROUP).reduce((sum, each) => sum + each);

/**
 * What a text counts toward, and which money pays for it. `more` is the long list of
 * curation/well-known-more.yaml, whatever the wording. `recent` is what `recentProblems` finds,
 * and only its money limits it, as for `posed` and for `best`, the list of
 * curation/best-questions.yaml. The others go by the wording.
 */
export type Group = Wording | 'more' | 'recent' | 'best';

export interface Candidate {
  readonly problem_id: string;
  readonly based_on: readonly string[];
  readonly wording: Wording;
  /** Whether the text also states the full question. */
  readonly exact: boolean;
  readonly reason: (typeof REASONS)[number];
}

const REASONS = [
  'out of date',
  'featured',
  'well known',
  'disagreement',
  'prize',
  'article',
  'recent',
  'posed',
  'best',
] as const;

export interface RecentWork {
  /** All that `recentProblems` finds. */
  readonly all: ReadonlySet<string>;
  /** Those to start on now. */
  readonly start: ReadonlySet<string>;
}

/** The list of curation/best-questions.yaml, most wanted first. */
export interface BestQuestions {
  readonly all: ReadonlySet<string>;
  /** Those that need the full question too, because their page only names it or has code. */
  readonly exact: ReadonlySet<string>;
  /** Those to start on now. */
  readonly start: ReadonlySet<string>;
}

export const NO_BEST: BestQuestions = { all: new Set(), exact: new Set(), start: new Set() };

const NO_RECENT: RecentWork = { all: new Set(), start: new Set() };

/** What to write next, most wanted first. SPEC 4.6, stage 1. */
export function selectProblems(
  data: Dataset,
  state: ExplainState,
  versions: CurrentVersions,
  extra: ExtraReading,
  promptVersions: readonly string[],
  limit = MAX_EXPLAINED,
  /** Problem ids, best known first. */
  wellKnown: readonly string[] = [],
  /** Those of `wellKnown` that belong to the long list. */
  more: ReadonlySet<string> = new Set(),
  recent: RecentWork = NO_RECENT,
  /** Posed problems to start on now, most wanted first. */
  posed: readonly string[] = [],
  best: BestQuestions = NO_BEST,
): Candidate[] {
  const newest = new Map<string, Dataset['explanations'][number]>();
  for (const row of data.explanations) {
    const other = newest.get(row.problem_id);
    if (row.language === 'en' && row.version > (other?.version ?? 0)) {
      newest.set(row.problem_id, row);
    }
  }
  const busy = new Set(state.items.map((item) => item.problem_id));
  const givenWith = (wasExact: boolean) =>
    new Set(
      state.dropped
        .filter((entry) => !wasExact || isExactVersion(entry.prompt_version))
        .filter((entry) => promptVersions.includes(entry.prompt_version))
        .map((entry) => keyOf(entry.problem_id, entry.based_on)),
    );
  const [given, givenExact] = [givenWith(false), givenWith(true)];
  const problemOf = new Map(data.statements.map((row) => [row.id, row.problem_id]));
  const disputed = new Set(
    data.discrepancies
      .filter((row) => row.closed_at === null)
      .map((row) => problemOf.get(row.statement_id)),
  );
  const prized = new Set(data.prizes.map((row) => problemOf.get(row.statement_id)));

  const medical = medicalProblems(data);
  const asked = new Map(posed.map((id, index) => [id, index]));
  const places = new Map([...best.all].map((id, index) => [id, index]));
  const fame = new Map(wellKnown.map((id, index) => [id, index]));

  const statementsOf = new Map<string, Statement[]>();
  for (const row of data.statements) {
    const list = statementsOf.get(row.problem_id);
    if (list) list.push(row);
    else statementsOf.set(row.problem_id, [row]);
  }
  const partsFor = (id: string) =>
    partsOf(id, { statements: statementsOf.get(id) ?? [] }, versions);

  const found: (Candidate & { readonly rank: number; readonly number: number })[] = [];
  for (const problem of data.problems) {
    const written = newest.get(problem.id);
    if (problem.lifecycle !== 'active' || busy.has(problem.id)) continue;
    // Nobody with medical training reads them yet, and without that none may show.
    if (medical.has(problem.id)) continue;
    // A withdrawn text stays withdrawn until someone decides otherwise.
    if (written && written.state !== 'out_of_date') continue;
    // Volunteers' agents write the next version too, so no money goes there.
    if (written && isByVolunteer(written)) continue;
    const parts = partsFor(problem.id);
    const basedOn = parts.map((part) => part.version.id);
    if (parts.length === 0) continue;
    const wording = wordingOf(parts);
    // One that failed before the exact prompts existed gets another chance with them.
    const failed = best.exact.has(problem.id) && wording !== 'posed' ? givenExact : given;
    if (failed.has(keyOf(problem.id, basedOn))) continue;

    // The lists of other fields are long, so only what was chosen by hand gets a text.
    const isAsked = wording === 'posed' && asked.has(problem.id);
    const isBest = best.start.has(problem.id);
    if (best.all.has(problem.id) && !written && !isBest) continue;
    const isRecent = recent.all.has(problem.id) && !fame.has(problem.id) && !isBest;
    if (isRecent && !written && !isAsked && !recent.start.has(problem.id)) continue;
    const isChosen = isAsked || isBest || isRecent || fame.has(problem.id);
    if (wording !== 'formal' && !written && !isChosen) continue;

    const links = [...extra.linksFor(problem.id), ...linksOf(problem.title, parts, versions)];
    const reason = written
      ? 'out of date'
      : isAsked
        ? 'posed'
        : isBest
          ? 'best'
          : isRecent
            ? 'recent'
            : problem.featured_rank !== null
              ? 'featured'
              : fame.has(problem.id)
                ? 'well known'
                : disputed.has(problem.id)
                  ? 'disagreement'
                  : prized.has(problem.id)
                    ? 'prize'
                    : links.some(isArticle)
                      ? 'article'
                      : null;
    if (reason === null) continue;
    found.push({
      problem_id: problem.id,
      based_on: basedOn,
      wording,
      exact: wording === 'posed' || best.exact.has(problem.id),
      reason,
      rank:
        (isBest ? places.get(problem.id) : problem.featured_rank) ??
        fame.get(problem.id) ??
        asked.get(problem.id) ??
        0,
      number: parseId('problem', problem.id) ?? 0,
    });
  }
  found.sort(
    (a, b) =>
      REASONS.indexOf(a.reason) - REASONS.indexOf(b.reason) ||
      a.rank - b.rank ||
      a.number - b.number ||
      compareText(a.problem_id, b.problem_id),
  );

  const isApart = (id: string) =>
    best.all.has(id) ||
    (recent.all.has(id) && !fame.has(id)) ||
    wordingOf(partsFor(id)) === 'posed';
  const paidFor = [...newest.values()].filter((row) => !isByVolunteer(row));
  const taken = [...new Set([...paidFor.map((row) => row.problem_id), ...busy])].filter(
    (id) => !isApart(id),
  );
  let room = limit - taken.length;
  const roomFor = { ...MAX_BY_GROUP };
  const groupOf = (id: string, wording: Wording) => (more.has(id) ? 'more' : wording);
  for (const id of taken) {
    const group = groupOf(id, wordingOf(partsFor(id)));
    if (group !== 'posed') roomFor[group] -= 1;
  }
  return found
    .filter(({ problem_id, reason, wording }) => {
      const group = groupOf(problem_id, wording);
      if (
        reason === 'out of date' ||
        reason === 'recent' ||
        reason === 'best' ||
        group === 'posed'
      ) {
        return true;
      }
      if (room <= 0 || roomFor[group] <= 0) return false;
      room -= 1;
      roomFor[group] -= 1;
      return true;
    })
    .map(({ rank: _rank, number: _number, ...candidate }) => candidate);
}

/** Whether a text was written with a prompt that also asks for the full question. */
export function isExactVersion(promptVersion: string): boolean {
  return promptVersion.includes('-exact-');
}

function keyOf(problemId: string, basedOn: readonly string[]): string {
  return `${problemId} ${[...basedOn].sort(compareText).join(' ')}`;
}
