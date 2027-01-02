import type { Position, Problem, Statement } from '@whatssettled/core';
import { z } from 'zod';
import type { RingFile } from '../explore/files.ts';
import { SERIES, type SeriesSlug } from '../explore/series.ts';
import { EVERYTHING, hrefOf } from '../explore/state.ts';
import type { AreaSlug } from './area-names.ts';
import { AREAS, areaOf } from './areas.ts';
import { must, type SiteIndex } from './dataset.ts';
import { groupsOf, MOST_WITHOUT_GROUPS } from './groups.ts';
import { activeProblems, fieldGroups, fieldsWithParents } from './lists.ts';
import { perIndex } from './per-index.ts';
import { seriesOf } from './series.ts';
import { headlineOf, leadStatements } from './status.ts';
import { familyOf } from './status-groups.ts';
import { statusOfRule } from './status-kinds.ts';

/** Previously settled, recently settled, or not settled. */
type Part = 'done' | 'fresh' | 'rest';

/** How many of the problems on this site have a clear answer, in an area or a field. */
export interface SettledShare {
  /**
   * Everything with a clear answer, yes or no. Like `fresh` and `total`, this counts the
   * collections in groups, so it is only good for a percentage.
   */
  settled: number;
  /** The part of it that was settled recently. */
  fresh: number;
  total: number;
  /** How many problems there really are, in words. */
  problems: string;
  count: number;
  /** What "recently" means here, such as "in 2026". */
  period: string;
  /** The list of everything it counts. */
  href: string;
  /** The list of its settled problems, earlier and recent. */
  settledHref: string;
  /** The parts of the ring, in the same words everywhere. */
  parts: { part: Part; text: string; count: number; href: string | null }[];
  /** How the share grew, for the charts on Progress. */
  history: History;
  /** Some problems are about health, so the page has to say that it gives no advice. */
  medical: boolean;
}

/** The first year of the charts. Few answers have an earlier date. */
export const FIRST_YEAR = 2000;

/** In percent of today's problems, because few sources say when a question was asked. */
export interface History {
  /** Settled in a year that nobody gives. It counts from the start. */
  undated: number;
  /** Settled by the end of each year since `FIRST_YEAR`, without `undated`. The last is today. */
  years: number[];
}

export interface AreaShare extends SettledShare {
  area: AreaSlug;
}

export interface FieldShare extends SettledShare {
  field: string;
  name: string;
}

interface Entry {
  isSettled: boolean;
  /** The day or the year it was settled. Null when nobody says. */
  on: string | null;
  /**
   * The year of `on`, or else a good guess at it. Only the charts through the years use it, so
   * that a guess never makes an answer recent.
   */
  year: number | null;
  /** Its fields and every field above them. */
  fields: ReadonlySet<string>;
  medical: boolean;
  /** The collection it belongs to, as `seriesOf` gives it. */
  series: number;
  /** The group of its collection that counts as one problem. */
  group: string | null;
  /** As how much of a problem it counts when it has no group. */
  weight: number;
}

/** What a ring counts: one problem, or one group of a collection. */
type Unit = Pick<Entry, 'isSettled' | 'on' | 'year' | 'weight'>;

export const inProblems = (n: number) =>
  `${n.toLocaleString('en-US')} problem${n === 1 ? '' : 's'}`;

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
  /** The year of the data. */
  thisYear: number;
}

/** The families of statuses that mean a clear answer, yes or no. */
const SETTLED: ReadonlySet<string | undefined> = new Set(['settled', 'held-up', 'did-not-hold-up']);

const statusOf = (index: SiteIndex, statement: Statement) =>
  statusOfRule(headlineOf(index, statement).headline_rule).slug;

/** What a list says of a question that waits for an answer, or for someone to accept one. */
const STILL_OPEN = ['open', 'stated_open', 'claimed', 'prize_undecided'];

/** What a source says as long as it does not call a question settled. */
const UNSETTLED = new Set([
  ...STILL_OPEN,
  'candidate',
  'disputed',
  'argued',
  'reported',
  'unlikely',
  'inconclusive',
  'mixed',
  'partly_settled',
  'approved_early',
  'no_attack_listed',
]);

