import {
  defineAdapter,
  isNamedPeriod,
  nameActor,
  type ParsedRecord,
  periodFacts,
  periodKey,
  type RawItem,
} from '@whatssettled/adapter-kit';
import {
  formatSpan,
  fromIsoYear,
  parseSpan,
  type Span,
  slugify,
  spansOverlap,
  type YearRange,
} from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const boundary = z.object({
  label: z.string().default(''),
  in: z
    .object({
      year: z.coerce.number().int().optional(),
      earliestYear: z.coerce.number().int().optional(),
      latestYear: z.coerce.number().int().optional(),
    })
    .default({}),
});
const person = z.object({ name: z.string().optional() });
const workSchema = z.object({
  title: z.string().optional(),
  citation: z.string().optional(),
  yearPublished: z.coerce.string().optional(),
  creators: z.array(person).optional(),
  contributors: z.array(person).optional(),
});
const periodSchema = z.object({
  id: z.string(),
  label: z.string().min(1),
  start: boundary,
  stop: boundary,
  spatialCoverage: z.array(z.object({ label: z.string() })).default([]),
  spatialCoverageDescription: z.string().optional(),
  derivedFrom: z.unknown().optional(),
});
type Period = z.output<typeof periodSchema>;
const datasetSchema = z.object({
  authorities: z.record(
    z.string(),
    z.object({
      source: workSchema.extend({ partOf: workSchema.optional() }),
      periods: z.record(z.string(), periodSchema).default({}),
    }),
  ),
});

const fieldsSchema = z.object({
  places: z.array(z.string()).min(1),
  /** The area in the author's words, when that is narrower than the places. */
  area: z.string().nullable(),
  by: z.string(),
  year: z.string().nullable(),
  work: z.string(),
  span: z.string(),
});
type Fields = z.output<typeof fieldsSchema>;

/** "2670 BC", "ca. 2670 B.C.E.", "AD 14" and "-2670", but not "17th century" or "3000 BP". */
const PLAIN_YEAR =
  /^(?:c\.|ca\.?|circa|about)? ?(?:(-?\d+)|(\d+) ?(B\.?C\.?(?:E\.?)?)|A\.?D\.? ?(\d+)|(\d+) ?(?:A\.?D\.?|C\.?E\.?))$/i;

/**
 * The year as the author wrote it, when that is a plain year. PeriodO's own number can
 * be a year off, because some of its editors typed 2670 BC as the ISO year -2670.
 */
function writtenYear(label: string): number | null {
  const match = PLAIN_YEAR.exec(label.trim());
  if (!match) return null;
  const [, bare, before, , ad, after] = match;
  if (before) return -Number(before);
  const year = Number(bare ?? ad ?? after);
  return year === 0 ? null : year;
}

/** Years counted back from today come out as 498051 BC, which nobody claims to know. */
function rounded(year: number): number {
  const step = year < -20_000 ? 500 : year < -3000 ? 50 : 1;
  return Math.round(year / step) * step;
}

function rangeOf({ label, in: iso }: z.output<typeof boundary>): YearRange | null {
  const first = iso.year ?? iso.earliestYear;
  const last = iso.year ?? iso.latestYear;
  if (first === undefined || last === undefined || first > last) return null;
  const written = writtenYear(label);
  const year = fromIsoYear(first);
  // A larger gap means that the label counts in another way, such as "1450" before Christ.
  if (first === last && written !== null && Math.abs(written - year) <= 1)
    return [written, written];
  return [rounded(year), rounded(fromIsoYear(last))];
}

function spanOf({ start, stop }: Period): string | null {
  const [from, until] = [rangeOf(start), rangeOf(stop)];
  return from && until && from[0] <= until[1] ? formatSpan({ start: from, end: until }) : null;
}

/** "King, Philip J." becomes "King". A name without a comma can be an institute's. */
function shortName(name: string): string {
  return (name.split(/[,:]/)[0] ?? name).trim().replace(/\.$/, '');
}

function authorsOf(work: z.output<typeof workSchema>): string[] {
  const people = work.creators?.length ? work.creators : (work.contributors ?? []);
  return people.flatMap(({ name }) => (name ? [shortName(name)] : []));
}

function citation(names: readonly string[], work: string): string {
  const [first, second, ...more] = names;
  if (!first) return work;
  if (!second) return first;
  return more.length > 0 ? `${first} and others` : `${first} and ${second}`;
}

