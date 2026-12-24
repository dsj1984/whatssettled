/**
 * Dates of historical periods, kept as text that people can read and we can compare.
 * Years are counted as historians do: -1 is 1 BC, 1 is AD 1, and there is no year 0.
 */

/** A year, or the first and last year it can be when the source gives a range. */
export type YearRange = readonly [first: number, last: number];
export interface Span {
  readonly start: YearRange;
  readonly end: YearRange;
}

/** Sources round differently. Two years this close count as the same. */
export const YEAR_TOLERANCE = 5;

/** ISO 8601 has a year 0, so its -2669 is 2670 BC. */
export function fromIsoYear(year: number): number {
  return year <= 0 ? year - 1 : year;
}

function yearText(year: number): string {
  return year < 0 ? `${-year} BC` : `AD ${year}`;
}

function rangeText([first, last]: YearRange): string {
  return first === last ? yearText(first) : `${yearText(first)}/${yearText(last)}`;
}

/** "2670 BC to 2181 BC", or "2100 BC/2050 BC to 1700 BC" when the start is a range. */
export function formatSpan({ start, end }: Span): string {
  return `${rangeText(start)} to ${rangeText(end)}`;
}

function parseYear(text: string): number | null {
  const [, before, bc, after] = /^(?:(\d+) (BC)|AD (\d+))$/.exec(text) ?? [];
  if (bc) return -Number(before);
  return after ? Number(after) : null;
}

function parseRange(text: string): YearRange | null {
  const [first, last = first] = text.split('/').map(parseYear);
  return first == null || last == null ? null : [first, last];
}

/** Reads what `formatSpan` writes, and nothing else. */
export function parseSpan(text: string): Span | null {
  const [start = '', end = '', ...more] = text.split(' to ');
  const [from, until] = [parseRange(start), parseRange(end)];
  return from && until && more.length === 0 ? { start: from, end: until } : null;
}

/** Whether there is a year that all of them could share. */
export function spansOverlap(spans: readonly Span[]): boolean {
  const latestStart = Math.max(...spans.map(({ start }) => start[0]));
  const earliestEnd = Math.min(...spans.map(({ end }) => end[1]));
  return latestStart < earliestEnd;
}

/** Whether two of the ranges are further apart than rounding explains. */
export function yearsDiffer(ranges: readonly YearRange[]): boolean {
  const latestFirst = Math.max(...ranges.map(([first]) => first));
  const earliestLast = Math.min(...ranges.map(([, last]) => last));
  return latestFirst - earliestLast > YEAR_TOLERANCE;
}

/** From the earliest to the latest year that anyone gives. */
export function yearsBetween(ranges: readonly YearRange[]): string {
  const first = Math.min(...ranges.map(([year]) => year));
  const last = Math.max(...ranges.map(([, year]) => year));
  return `${yearText(first)} to ${yearText(last)}`;
}