/**
 * A computer can pass a proof of something else than the question, so a checked claim does not
 * settle what a list still calls open. The Riemann hypothesis is one of these.
 */
function isSettledPart(index: SiteIndex, statement: Statement): boolean {
  const positions = index.positionsByStatement.get(statement.id) ?? [];
  return (
    SETTLED.has(familyOf(statusOf(index, statement))?.slug) &&
    !positions.some(({ value }) => STILL_OPEN.includes(value))
  );
}

const planet = z.object({ year: z.string().nullable() });
const notebook = z.object({ solution: z.string().nullable() });
const approval = z.object({ decided_on: z.iso.date().nullable() });
const ceramic = z.object({ tried: z.string() });
const SOLVED_IN = /\b(\d{4})$/;
const scheduled = z.object({ on: z.string().nullable() });
const inYear = z.object({ year: z.string().nullable() });
const inYears = z.object({ years: z.string().nullable() });
const opinion = z.object({ opinion: z.string().nullable() });
const described = z.object({ authority: z.string().nullable() });
const mineral = z.object({ year: z.string().nullable(), approval: z.string().nullable() });
const rediscovery = z.object({ found: z.string().nullable() });

type DateOf = (position: Position, fields: unknown) => string | null;
const itsOwnDate: DateOf = ({ asserted_at }) => asserted_at?.slice(0, 10) ?? null;

/** The first or the last year in a text, such as 2001 in "1968–2001". */
const yearIn = (text: string | null, at: 0 | -1 = 0) =>
  text?.match(/\b(?:1[5-9]|20)\d\d\b/g)?.at(at) ?? null;
const itsYear: DateOf = (_, fields) => yearIn(inYear.parse(fields).year);
const itsLastYear: DateOf = (_, fields) => yearIn(inYears.parse(fields).years, -1);
/** When the species was first described. The lists do not say when they accepted it. */
const itsDescription: DateOf = (_, fields) => yearIn(described.parse(fields).authority);
/** Its first description, or else its approval by the association of mineralogists. */
const itsApproval: DateOf = (_, fields) => {
  const { year, approval } = mineral.parse(fields);
  return yearIn(year) ?? /^IMA(\d{4})-/.exec(approval ?? '')?.[1] ?? null;
};

/**
 * The sources that say when a question was settled. The dates of the others are missing, or
 * are those of the last edit, so what they settled counts as earlier.
 */
