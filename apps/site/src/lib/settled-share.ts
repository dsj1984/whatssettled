import type { Position, Problem } from '@whatssettled/core';
import { z } from 'zod';
import { type RingFile, toGaps } from '../explore/files.ts';
import { EVERYTHING, hrefOf } from '../explore/state.ts';
import type { AreaSlug } from './area-names.ts';
import { AREAS, areaOf } from './areas.ts';
import { must, type SiteIndex } from './dataset.ts';
import { fieldGroups, fieldsWithParents } from './lists.ts';
import { perIndex } from './per-index.ts';

/** Settled earlier, recently settled, or not settled. */
type Part = 'done' | 'fresh' | 'rest';

/** Said once before the first ring of a page. The words beside each ring do the rest. */
export const whatARingIs = (period: string) =>
  `In each ring, solid is settled, striped is recently settled (${period}), and pale is not settled.`;

/**
 * How much of one list has a clear answer. Only a list that keeps its open entries beside
 * its settled ones can say that, so most of our sources cannot carry a share.
 */
export interface SettledShare {
  area: AreaSlug;
  /** Everything with a clear answer, yes or no. */
  settled: number;
  /** The part of it that was settled recently. */
  fresh: number;
  total: number;
  /** The entries in a few words, such as "early drug approvals". */
  unit: string;
  /** What the percentage is a percentage of. It follows the number. */
  of: string;
  /** What "recently" means here, such as "in 2026". */
  period: string;
  /** The list of everything it counts. */
  href: string;
  /** The parts of the ring, in the same words for every list. */
  parts: { part: Part; text: string; href: string | null }[];
  /** How many answers were yes and how many no. */
  split: string;
  /** Some entries are about health, so the page has to say that it gives no advice. */
  medical: boolean;
}

/** One entry of a list. */
interface Entry {
  /** The problem whose page is about it. Null when it has none. */
  problem: string | null;
  result: 'held' | 'fell' | 'open';
  /** Its fields and every field above them. */
  fields: ReadonlySet<string>;
  medical: boolean;
  /** The day or the year it was settled, or found. Null when nobody says. */
  on?: string | null;
}

interface Yardstick {
  /** Its name in an address. */
  slug: string;
  /** Where to find the entries that have no page here. */
  elsewhere?: string;
  unit: string;
  entries: readonly Entry[];
  split: (held: string, fell: string) => string;
  /** The list gives years and no days. */
  onlyYears?: boolean;
  /** When we first read a list without dates. We date only the answers that came since. */
  watchedFrom?: string;
}

const number = (n: number) => n.toLocaleString('en-US');

const DAY = 24 * 60 * 60 * 1000;
const RECENT_DAYS = 90;
/** The share of a ring from which 90 days show enough. A thinner stripe is hard to see. */
const MOVEMENT = 0.03;

/** What counts as recently settled. Rings that are shown together share one. */
interface Period {
  /** A date. Lists that give only years are compared by year. */
  from: string;
  /** In words, such as "in 2026". */
  text: string;
  /** What came earlier, in words. */
  before: string;
  isDays: boolean;
}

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
  problem: problem.id,
  fields: fieldsWithParents(index, problem),
  medical: index.medical.has(problem.id),
});

/** The day on which we saw a source settle a question that it had open, if we did. */
function daySeen(index: SiteIndex, current: Position, isSettled: (value: string) => boolean) {
  const before = (allPositions(index).get(current.statement_id) ?? []).filter(
    ({ source_id, observed_at }) =>
      source_id === current.source_id && observed_at < current.observed_at,
  );
  return isSettled(current.value) &&
    before.length > 0 &&
    !before.some(({ value }) => isSettled(value))
    ? current.observed_at.slice(0, 10)
    : null;
}

const allPositions = perIndex((index) => Map.groupBy(index.data.positions, (p) => p.statement_id));

const firstRead = (index: SiteIndex, source: string) =>
  index.runsBySource.get(source)?.at(-1)?.started_at ?? index.asOf;

/** The first of some dates. Without all of them we cannot tell which came first. */
const firstOf = (dates: readonly (string | null | undefined)[]) =>
  dates.every((date) => date) ? (dates.toSorted()[0] ?? null) : null;

const PROVED = new Set(['proved', 'solved_unspecified', 'independent']);
const isSolved = (value: string) => PROVED.has(value) || value === 'disproved';

