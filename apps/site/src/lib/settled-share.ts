import { z } from 'zod';
import type { AreaSlug } from './area-names.ts';
import { areaOf } from './areas.ts';
import { must, type SiteIndex } from './dataset.ts';
import { perIndex } from './per-index.ts';

/**
 * How much of one list has a clear answer. Only a list that keeps its open entries beside
 * its settled ones can say that, so most of our sources cannot carry a share.
 */
export interface SettledShare {
  area: AreaSlug;
  /** Settled, and it held up: proved, confirmed or found again. */
  held: number;
  /** Settled the other way: disproved, withdrawn or not found again. */
  fell: number;
  total: number;
  /** What the percentage is a percentage of. It follows the number. */
  of: string;
  split: string;
  /** What this year added, or what is close. Null when there is nothing to report. */
  news: string | null;
}

type Counted = Omit<SettledShare, 'area'>;

const number = (n: number) => n.toLocaleString('en-US');

/** What the latest year with any news added. Early in January that is still last year. */
function latestYear(
  years: readonly (number | null)[],
  asOf: string,
  say: (count: string, one: boolean, year: number) => string,
): string | null {
  const now = Number(asOf.slice(0, 4));
  for (const year of [now, now - 1]) {
    const count = years.filter((each) => each === year).length;
    if (count > 0) return say(number(count), count === 1, year);
  }
  return null;
}

/** What a source says now about each problem with a page. */
function saidBy(index: SiteIndex, source: string) {
  return [...index.positionsByStatement].flatMap(([id, positions]) => {
    const statement = must(index.statements, id);
    const problem = must(index.problems, statement.problem_id);
    return statement.lifecycle === 'active' && problem.lifecycle === 'active'
      ? positions.filter((position) => position.source_id === source)
      : [];
  });
}

const PROVED = new Set(['proved', 'solved_unspecified', 'independent']);

function erdosProblems(index: SiteIndex): Counted {
  const values = saidBy(index, 'erdos-db').map(({ value }) => value);
  const held = values.filter((value) => PROVED.has(value)).length;
  const fell = values.filter((value) => value === 'disproved').length;
  const claimed = values.filter((value) => value === 'claimed').length;
  return {
    held,
    fell,
    total: values.length,
    of: `of Paul Erdős’s ${number(values.length)} problems are solved`,
    split: `${number(held)} proved or solved, ${number(fell)} disproved`,
    news:
      claimed > 0
        ? `${number(claimed)} more ${claimed === 1 ? 'is checked by computer and waits' : 'are checked by computer and wait'} for a reader`
        : null,
  };
}

const planet = z.object({ status: z.string(), year: z.string().nullable() });

function planets(index: SiteIndex): Counted {
  // Most planets have no page here, so this reads the list itself.
  const records = new Set(
    index.data.source_records
      .filter(({ source_id, gone_at }) => source_id === 'exoplanet-eu' && gone_at === null)
      .map(({ id }) => id),
  );
  const latest = new Map<string, SiteIndex['data']['source_record_versions'][number]>();
  for (const version of index.data.source_record_versions) {
    if (!records.has(version.source_record_id)) continue;
    const known = latest.get(version.source_record_id);
    if (!known || known.observed_at < version.observed_at) {
      latest.set(version.source_record_id, version);
    }
  }
  const all = [...latest.values()].map(({ fields_json }) => planet.parse(fields_json));
  const confirmed = all.filter(({ status }) => status === 'Confirmed');
  const fell = all.filter(({ status }) => status === 'Retracted').length;
  return {
    held: confirmed.length,
    fell,
    total: all.length,
    of: `of ${number(all.length)} reported planets are confirmed or ruled out`,
    split: `${number(confirmed.length)} confirmed, ${number(fell)} withdrawn`,
    news: latestYear(
      confirmed.map(({ year }) => Number(year)),
      index.asOf,
      (count, one, year) => `${count} confirmed ${one ? 'planet' : 'planets'} found in ${year}`,
    ),
  };
}

const approval = z.object({ decided_on: z.iso.date().nullable() });