const DATES: Readonly<Record<string, DateOf>> = {
  // The day from which the database gives this status. Not always the day of the proof.
  'erdos-db': itsOwnDate,
  gencc: itsOwnDate,
  'ngcc-dev': itsOwnDate,
  'nobel-physics': itsOwnDate,
  'nobel-chemistry': itsOwnDate,
  'nobel-medicine': itsOwnDate,
  'ics-chart': itsOwnDate,
  alab: itsOwnDate,
  'arc-melting': itsOwnDate,
  synthesizability: itsOwnDate,
  'high-entropy-carbides': itsOwnDate,
  'high-entropy-oxides': itsOwnDate,
  'scheduling-benchmarks': itsOwnDate,
  'exact-numbers': itsOwnDate,
  'salesman-tours': itsOwnDate,
  // The end of the war, and the day on which the office closed the case.
  'armed-conflicts': itsOwnDate,
  'uk-competition-cases': itsOwnDate,
  'device-recalls': itsOwnDate,
  'gras-notices': itsOwnDate,
  'us-supreme-court': itsOwnDate,
  // Its table repeats what older papers found, without saying when.
  'high-entropy-ceramics': (position, fields) =>
    ceramic.parse(fields).tried === 'this paper' ? itsOwnDate(position, fields) : null,
  'exoplanet-eu': ({ value }, fields) => (value === 'confirmed' ? planet.parse(fields).year : null),
  'fda-early-approvals': (_, fields) => approval.parse(fields).decided_on,
  'nasa-exoplanets': ({ value }, fields) =>
    value === 'confirmed' ? (planet.safeParse(fields).data?.year ?? null) : null,
  'deciphered-scripts': itsYear,
  'solved-conjectures': itsYear,
  'solved-games': itsYear,
  // The first counterexample settled Hilbert's 14th problem. The list goes on to later ones.
  'famous-lists': (position, fields) =>
    position.source_record_version_id?.startsWith('famous-lists:hilbert-14@')
      ? '1958'
      : itsLastYear(position, fields),
  'solved-physics': itsLastYear,
  'scheduling-theory': (_, fields) => scheduled.parse(fields).on,
  // The number of the opinion starts with its year.
  'eu-health-claims': (_, fields) => yearIn(opinion.parse(fields).opinion),
  'rediscovered-species': (_, fields) => yearIn(rediscovery.parse(fields).found),
  'bird-lists': itsDescription,
  'marine-species': itsDescription,
  'mammal-diversity': itsYear,
  minerals: itsApproval,
  // The day of the study, the report or the decision that answered the question.
  'accident-investigations': itsOwnDate,
  'body-reviews': itsOwnDate,
  'chemical-accidents': itsOwnDate,
  civic: itsOwnDate,
  'clingen-variants': itsOwnDate,
  'community-guide': itsOwnDate,
  'conservation-actions': itsOwnDate,
  'computing-reviews': itsOwnDate,
  'culture-answers': itsOwnDate,
  'earth-answers': itsOwnDate,
  'earth-reviews': itsOwnDate,
  'ema-decisions': itsOwnDate,
  'engineering-answers': itsOwnDate,
  'engineering-reviews': itsOwnDate,
  'environment-reviews': itsOwnDate,
  'forensic-methods': itsOwnDate,
  'grammar-universals': itsOwnDate,
  'health-reviews': itsOwnDate,
  'life-reviews': itsOwnDate,
  'looted-art': itsOwnDate,
  'medical-reversals': itsOwnDate,
  'nasa-sentry': itsOwnDate,
  'physical-reviews': itsOwnDate,
  'policy-reviews': itsOwnDate,
  'power-failures': itsOwnDate,
  'rebuilt-models': itsOwnDate,
  'research-methods': itsOwnDate,
  'road-safety': itsOwnDate,
  'settled-debates': itsOwnDate,
  'society-reviews': itsOwnDate,
  'solar-cells': itsOwnDate,
  'solid-reactions': itsOwnDate,
  'spoliation-panel': itsOwnDate,
  uspstf: itsOwnDate,
  'va-dod-guidelines': itsOwnDate,
  'verified-programs': itsOwnDate,
  vibemathed: itsOwnDate,
  'weather-attribution': itsOwnDate,
  'world-bank-projects': itsOwnDate,
  'wwc-guides': itsOwnDate,
  kourovka: (_, fields) => SOLVED_IN.exec(notebook.parse(fields).solution ?? '')?.[1] ?? null,
};

/** Days on which a source was filled in bulk. They say nothing about when a question was settled. */
const BULK_DAYS: Readonly<Record<string, readonly string[]>> = {
  'erdos-db': ['2025-08-31'],
  gencc: ['2015-07-22', '2025-01-17'],
  // It copies the day from the Erdős list.
  vibemathed: ['2025-08-31'],
};

/** The first of some dates. Without all of them we cannot tell which came first. */
const firstOf = (dates: readonly (string | null)[]) =>
  dates.every((date) => date) ? (dates.toSorted()[0] ?? null) : null;

const allPositions = perIndex((index) => Map.groupBy(index.data.positions, (p) => p.statement_id));

/** The day on which we saw a source settle a question that it had open, if we did. */
function daySeen(index: SiteIndex, now: Position): string | null {
  const before = (allPositions(index).get(now.statement_id) ?? []).filter(
    ({ source_id, observed_at }) => source_id === now.source_id && observed_at < now.observed_at,
  );
  return before.length > 0 && before.every(({ value }) => UNSETTLED.has(value))
    ? now.observed_at.slice(0, 10)
    : null;
}

