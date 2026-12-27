import { defineAdapter, listedFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const eventSchema = z.strictObject({
  id: z.int().positive(),
  /** Where the wave was seen or came from, spelled out from the capitals of the database. */
  place: z.string().min(1),
  /** Nothing for one in the middle of a sea. */
  country: z.string().min(1).nullable(),
  /** Negative before our era. */
  year: z.int(),
  month: z.int().min(1).max(12).nullable(),
  day: z.int().min(1).max(31).nullable(),
  validity: z.int(),
  cause: z.string().min(1),
  /** The highest the water reached, in meters. */
  height: z.number().nonnegative().nullable(),
});
const listSchema = z.strictObject({ events: z.array(eventSchema) });
const fieldsSchema = eventSchema.omit({ id: true, place: true }).extend({
  /** Whether another event has the same place and date. */
  namesake: z.boolean(),
});

/** How sure the database is, in its words. */
const VALIDITY: Readonly<Record<number, string>> = {
  4: 'definite tsunami',
  3: 'probable tsunami',
  2: 'questionable tsunami',
  1: 'very doubtful tsunami',
  0: 'event that only caused a seiche or disturbance in an inland river',
  [-1]: 'erroneous entry',
};

const VALUES = {
  'definite tsunami': 'confirmed',
  'probable tsunami': 'candidate',
  'questionable tsunami': 'stated_open',
  'very doubtful tsunami': 'stated_open',
  'event that only caused a seiche or disturbance in an inland river': 'refuted',
  'erroneous entry': 'refuted',
} as const;

type When = Pick<z.infer<typeof eventSchema>, 'year' | 'month' | 'day'>;

/** "on July 21, 365", "in July 365" or "in 1610 BC". */
function dateOf({ year, month, day }: When): string {
  const inYear = year < 0 ? `${-year} BC` : String(year);
  if (month === null) return `in ${inYear}`;
  const name = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(
    Date.UTC(2000, month - 1),
  );
  return day === null ? `in ${name} ${inYear}` : `on ${name} ${day}, ${inYear}`;
}

function whereOf(place: string, country: string | null): string {
  // "Off Fukushima" and "south of Java" already say where.
  const near = /^(?:off|(?:north|south|east|west)\w* of) /.test(place) ? place : `near ${place}`;
  const ofUs = country === 'United States' && (place.includes(', ') || /California$/.test(place));
  return !country || ofUs || place.includes(country) ? near : `${near} (${country})`;
}

/** The page of an event, by its number. */
const EVENTS = 'https://www.ngdc.noaa.gov/hazel/view/hazards/tsunami/event-more-info/';

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body)).events;
const keyOf = (event: z.infer<typeof eventSchema>) => `${event.place}, ${dateOf(event)}`;

/** Every wave in the world's historical record that somebody has called a tsunami, true or not. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const events = listOf(item);
    const seen = new Map<string, number>();
    for (const event of events) seen.set(keyOf(event), (seen.get(keyOf(event)) ?? 0) + 1);
    return events.map((event) => {
      const { id, place, ...fields } = event;
      return {
        native_id: String(id),
        url: `${EVENTS}${id}`,
        title: place,
        fields: { ...fields, namesake: (seen.get(keyOf(event)) ?? 0) > 1 },
      };
    });
  },

  emit(record) {
    const { country, validity, cause, height, namesake, ...when } = fieldsSchema.parse(
      record.fields,
    );
    const where = whereOf(record.title ?? '', country);
    const word = VALIDITY[validity] ?? `validity ${validity}`;
    const number = namesake ? `, event ${record.native_id}` : '';
    return listedFacts({
      key: `tsunami:${record.native_id}`,
      title: `Was there a tsunami ${where} ${dateOf(when)}${number}?`,
      label: 'The event',
      question: `Did a tsunami really happen ${where} ${dateOf(when)}? The database weighs old reports, tide gauges and traces on land, and rates how sure each event is.`,
      subfield: 'own:tsunamis',
      tier: 'empirical',
      value: readStatus(VALUES, word),
      word,
      url: record.url,
      article: record.url,
      facts: [
        ...(country ? [{ name: 'Country', value: country }] : []),
        { name: 'Cause', value: cause },
        ...(height ? [{ name: 'Highest water', value: `${height} m` }] : []),
        { name: 'Number in the database', value: record.native_id },
      ],
    });
  },

  shapeOf: listOf,
  guards: { minRecords: 3000, maxChangePct: 5, maxGonePct: 5 },
});
