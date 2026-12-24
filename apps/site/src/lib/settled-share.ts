import type { Position, Problem } from '@whatssettled/core';
import { z } from 'zod';
import type { AreaSlug } from './area-names.ts';
import { AREAS, areaOf } from './areas.ts';
import { must, type SiteIndex } from './dataset.ts';
import { fieldGroups, fieldsWithParents } from './lists.ts';
import { perIndex } from './per-index.ts';

/** Settled earlier, newly settled, or not settled. */
type Part = 'done' | 'fresh' | 'rest';

/** Said once before the first ring of a page. The words beside each ring do the rest. */
export const WHAT_A_RING_IS =
  'In each ring, solid is settled, striped is new, and pale is not settled yet.';

/**
 * How much of one list has a clear answer. Only a list that keeps its open entries beside
 * its settled ones can say that, so most of our sources cannot carry a share.
 */
export interface SettledShare {
  area: AreaSlug;
  /** Everything with a clear answer, yes or no. */
  settled: number;
  /** The part of it that is new. Zero when the list does not say when. */
  fresh: number;
  total: number;
  /** The entries in a few words, such as "early drug approvals". */
  unit: string;
  /** What the percentage is a percentage of. It follows the number. */
  of: string;
  /** The parts of the ring in words. A part without entries is left out. */
  parts: { part: Part; text: string }[];
  /** How many answers were yes and how many no. */
  split: string;
  /** What is close to settled. Null when the list does not say. */
  next: string | null;
  /** Some entries are about health, so the page has to say that it gives no advice. */
  medical: boolean;
}

/** One entry of a list. */
interface Entry {
  result: 'held' | 'fell' | 'open';
  /** Its fields and every field above them. */
  fields: ReadonlySet<string>;
  medical: boolean;
  /** When it was settled, or found. Null when nobody says. */
  year?: number | null;
  /** Checked by a computer, and by nobody else yet. */
  unread?: boolean;
}

interface Yardstick {
  unit: string;
  entries: readonly Entry[];
  of: (total: string) => string;
  /** What follows the number of settled entries, and of the others. */
  words: { settled: string; rest: string };
  split: (held: string, fell: string) => string;
  next?: (entries: readonly Entry[]) => string | null;
  /**
   * The first year that all dates are known for. A list without dates of its own gets them
   * from what we saw change, so its first year here is not whole.
   */
  datedFrom?: number;
}

const number = (n: number) => n.toLocaleString('en-US');

const DAY = 24 * 60 * 60 * 1000;
/** So that the stripes do not vanish on the first of January. */
const AT_LEAST_DAYS = 90;

/**
 * The first year that counts as new. Most lists give only the year of an answer, so a
 * period of days would leave them out.
 */
const newSince = (asOf: string) =>
  new Date(Date.parse(asOf) - AT_LEAST_DAYS * DAY).getUTCFullYear();

/** What a source says now about each problem with a page. */
function saidBy(index: SiteIndex, source: string) {
  return [...index.positionsByStatement].flatMap(([id, all]) => {
    const statement = must(index.statements, id);
    const problem = must(index.problems, statement.problem_id);
    const positions = all.filter((position) => position.source_id === source);
    return statement.lifecycle === 'active' &&
      problem.lifecycle === 'active' &&
      positions.length > 0
      ? [{ positions, ...placeOf(index, problem) }]
      : [];
  });
}

const placeOf = (index: SiteIndex, problem: Problem) => ({
  fields: fieldsWithParents(index, problem),
  medical: index.medical.has(problem.id),
});

/** The year in which we saw a source change its word to a settled one, if we did. */
function yearSeen(index: SiteIndex, current: Position, isSettled: (value: string) => boolean) {
  const before = (allPositions(index).get(current.statement_id) ?? []).filter(
    ({ source_id, observed_at }) =>
      source_id === current.source_id && observed_at < current.observed_at,
  );
  return isSettled(current.value) && before.some(({ value }) => !isSettled(value))
    ? Number(current.observed_at.slice(0, 4))
    : null;
}

const allPositions = perIndex((index) => Map.groupBy(index.data.positions, (p) => p.statement_id));