function earlyApprovals(index: SiteIndex): Counted {
  const all = saidBy(index, 'fda-early-approvals');
  const held = all.filter(({ value }) => value === 'benefit_verified').length;
  const fell = all.filter(({ value }) => value === 'approval_withdrawn').length;
  const decided = all.map(({ source_record_version_id }) => {
    const version = index.recordVersions.get(source_record_version_id ?? '');
    const date = version && approval.parse(version.fields_json).decided_on;
    return date ? Number(date.slice(0, 4)) : null;
  });
  return {
    held,
    fell,
    total: all.length,
    of: `of ${number(all.length)} early drug approvals have a final decision`,
    split: `${number(held)} confirmed, ${number(fell)} withdrawn`,
    news: latestYear(
      decided,
      index.asOf,
      (count, one, year) => `${count} ${one ? 'decision' : 'decisions'} in ${year}`,
    ),
  };
}

const repeatStudy = z.object({ repeat: z.string(), shares_authors: z.boolean().nullable() });

function repeatedStudies(index: SiteIndex): Counted {
  let [held, fell, total] = [0, 0, 0];
  const firstAnswers: (number | null)[] = [];
  for (const problem of index.data.problems) {
    if (problem.lifecycle !== 'active') continue;
    const fields = index.fieldsByProblem.get(problem.id) ?? [];
    if (!fields.some(({ field_id }) => areaOf(field_id)?.slug === 'society')) continue;
    for (const statement of index.statementsByProblem.get(problem.id) ?? []) {
      const links = index.claimLinksByStatement.get(statement.id) ?? [];
      const repeats = links.flatMap(({ claim_id }) =>
        (index.evidenceByClaim.get(claim_id) ?? []).flatMap(({ id, details_json }) => {
          const read = repeatStudy.safeParse(details_json);
          return read.success ? [{ id, claim_id, ...read.data }] : [];
        }),
      );
      if (repeats.length === 0) continue;
      total += 1;
      const rule = index.status.get(statement.id)?.headline_rule;
      if (rule !== 'E4' && rule !== 'E5') continue;
      if (rule === 'E5') held += 1;
      else fell += 1;
      // The headline leaves out repeats by the study's own authors, so this does too.
      const outside = new Set(
        repeats
          .filter(({ repeat, shares_authors }) => repeat === 'replicated' && !shares_authors)
          .map(({ id }) => id),
      );
      const years = links
        .flatMap(({ claim_id }) => index.assertionsByClaim.get(claim_id) ?? [])
        .filter(({ dimension, evidence_id }) => {
          return dimension === 'replicated' && outside.has(evidence_id ?? '');
        })
        .map(({ asserted_at }) => asserted_at && Number(asserted_at.slice(0, 4)));
      // Without every year we cannot tell which answer came first.
      firstAnswers.push(years.every(Boolean) ? Math.min(...years.map(Number)) : null);
    }
  }
  return {
    held,
    fell,
    total,
    of: `of ${number(total)} studies got a clear yes or no when repeated`,
    split: `${number(held)} found again, ${number(fell)} not found again`,
    news: latestYear(
      firstAnswers,
      index.asOf,
      (count, one, year) => `${count} first ${one ? 'answer' : 'answers'} in ${year}`,
    ),
  };
}

/** One list for each area. An area whose list has not been read is left out. */
export const settledShares = perIndex((index): SettledShare[] =>
  [
    { area: 'math' as const, ...erdosProblems(index) },
    { area: 'physical' as const, ...planets(index) },
    { area: 'life' as const, ...earlyApprovals(index) },
    { area: 'society' as const, ...repeatedStudies(index) },
  ].filter(({ total }) => total > 0),
);

/** Never 0% or 100% by rounding alone, because those say "nothing" and "everything". */
export function percentSettled({
  held,
  fell,
  total,
}: Pick<SettledShare, 'held' | 'fell' | 'total'>) {
  const settled = held + fell;
  if (settled === 0 || settled === total) return settled === 0 ? 0 : 100;
  return Math.min(99, Math.max(1, Math.round((100 * settled) / total)));
}