function datesInLists(index: SiteIndex, statement: Statement): string[] {
  const settling = (index.positionsByStatement.get(statement.id) ?? []).filter(
    ({ value }) => !UNSETTLED.has(value),
  );
  return [...Map.groupBy(settling, ({ source_id }) => source_id)].flatMap(([source, positions]) => {
    const dateOf = DATES[source];
    const dates = positions.map((position) => {
      const date = dateOf
        ? dateOf(
            position,
            index.recordVersions.get(position.source_record_version_id ?? '')?.fields_json,
          )
        : daySeen(index, position);
      return date && BULK_DAYS[source]?.includes(date) ? null : date;
    });
    return firstOf(dates) ?? [];
  });
}

/** What settles a question that no list has to settle, by its status. */
const CHECKS: Readonly<Record<string, readonly string[]>> = {
  'independently-checked': ['machine_checked passed'],
  'found-again': ['replicated passed', 'reproduced passed'],
  'not-found-again': ['replicated failed', 'reproduced failed'],
  retracted: ['retracted retracted'],
};

const repeatStudy = z.object({ repeat: z.string(), shares_authors: z.boolean().nullable() });

function datesOfChecks(index: SiteIndex, statement: Statement, status: string): string[] {
  const wanted = CHECKS[status];
  if (!wanted) return [];
  const claims = (index.claimLinksByStatement.get(statement.id) ?? []).map((l) => l.claim_id);
  const dates = claims.flatMap((claim) => {
    const claimants = new Set((index.actorsByClaim.get(claim) ?? []).map((a) => a.actor_id));
    const repeats = new Map(
      (index.evidenceByClaim.get(claim) ?? []).flatMap(({ id, details_json }) => {
        const read = repeatStudy.safeParse(details_json);
        return read.success ? [[id, read.data]] : [];
      }),
    );
    return (index.assertionsByClaim.get(claim) ?? []).flatMap((assertion) => {
      const { dimension, value, actor_id, evidence_id, asserted_at } = assertion;
      if (!wanted.includes(`${dimension} ${value}`)) return [];
      if (dimension === 'machine_checked' && claimants.has(actor_id)) return [];
      const repeat = repeats.get(evidence_id ?? '');
      // The headline leaves out repeats by the study's own authors, so this does too.
      if (repeat?.shares_authors) return [];
      // The list of repeated studies gives only years.
      return [asserted_at?.slice(0, repeat ? 4 : 10) ?? null];
    });
  });
  return [firstOf(dates) ?? []].flat();
}

/** A problem with several main parts is settled when the last one is. */
export function isSettledProblem(index: SiteIndex, problem: Problem): boolean {
  const parts = leadStatements(index, problem.id);
  return parts.length > 0 && parts.every((part) => isSettledPart(index, part));
}

function settledOn(index: SiteIndex, statement: Statement): string | null {
  const checks = datesOfChecks(index, statement, statusOf(index, statement));
  return [...checks, ...datesInLists(index, statement)].toSorted()[0] ?? null;
}

function entryOf(index: SiteIndex, problem: Problem): Omit<Entry, 'group' | 'weight'> {
  const parts = leadStatements(index, problem.id);
  const isSettled = isSettledProblem(index, problem);
  const dates = isSettled ? parts.map((part) => settledOn(index, part)) : [];
  const on = dates.every((date) => date) ? (dates.toSorted().at(-1) ?? null) : null;
  const guessed = isSettled ? index.guessedYearByProblem.get(problem.id) : undefined;
  return {
    isSettled,
    on,
    year: on ? Number(on.slice(0, 4)) : (guessed ?? null),
    fields: fieldsWithParents(index, problem),
    medical: index.medical.has(problem.id),
    series: seriesOf(index, problem),
  };
}

/** Every problem with a page, in the order of the catalog. */
const allEntries = perIndex((index): Entry[] => {
  const problems = activeProblems(index);
  const entries: Entry[] = problems.map((problem) => ({
    ...entryOf(index, problem),
    group: null,
    weight: 1,
  }));
  const places = Map.groupBy(entries.keys(), (i) => entries[i]?.series ?? 0);
  for (const [series, members] of places) {
    if (series === 0) continue;
    const groups = groupsOf(
      index,
      series,
      members.flatMap((i) => problems[i] ?? []),
    );
    for (const [at, i] of members.entries()) {
      const entry = entries[i];
      if (!entry) continue;
      entry.group = groups?.[at] ?? null;
      if (!groups) entry.weight = Math.min(1, MOST_WITHOUT_GROUPS / members.length);
    }
  }
  return entries;
});