/** The year after we first read a source, which is the first one that we saw all of. */
function firstWholeYear(index: SiteIndex, source: string): number {
  const first = index.runsBySource.get(source)?.at(-1)?.started_at ?? index.asOf;
  return Number(first.slice(0, 4)) + 1;
}

const PROVED = new Set(['proved', 'solved_unspecified', 'independent']);
const isSolved = (value: string) => PROVED.has(value) || value === 'disproved';

const erdosProblems = (index: SiteIndex): Yardstick => ({
  unit: 'Erdős problems',
  entries: saidBy(index, 'erdos-db').map(({ positions, ...place }) => {
    const values = positions.map(({ value }) => value);
    return {
      ...place,
      result: values.some((value) => PROVED.has(value))
        ? 'held'
        : values.includes('disproved')
          ? 'fell'
          : 'open',
      unread: values.includes('claimed'),
      year: positions.map((p) => yearSeen(index, p, isSolved)).find(Boolean) ?? null,
    };
  }),
  datedFrom: firstWholeYear(index, 'erdos-db'),
  of: (total) => `of ${total} problems of Paul Erdős are solved`,
  words: { settled: 'solved', rest: 'still open' },
  split: (held, fell) => `${held} proved or solved, ${fell} disproved`,
  next(entries) {
    const unread = entries.filter((entry) => entry.unread).length;
    if (unread === 0) return null;
    return `${number(unread)} open ${unread === 1 ? 'one' : 'ones'} passed a computer check`;
  },
});

const PLANET_FIELDS = ['physics', 'physics/astronomy-and-astrophysics'];
const planet = z.object({ status: z.string(), year: z.string().nullable() });

function planets(index: SiteIndex): Yardstick {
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
  const fields = new Set(PLANET_FIELDS);
  return {
    unit: 'reported planets',
    entries: [...latest.values()].map(({ fields_json }) => {
      const { status, year } = planet.parse(fields_json);
      const isConfirmed = status === 'Confirmed';
      return {
        result: isConfirmed ? 'held' : status === 'Retracted' ? 'fell' : 'open',
        fields,
        medical: false,
        year: isConfirmed ? Number(year) : null,
      };
    }),
    of: (total) => `of ${total} reported planets are confirmed or ruled out`,
    words: { settled: 'settled', rest: 'not confirmed yet' },
    split: (held, fell) => `${held} confirmed, ${fell} withdrawn`,
  };
}

const isEstablished = (value: string) => value === 'confirmed';

const particles = (index: SiteIndex): Yardstick => ({
  unit: 'listed particles',
  entries: saidBy(index, 'particle-data-group').map(({ positions, ...place }) => ({
    ...place,
    year: positions.map((p) => yearSeen(index, p, isEstablished)).find(Boolean) ?? null,
    result: positions.some(({ value }) => isEstablished(value)) ? 'held' : 'open',
  })),
  datedFrom: firstWholeYear(index, 'particle-data-group'),
  of: (total) => `of ${total} listed particles are established`,
  words: { settled: 'established', rest: 'not established' },
  split: (held) => `${held} established. The list does not mark the ones that were ruled out`,
});

const approval = z.object({ decided_on: z.iso.date().nullable() });

const earlyApprovals = (index: SiteIndex): Yardstick => ({
  unit: 'early drug approvals',
  entries: saidBy(index, 'fda-early-approvals').map(({ positions, ...place }) => {
    const values = positions.map(({ value }) => value);
    const version = index.recordVersions.get(positions[0]?.source_record_version_id ?? '');
    const date = version && approval.parse(version.fields_json).decided_on;
    return {
      ...place,
      result: values.includes('benefit_verified')
        ? 'held'
        : values.includes('approval_withdrawn')
          ? 'fell'
          : 'open',
      year: date ? Number(date.slice(0, 4)) : null,
    };
  }),
  of: (total) => `of ${total} early drug approvals have a final decision`,
  words: { settled: 'decided', rest: 'still waiting' },
  split: (held, fell) => `${held} confirmed, ${fell} withdrawn`,
});