const erdosProblems = (index: SiteIndex): Yardstick => ({
  slug: 'erdos',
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
      // The day from which the database gives the entry this status. Not always the day of the proof.
      on: firstOf(
        positions.filter(({ value }) => isSolved(value)).map(({ asserted_at }) => asserted_at),
      ),
    };
  }),
  split: (held, fell) => `${held} proved or solved, ${fell} disproved`,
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
  const pages = new Map(
    saidBy(index, 'exoplanet-eu').flatMap(({ positions, problem }) =>
      positions.map((position) => [
        index.recordVersions.get(position.source_record_version_id ?? '')?.source_record_id,
        problem,
      ]),
    ),
  );
  return {
    slug: 'planets',
    elsewhere: 'in the Extrasolar Planets Encyclopaedia at exoplanet.eu',
    unit: 'reported planets',
    onlyYears: true,
    entries: [...latest.values()].map(({ source_record_id, fields_json }) => {
      const { status, year } = planet.parse(fields_json);
      const isConfirmed = status === 'Confirmed';
      return {
        result: isConfirmed ? 'held' : status === 'Retracted' ? 'fell' : 'open',
        problem: pages.get(source_record_id) ?? null,
        fields,
        medical: false,
        on: isConfirmed ? year : null,
      };
    }),
    split: (held, fell) => `${held} confirmed, ${fell} withdrawn`,
  };
}

const isEstablished = (value: string) => value === 'confirmed';

const particles = (index: SiteIndex): Yardstick => ({
  slug: 'particles',
  unit: 'listed particles',
  entries: saidBy(index, 'particle-data-group').map(({ positions, ...place }) => ({
    ...place,
    on: positions.map((p) => daySeen(index, p, isEstablished)).find(Boolean) ?? null,
    result: positions.some(({ value }) => isEstablished(value)) ? 'held' : 'open',
  })),
  watchedFrom: firstRead(index, 'particle-data-group'),
  split: (held) => `${held} established. The list does not mark the ones that were ruled out`,
});

const approval = z.object({ decided_on: z.iso.date().nullable() });

const earlyApprovals = (index: SiteIndex): Yardstick => ({
  slug: 'approvals',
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
      on: date,
    };
  }),
  split: (held, fell) => `${held} confirmed, ${fell} withdrawn`,
});