/** The year that a source gives for the answer to a settled question. Never a guess. */
export function yearOfAnswer(index: SiteIndex, problem: Problem): number | null {
  const { on } = entryOf(index, problem);
  return on ? Number(on.slice(0, 4)) : null;
}

/** Settled questions of which nobody says when. Entries of a collection are left out. */
export const settledWithoutYear = perIndex((index): Problem[] => {
  const entries = allEntries(index);
  return activeProblems(index).filter((_, i) => {
    const entry = entries[i];
    return entry?.isSettled && entry.year === null && entry.series === 0;
  });
});

/**
 * A group is settled when all its entries are, and was so on the last of their dates. With fewer
 * dates than this share of its entries, that day would be a guess.
 */
const DATED = 0.9;
function unitsOf(entries: readonly Entry[]): Unit[] {
  const groups = Map.groupBy(entries, ({ group }) => group);
  return [...groups].flatMap(([group, members]) => {
    if (group === null) return members;
    const isSettled = members.every((entry) => entry.isSettled);
    const enough = isSettled ? DATED * members.length : Number.POSITIVE_INFINITY;
    const days = members.flatMap(({ on }) => on ?? []).toSorted();
    const years = members.flatMap(({ year }) => year ?? []);
    return {
      isSettled,
      on: days.length >= enough ? (days.at(-1) ?? null) : null,
      year: years.length >= enough ? Math.max(...years) : null,
      weight: 1,
    };
  });
}

const weigh = (units: readonly Unit[]) => units.reduce((sum, { weight }) => sum + weight, 0);

/** Every problem in the last year is settled by today, also when a source dates it later. */
function historyOf(units: readonly Unit[], thisYear: number): History {
  const total = weigh(units);
  const percent = (some: readonly Unit[]) => Math.round((1000 * weigh(some)) / total) / 10;
  const settled = units.filter(({ isSettled }) => isSettled);
  const dated = settled.filter(({ year }) => year !== null);
  const years = Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
  return {
    undated: percent(settled.filter(({ year }) => year === null)),
    years: years.map((year) =>
      percent(dated.filter((unit) => year === thisYear || (unit.year ?? year) <= year)),
    ),
  };
}

const isRecent = ({ on }: Unit, { from }: Period) => !!on && on >= from.slice(0, on.length);

function daysOf(index: SiteIndex): Period {
  return {
    from: new Date(Date.parse(index.asOf) - RECENT_DAYS * DAY).toISOString().slice(0, 10),
    text: `in the last ${RECENT_DAYS} days`,
    before: `more than ${RECENT_DAYS} days ago`,
    thisYear: Number(index.asOf.slice(0, 4)),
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
    thisYear: Number(index.asOf.slice(0, 4)),
  };
}

const isOnlyYear = ({ on }: Unit) => on?.length === 4;

/**
 * The last 90 days when enough was settled in them and every recent answer has a day, and
 * otherwise this year.
 */
function periodFor(index: SiteIndex, entries: readonly Entry[]): Period {
  const [days, year] = [daysOf(index), yearOf(index)];
  const units = unitsOf(entries);
  const recent = units.filter((unit) => isRecent(unit, days));
  const knowsDays = !units.some((unit) => isOnlyYear(unit) && isRecent(unit, year));
  return knowsDays && weigh(recent) >= MOVEMENT * weigh(units) ? days : year;
}

/** The part of a ring that each problem of the catalog belongs to. */
export function ringFile(index: SiteIndex): RingFile {
  const [days, year] = [daysOf(index), yearOf(index)];
  const codeOf = (entry: Entry) => {
    if (!entry.isSettled) return 0;
    // A year alone cannot say that it was in the last 90 days.
    if (isRecent(entry, days) && !isOnlyYear(entry)) return 3;
    return isRecent(entry, year) ? 2 : 1;
  };
  return {
    codes: allEntries(index).map(codeOf).join(''),
    periods: [year, days].map(({ text, before }) => ({ text, before })),
  };
}