const geneLinks = (index: SiteIndex): Yardstick => ({
  unit: 'links between a gene and a disease',
  entries: saidBy(index, 'gencc').map(({ positions, ...place }) => {
    const values = new Set(positions.map(({ value }) => value));
    const isDoubted = values.has('refuted') || values.has('disputed');
    return {
      ...place,
      result:
        values.has('confirmed') && !isDoubted
          ? 'held'
          : values.size === 1 && values.has('refuted')
            ? 'fell'
            : 'open',
    };
  }),
  of: (total) => `of ${total} links between a gene and a disease are well supported or ruled out`,
  words: { settled: 'settled', rest: 'not clear yet' },
  split: (held, fell) => `${held} well supported, ${fell} ruled out`,
});

const repeatStudy = z.object({ repeat: z.string(), shares_authors: z.boolean().nullable() });

function repeatedStudies(index: SiteIndex): Yardstick {
  const entries: Entry[] = [];
  for (const problem of index.data.problems) {
    if (problem.lifecycle !== 'active') continue;
    for (const statement of index.statementsByProblem.get(problem.id) ?? []) {
      const links = index.claimLinksByStatement.get(statement.id) ?? [];
      const repeats = links.flatMap(({ claim_id }) =>
        (index.evidenceByClaim.get(claim_id) ?? []).flatMap(({ id, details_json }) => {
          const read = repeatStudy.safeParse(details_json);
          return read.success ? [{ id, ...read.data }] : [];
        }),
      );
      if (repeats.length === 0) continue;
      const rule = index.status.get(statement.id)?.headline_rule;
      // Computed results are run again too, but their list holds almost only those that passed.
      if (!rule?.startsWith('E')) continue;
      const place = placeOf(index, problem);
      if (rule !== 'E4' && rule !== 'E5') {
        entries.push({ ...place, result: 'open' });
        continue;
      }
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
      entries.push({
        ...place,
        result: rule === 'E5' ? 'held' : 'fell',
        // Without every year we cannot tell which answer came first.
        year: years.every(Boolean) ? Math.min(...years.map(Number)) : null,
      });
    }
  }
  return {
    unit: 'repeated studies',
    entries,
    of: (total) => `of ${total} studies got a clear yes or no when repeated`,
    split: (held, fell) => `${held} found again, ${fell} not found again`,
    words: { settled: 'answered', rest: 'without a clear answer' },
  };
}

const yardsticks = perIndex((index) => ({
  erdos: erdosProblems(index),
  planets: planets(index),
  particles: particles(index),
  approvals: earlyApprovals(index),
  genes: geneLinks(index),
  studies: repeatedStudies(index),
}));

function shareOf(
  index: SiteIndex,
  area: AreaSlug,
  { unit, of, words, split, next, datedFrom = 0 }: Yardstick,
  entries: readonly Entry[],
): SettledShare {
  const since = newSince(index.asOf);
  const held = entries.filter(({ result }) => result === 'held').length;
  const fell = entries.filter(({ result }) => result === 'fell').length;
  const settled = held + fell;
  const fresh =
    since < datedFrom
      ? 0
      : entries.filter(({ result, year }) => result !== 'open' && year && year >= since).length;
  const isOneYear = since === Number(index.asOf.slice(0, 4));
  const say = {
    done: `${words.settled}${fresh > 0 ? ` before ${since}` : ''}`,
    fresh: isOneYear ? `new in ${since}` : `new since January ${since}`,
    rest: words.rest,
  };
  const counts = [
    ['done', settled - fresh],
    ['fresh', fresh],
    ['rest', entries.length - settled],
  ] as const;
  return {
    area,
    settled,
    fresh,
    total: entries.length,
    unit,
    of: of(number(entries.length)),
    parts: counts.flatMap(([part, n]) =>
      n > 0 ? [{ part, text: `${number(n)} ${say[part]}` }] : [],
    ),
    split: split(number(held), number(fell)),
    next: next?.(entries) ?? null,
    medical: entries.some(({ medical }) => medical),
  };
}

/** One list for each area. An area whose list has not been read is left out. */
export const settledShares = perIndex((index): SettledShare[] => {
  const { erdos, planets, approvals, studies } = yardsticks(index);
  const lists = [
    ['math', erdos],
    ['physical', planets],
    ['life', approvals],
    ['society', studies],
  ] as const;
  return lists
    .map(([area, list]) =>
      shareOf(
        index,
        area,
        list,
        list.entries.filter(({ fields }) => [...fields].some((id) => areaOf(id)?.slug === area)),
      ),
    )
    .filter(({ total }) => total > 0);
});