const geneLinks = (index: SiteIndex): Yardstick => ({
  slug: 'genes',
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
      on: firstOf(
        positions
          .filter(({ value }) => value === 'confirmed' || value === 'refuted')
          .map(({ asserted_at }) => asserted_at),
      ),
    };
  }),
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
        .map(({ asserted_at }) => asserted_at?.slice(0, 4));
      entries.push({
        ...place,
        result: rule === 'E5' ? 'held' : 'fell',
        on: firstOf(years),
      });
    }
  }
  return {
    slug: 'studies',
    unit: 'repeated studies',
    onlyYears: true,
    entries,
    split: (held, fell) => `${held} found again, ${fell} not found again`,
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

/** A ring before we know which period it shares with the others. */
interface Draft {
  area: AreaSlug;
  /** Null for the ring of a whole area. */
  field: string | null;
  list: Yardstick;
  entries: readonly Entry[];
}

const isRecent = ({ result, on }: Entry, { from }: Period) =>
  result !== 'open' && !!on && on >= from.slice(0, on.length);

function daysOf(index: SiteIndex): Period {
  const from = new Date(Date.parse(index.asOf) - RECENT_DAYS * DAY).toISOString().slice(0, 10);
  return {
    from,
    text: `in the last ${RECENT_DAYS} days`,
    before: `more than ${RECENT_DAYS} days ago`,
    isDays: true,
  };
}

/**
 * A year younger than 90 days takes the one before with it, so that the stripes do not
 * vanish on the first of January.
 */
function yearOf(index: SiteIndex): Period {
  const year = daysOf(index).from.slice(0, 4);
  const isThisYear = index.asOf.startsWith(year);
  return {
    from: `${year}-01-01`,
    text: isThisYear ? `in ${year}` : `since January ${year}`,
    before: `before ${year}`,
    isDays: false,
  };
}

/**
 * The last 90 days when every list knows the day and enough was settled, and otherwise
 * this year.
 */
function periodFor(index: SiteIndex, drafts: readonly Draft[]): Period {
  const days = daysOf(index);
  const entries = drafts.flatMap((draft) => draft.entries);
  const recent = entries.filter((entry) => isRecent(entry, days)).length;
  const knowsDays = drafts.every(
    ({ list }) => !list.onlyYears && (!list.watchedFrom || list.watchedFrom <= days.from),
  );
  return knowsDays && recent >= MOVEMENT * entries.length ? days : yearOf(index);
}

/** Which entries each list has, so that a part of a ring can open the problems it counts. */
export function ringFiles(index: SiteIndex, rowOf: ReadonlyMap<string, number>) {
  const [days, year] = [daysOf(index), yearOf(index)];
  // See `RingFile` for the numbers.
  const codeOf = (entry: Entry) => {
    if (entry.result === 'open') return 0;
    if (isRecent(entry, days)) return 3;
    return isRecent(entry, year) ? 2 : 1;
  };
  return Object.values(yardsticks(index)).map(({ slug, unit, elsewhere, entries }) => {
    const missing = [0, 0, 0, 0];
    const rows: [number, number][] = [];
    for (const entry of entries) {
      const code = codeOf(entry);
      const row = rowOf.get(entry.problem ?? '');
      if (row === undefined) missing[code] = (missing[code] ?? 0) + 1;
      else rows.push([row, code]);
    }
    rows.sort(([a], [b]) => a - b);
    const file: RingFile = {
      unit,
      rows: toGaps(rows.map(([row]) => row)),
      codes: rows.map(([, code]) => code).join(''),
      periods: [year, days].map(({ text, before }) => ({ text, before })),
      missing,
      elsewhere: elsewhere ?? null,
    };
    return { slug, file };
  });
}

function shareOf({ area, field, list, entries }: Draft, period: Period): SettledShare {
  const { unit, split, watchedFrom } = list;
  const held = entries.filter(({ result }) => result === 'held').length;
  const fell = entries.filter(({ result }) => result === 'fell').length;
  const settled = held + fell;
  const fresh = entries.filter((entry) => isRecent(entry, period)).length;
  // What a list without dates settled before we first read it, nobody can place.
  const isDated = !watchedFrom || watchedFrom <= period.from;
  // The ring of an area leaves out the entries of others, so its lists have to as well.
  const to = (part?: string) =>
    hrefOf({
      ...EVERYTHING,
      field,
      ring: [list.slug, ...(part || !field ? [part ?? 'all'] : []), ...(field ? [] : [area])].join(
        '.',
      ),
    });
  const days = period.isDays ? '90' : '';
  const parts = [
    isDated
      ? (['done', settled - fresh, 'settled earlier', `earlier${days}`] as const)
      : (['done', settled, 'settled', 'settled'] as const),
    ['fresh', isDated ? fresh : null, 'recently settled', `recent${days}`] as const,
    ['rest', entries.length - settled, 'not settled', 'open'] as const,
  ];
  return {
    area,
    href: to(),
    settled,
    fresh: isDated ? fresh : 0,
    total: entries.length,
    unit,
    of: `of ${number(entries.length)} ${unit}`,
    period: period.text,
    parts: parts.map(([part, n, words, slug]) => ({
      part,
      text: n === null ? 'no recent dates yet' : `${number(n)} ${words}`,
      href: n ? to(slug) : null,
    })),
    split: split(number(held), number(fell)),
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
  const drafts = lists
    .map(([area, list]) => ({
      area,
      field: null,
      list,
      entries: list.entries.filter(({ fields }) =>
        [...fields].some((id) => areaOf(id)?.slug === area),
      ),
    }))
    .filter(({ entries }) => entries.length > 0);
  const period = periodFor(index, drafts);
  return drafts.map((draft) => shareOf(draft, period));
});

/** A percentage of fewer entries than this would mislead. */
export const LEAST_ENTRIES = 50;

export interface FieldShare extends SettledShare {
  field: string;
  name: string;
}

interface FieldDraft extends Draft {
  field: string;
  name: string;
}

const largestFirst = (a: FieldDraft, b: FieldDraft) =>
  b.entries.length - a.entries.length || a.name.localeCompare(b.name);

function draftsIn(index: SiteIndex, field: string, least: number): FieldDraft[] {
  const area = areaOf(field)?.slug;
  if (!area) return [];
  const { name } = must(index.fields, field);
  return Object.values(yardsticks(index))
    .map((list) => ({
      area,
      list,
      entries: list.entries.filter(({ fields }) => fields.has(field)),
      field,
      name,
    }))
    .filter(({ entries }) => entries.length >= Math.max(1, least));
}

/**
 * The rings of a field: its own first, and then those of its parts. Where one part holds
 * every entry, only the part is shown, because it says more.
 */
function fieldDrafts(index: SiteIndex, field: string, least = LEAST_ENTRIES): FieldDraft[] {
  const parts = fieldGroups(index)
    .flatMap(({ filter }) => filter.field ?? [])
    .filter((id) => index.fields.get(id)?.parent_id === field)
    .flatMap((id) => draftsIn(index, id, least))
    .toSorted(largestFirst);
  const own = draftsIn(index, field, least).filter(
    ({ list, entries }) =>
      !parts.some((part) => part.list === list && part.entries.length === entries.length),
  );
  return [...own.toSorted(largestFirst), ...parts];
}

const inWords = (drafts: readonly FieldDraft[], period: Period): FieldShare[] =>
  drafts.map((draft) => ({
    ...shareOf(draft, period),
    field: draft.field,
    name: draft.name,
  }));

export function fieldShares(index: SiteIndex, field: string, least?: number): FieldShare[] {
  const drafts = fieldDrafts(index, field, least);
  return inWords(drafts, periodFor(index, drafts));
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
  if (field.includes('/') || fieldDrafts(index, field).length > 0) return null;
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
  const byField = new Map([...present].flatMap((id) => (id ? [[id, fieldDrafts(index, id)]] : [])));
  const period = periodFor(index, [...byField.values()].flat());
  const areas = AREAS.map(({ slug, name, fields }): AreaShares => {
    const seen = new Set<string>();
    const shares = fields
      .flatMap((id) => inWords(byField.get(id) ?? [], period))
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
    period: period.text,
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