function shareOf(
  entries: readonly Entry[],
  period: Period,
  place: { field: string; kind?: SeriesSlug } | { area: AreaSlug } | 'everything',
): SettledShare {
  const settled = entries.filter(({ isSettled }) => isSettled);
  const fresh = settled.filter((entry) => isRecent(entry, period));
  // The ring of one collection is about its entries, so there each of them counts.
  const isCollection = place !== 'everything' && 'kind' in place;
  const units = isCollection ? entries.map((entry) => ({ ...entry, weight: 1 })) : unitsOf(entries);
  const settledUnits = units.filter(({ isSettled }) => isSettled);
  const share = {
    settled: weigh(settledUnits),
    fresh: weigh(settledUnits.filter((unit) => isRecent(unit, period))),
    total: weigh(units),
  };
  const field = place !== 'everything' && 'field' in place ? place : null;
  const area = place !== 'everything' && 'area' in place ? `.${place.area}` : '';
  const to = (part: string) => hrefOf({ ...EVERYTHING, ...field, ring: `${part}${area}` });
  const days = period.text.includes('days') ? '90' : '';
  const parts = [
    ['done', settled.length - fresh.length, 'previously settled', `earlier${days}`],
    ['fresh', fresh.length, 'recently settled', `recent${days}`],
    ['rest', entries.length - settled.length, 'not settled', 'open'],
  ] as const;
  const percents = percentsOf(share);
  const sizes = {
    done: share.settled - share.fresh,
    fresh: share.fresh,
    rest: share.total - share.settled,
  };
  return {
    href: area ? to('all') : hrefOf({ ...EVERYTHING, ...field }),
    settledHref: to('settled'),
    ...share,
    problems: inProblems(entries.length),
    count: entries.length,
    history: historyOf(units, period.thisYear),
    period: period.text,
    parts: parts.map(([part, n, words, slug]) => ({
      part,
      text: `${n > 0 ? inWords(sizes[part], share.total, percents[part]) : '0%'} ${words}`,
      count: n,
      href: n > 0 ? to(slug) : null,
    })),
    medical: entries.some(({ medical }) => medical),
  };
}

/** The rings of the home page. A problem in two areas counts in both, as in the lists. */
export const areaShares = perIndex((index): AreaShare[] => {
  const all = allEntries(index);
  const period = periodFor(index, all);
  return AREAS.map(({ slug }) => ({
    area: slug,
    entries: all.filter(({ fields }) => [...fields].some((id) => areaOf(id)?.slug === slug)),
  }))
    .filter(({ entries }) => entries.length > 0)
    .map(({ area, entries }) => ({ area, ...shareOf(entries, period, { area }) }));
});

/** Every problem on the site once, counted as in the rings. Only good for a percentage. */
export const overallShare = perIndex((index): Pick<SettledShare, 'settled' | 'total'> => {
  const units = unitsOf(allEntries(index));
  return { settled: weigh(units.filter(({ isSettled }) => isSettled)), total: weigh(units) };
});

/** Every problem on the site, with the period of the other shares on Progress. */
export const everyShare = perIndex((index): SettledShare => {
  const entries = allEntries(index);
  return shareOf(entries, periodFor(index, entries), 'everything');
});

/** The same without groups, where a collection of thousands counts thousands of times. */
export const plainShare = perIndex((index): Pick<SettledShare, 'settled' | 'total'> => {
  const entries = allEntries(index);
  return { settled: entries.filter(({ isSettled }) => isSettled).length, total: entries.length };
});

/** A percentage of fewer problems than this would say nothing. */
export const LEAST_PROBLEMS = 5;

const entriesByField = perIndex((index) => {
  const byField = new Map<string, Entry[]>();
  for (const entry of allEntries(index)) {
    for (const id of entry.fields) {
      const list = byField.get(id);
      if (list) list.push(entry);
      else byField.set(id, [entry]);
    }
  }
  return byField;
});