/** The author's area, unless it only repeats the places. */
function areaOf({ spatialCoverageDescription: area, spatialCoverage: places }: Period) {
  if (!area) return null;
  const listed = new Set(places.map(({ label }) => slugify(label)));
  return area.split(/,| and /).every((part) => listed.has(slugify(part))) ? null : area.trim();
}

interface Definition {
  readonly key: string;
  readonly authors: readonly string[];
  readonly record: ParsedRecord & { fields: Fields };
}

/** Two books by one author are one view, and so are "Inrap" and "Inrap, Institut national". */
function sharesAuthor(a: Definition, b: Definition): boolean {
  return a.authors.some((x) =>
    b.authors.some((y) => `${x}-`.startsWith(`${y}-`) || `${y}-`.startsWith(`${x}-`)),
  );
}

function readDefinitions(item: RawItem): Definition[] {
  const { authorities } = datasetSchema.parse(JSON.parse(item.body));
  return Object.values(authorities).flatMap(({ source, periods }) => {
    const { partOf = {}, ...own } = source;
    const people = authorsOf(own).length > 0 ? authorsOf(own) : authorsOf(partOf);
    const work = own.title ?? partOf.title ?? own.citation ?? 'Untitled work';
    const year = /^\d{4}$/.exec(own.yearPublished ?? partOf.yearPublished ?? '')?.[0] ?? null;
    return Object.values(periods).flatMap((period): Definition[] => {
      const places = period.spatialCoverage.map(({ label }) => label);
      const span = spanOf(period);
      // A definition taken over from another one is not a second view.
      if (!span || !isNamedPeriod(period.label) || places.length === 0 || period.derivedFrom)
        return [];
      const area = areaOf(period);
      return [
        {
          key: periodKey(period.label, places, area),
          authors: (people.length > 0 ? people : [work]).map((name) => slugify(name)),
          record: {
            native_id: period.id,
            url: `https://n2t.net/ark:/99152/${period.id}`,
            title: period.label.trim(),
            fields: { places, area, by: citation(people, work), year, work, span },
          },
        },
      ];
    });
  });
}

function spanIn({ record }: Definition): Span {
  const span = parseSpan(record.fields.span);
  if (!span) throw new Error(`${record.native_id} has dates we cannot read`);
  return span;
}

/**
 * "2150" for the end of the Old Kingdom is a minus sign that somebody forgot. It shows
 * when another author has nearly the same year before Christ.
 */
function hasLostSign(definition: Definition, others: readonly Definition[]): boolean {
  const own = spanIn(definition);
  return others.some((other) =>
    (['start', 'end'] as const).some((edge) => {
      const [year] = own[edge];
      const [theirs] = spanIn(other)[edge];
      return year > 500 && Math.abs(year + theirs) <= 100;
    }),
  );
}

/** The newest definition of each author, for the periods that at least two authors date. */
function parseDataset(item: RawItem): ParsedRecord[] {
  const byKey = new Map<string, Definition[]>();
  const newestFirst = readDefinitions(item).sort((a, b) =>
    (a.record.fields.year ?? '') < (b.record.fields.year ?? '') ? 1 : -1,
  );
  for (const definition of newestFirst) {
    const kept = byKey.get(definition.key) ?? [];
    if (!kept.some((other) => sharesAuthor(other, definition))) kept.push(definition);
    byKey.set(definition.key, kept);
  }
  return [...byKey.values()].flatMap((all) => {
    const definitions = all.filter((each) => !hasLostSign(each, all));
    // China had two dynasties named Jin. Dates that never overlap are about two periods.
    const isCompared = definitions.length > 1 && spansOverlap(definitions.map(spanIn));
    return isCompared ? definitions.map(({ record }) => record) : [];
  });
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  parse: parseDataset,
  shapeOf: (item) => Object.values(datasetSchema.parse(JSON.parse(item.body)).authorities),

  emit(record) {
    const { places, area, by, year, span } = fieldsSchema.parse(record.fields);
    return periodFacts({
      name: record.title ?? record.native_id,
      places,
      area,
      span,
      url: record.url,
      published: year,
      author: nameActor(by, 'team'),
      license: 'CC0-1.0',
      opens: true,
    });
  },

  guards: { minRecords: 300, maxChangePct: 10, maxGonePct: 5 },
});