/** A percentage of fewer entries than this would mislead. */
export const LEAST_ENTRIES = 50;

export interface FieldShare extends SettledShare {
  field: string;
  name: string;
}

const largestFirst = (a: FieldShare, b: FieldShare) =>
  b.total - a.total || a.name.localeCompare(b.name);

function sharesIn(index: SiteIndex, field: string, least: number): FieldShare[] {
  const area = areaOf(field)?.slug;
  if (!area) return [];
  return Object.values(yardsticks(index)).flatMap((list) => {
    const entries = list.entries.filter(({ fields }) => fields.has(field));
    if (entries.length < least) return [];
    const { name } = must(index.fields, field);
    return [{ ...shareOf(index, area, list, entries), field, name }];
  });
}

/**
 * The rings of a field: its own first, and then those of its parts. Where one part holds
 * every entry, only the part is shown, because it says more.
 */
export function fieldShares(index: SiteIndex, field: string, least = LEAST_ENTRIES): FieldShare[] {
  const parts = fieldGroups(index)
    .flatMap(({ filter }) => filter.field ?? [])
    .filter((id) => index.fields.get(id)?.parent_id === field)
    .flatMap((id) => sharesIn(index, id, least))
    .toSorted(largestFirst);
  const own = sharesIn(index, field, least).filter(
    ({ unit, total }) => !parts.some((part) => part.unit === unit && part.total === total),
  );
  return [...own.toSorted(largestFirst), ...parts];
}

const NOT_BOTH = 'No list we read holds both open and settled questions.';

/** Why a whole field has no ring. */
const REASONS: Readonly<Record<string, string>> = {
  'computer-science': 'The lists we read hold almost only results that passed.',
  cryptography: 'A scheme can be broken, but it is never settled as safe.',
  chemistry: NOT_BOTH,
  materials: NOT_BOTH,
  'earth-science': 'Assessments say how sure they are, and close no question.',
  environment: 'Assessments say how sure they are, and close no question.',
  'agriculture-and-biology': NOT_BOTH,
  'arts-and-humanities': NOT_BOTH,
};

const TOO_FEW = 'The lists we read have too few entries here.';

/** Null for a field that has a ring, and for a part of a field. */
export function whyNoShare(index: SiteIndex, field: string): string | null {
  if (field.includes('/') || fieldShares(index, field).length > 0) return null;
  return REASONS[field] ?? TOO_FEW;
}

interface AreaShares {
  slug: AreaSlug;
  name: string;
  shares: FieldShare[];
}

/** Every ring of the site, by area. A list that belongs to two fields shows once. */
export const allShares = perIndex((index) => {
  const present = new Set(fieldGroups(index).map(({ filter }) => filter.field));
  const areas = AREAS.map(({ slug, name, fields }): AreaShares => {
    const seen = new Set<string>();
    const shares = fields
      .filter((id) => present.has(id))
      .flatMap((id) => fieldShares(index, id))
      .filter(({ unit, settled, fresh, total }) => {
        const key = [unit, settled, fresh, total].join();
        return !seen.has(key) && seen.add(key);
      });
    return { slug, name, shares };
  }).filter(({ shares }) => shares.length > 0);
  const without = AREAS.flatMap(({ fields }) => fields).flatMap((id) => {
    const why = present.has(id) && whyNoShare(index, id);
    return why ? [{ id, name: must(index.fields, id).name, why }] : [];
  });
  return {
    areas,
    without: without.filter(({ why }) => why !== TOO_FEW),
    tooFew: without.filter(({ why }) => why === TOO_FEW),
  };
});

/** Never 0% or 100% by rounding alone, because those say "nothing" and "everything". */
export function percentSettled({ settled, total }: Pick<SettledShare, 'settled' | 'total'>) {
  if (settled === 0 || settled === total) return settled === 0 ? 0 : 100;
  return Math.min(99, Math.max(1, Math.round((100 * settled) / total)));
}