function sharesOf(index: SiteIndex, fields: readonly string[], period: Period): FieldShare[] {
  return fields.map((field) => ({
    field,
    name: must(index.fields, field).name,
    ...shareOf(entriesByField(index).get(field) ?? [], period, { field }),
  }));
}

interface FieldShares {
  own: FieldShare | null;
  /** Its large collections, on the page of a field without parts. */
  collections: FieldShare[];
}

/** The rings of the collections in a field, which show the share of their entries. */
function collectionsIn(field: string, own: readonly Entry[], period: Period): FieldShare[] {
  return [...Map.groupBy(own, ({ series }) => series)]
    .filter(([series, entries]) => series > 0 && entries.length >= LEAST_PROBLEMS)
    .toSorted(([, a], [, b]) => b.length - a.length)
    .flatMap(([series, entries]) => {
      const kind = SERIES[series - 1];
      if (!kind) return [];
      const name = `${kind.name.charAt(0).toUpperCase()}${kind.name.slice(1)}`;
      return [{ field, name, ...shareOf(entries, period, { field, kind: kind.slug }) }];
    });
}

/** The ring of a field. Its parts are filters beside its list, so they have none there. */
export function fieldShares(index: SiteIndex, field: string): FieldShares {
  const own = entriesByField(index).get(field) ?? [];
  if (own.length < LEAST_PROBLEMS) return { own: null, collections: [] };
  const period = periodFor(index, own);
  // A part that holds the whole field adds nothing.
  const hasParts = fieldGroups(index).some(
    ({ filter, problems }) =>
      filter.field &&
      index.fields.get(filter.field)?.parent_id === field &&
      problems.length < own.length,
  );
  return {
    own: sharesOf(index, [field], period)[0] ?? null,
    collections: hasParts ? [] : collectionsIn(field, own, period),
  };
}

/** The ring of every whole field, by area and the largest first. */
export const allShares = perIndex((index) => {
  const present = fieldGroups(index).flatMap(({ filter, problems }) =>
    filter.field && !filter.field.includes('/')
      ? [{ id: filter.field, isLarge: problems.length >= LEAST_PROBLEMS }]
      : [],
  );
  const period = periodFor(index, allEntries(index));
  const areas = AREAS.map(({ slug, name }) => ({
    slug,
    name,
    shares: sharesOf(
      index,
      present.filter(({ id, isLarge }) => isLarge && areaOf(id)?.slug === slug).map(({ id }) => id),
      period,
    ),
  })).filter(({ shares }) => shares.length > 0);
  return {
    period: period.text,
    areas,
    tooFew: present
      .filter(({ isLarge }) => !isLarge)
      .map(({ id }) => ({ id, name: must(index.fields, id).name })),
  };
});

/** Never 0% or 100% by rounding alone, because those say "nothing" and "everything". */
export function percentSettled({ settled, total }: Pick<SettledShare, 'settled' | 'total'>) {
  if (settled === 0 || settled === total) return settled === 0 ? 0 : 100;
  return Math.min(99, Math.max(1, Math.round((100 * settled) / total)));
}

/**
 * Below half a percent it says "<1%", and from there a whole number, at least 1%. Something
 * that exists never shows as 0%, also when groups leave nothing of it.
 */
const inWords = (size: number, total: number, percent: number) =>
  size / total < 0.005 ? '<1%' : `${Math.max(1, percent)}%`;

/** The settled share as people read it. For the length of a bar, use the number. */
export function settledText(share: Pick<SettledShare, 'settled' | 'total'>) {
  return share.settled === 0 ? '0%' : inWords(share.settled, share.total, percentSettled(share));
}

/** Whole numbers that add up to 100, and to what the ring says. */
function percentsOf(share: Pick<SettledShare, 'settled' | 'fresh' | 'total'>) {
  const settled = percentSettled(share);
  const fresh = Math.min(settled, Math.round((100 * share.fresh) / share.total));
  return { done: settled - fresh, fresh, rest: 100 - settled };
}
