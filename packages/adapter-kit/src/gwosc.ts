import { z } from 'zod';
import type { FactsInput } from './facts.ts';
import type { HttpClient } from './http.ts';
import type { ParsedRecord, RawItem, StoredRecord } from './types.ts';

/**
 * The Gravitational Wave Open Science Center holds the lists of the detector teams, and one
 * list by an outside group that searched the same data. Two adapters read it, one for each voice.
 */
const ORIGIN = 'https://gwosc.org';
/** OpenAlex: Astronomy and Astrophysics. */
const SUBFIELD = '3103';

const listSchema = z.object({
  events: z.record(
    z.string(),
    z.object({
      commonName: z.string().min(1),
      version: z.number(),
      p_astro: z.number().min(0).max(1).nullable(),
    }),
  ),
});

const fieldsSchema = z.object({
  list: z.string().min(1),
  lists: z.array(z.string()).min(1),
  probability: z.number().nullable(),
});
export type EventFields = z.output<typeof fieldsSchema>;

/** Reads the index of lists, then those that `wanted` picks. One item holds them all. */
export function gwoscLists(wanted: (list: string) => boolean) {
  return async function* fetchLists({ http }: { http: HttpClient }): AsyncIterable<RawItem> {
    const url = `${ORIGIN}/eventapi/json/`;
    const index = JSON.parse((await http.get(url)).body) as Record<string, unknown>;
    const bodies: string[] = [];
    for (const list of Object.keys(index).filter(wanted).sort()) {
      const { body } = await http.get(`${url}${encodeURIComponent(list)}/`);
      bodies.push(`${JSON.stringify(list)}:${body}`);
    }
    yield { name: 'lists.json', url, body: `{${bodies.join(',')}}`, context: {} };
  };
}

const readLists = (item: RawItem) =>
  Object.entries(JSON.parse(item.body) as Record<string, unknown>).flatMap(([list, value]) =>
    Object.values(listSchema.parse(value).events).map((event) => ({ ...event, list })),
  );

/** One record for each event. The newest version decides, and an older one fills in the odds. */
export function parseGwosc(item: RawItem): ParsedRecord[] {
  const versions = readLists(item).sort((a, b) => a.version - b.version);
  return [...new Set(versions.map((event) => event.commonName))].sort().map((name) => {
    const own = versions.filter((event) => event.commonName === name);
    const fields: EventFields = {
      list: own.at(-1)?.list ?? '',
      lists: [...new Set(own.map((event) => event.list))],
      probability: own.findLast((event) => event.p_astro !== null)?.p_astro ?? null,
    };
    return {
      native_id: name,
      url: `${ORIGIN}/eventapi/html/event/${encodeURIComponent(name)}/`,
      title: name,
      fields,
    };
  });
}

export const shapeOfGwosc = (item: RawItem) =>
  readLists(item).map(({ commonName, version, list }) => ({ commonName, version, list }));

/** The highest odds that the lists give. Below it, noise is a possibility the source itself names. */
const NEAR_CERTAIN = 0.99;

/** What we make of the odds that its source gives an event. */
export function valueOfOdds(probability: number | null): 'confirmed' | 'candidate' | 'reported' {
  if (probability === null) return 'reported';
  return probability >= NEAR_CERTAIN ? 'confirmed' : 'candidate';
}

/** The day the signal came, which is in its name. */
function dayOf(name: string): string | null {
  const [, year, month, day] = /^(?:GW)?(\d\d)(\d\d)(\d\d)(?!\d)/.exec(name) ?? [];
  return year ? `20${year}-${month}-${day}` : null;
}

function chance(probability: number): string {
  return probability >= NEAR_CERTAIN ? '99% or more' : `${Math.floor(probability * 100)}%`;
}

export function eventPage(
  record: StoredRecord,
  read: (fields: EventFields) => { value: string; note?: string },
) {
  const fields = fieldsSchema.parse(record.fields);
  const { value, note } = read(fields);
  const { list, probability } = fields;
  // The API's own names for the list and the odds.
  const word = probability === null ? list : `${list}, p_astro ${probability}`;
  const name = record.native_id;
  const day = dayOf(name);
  const body = `The signal ${name} was a gravitational wave from space, and not noise in the detectors.`;
  return {
    page: {
      key: `gravitational-wave:${name.toLowerCase()}`,
      title: `Gravitational wave ${name}`,
      names: [name],
      label: 'The signal',
      subfields: [SUBFIELD],
      opens: true,
    },
    statements: [
      {
        key: 'event',
        role: 'main',
        label: 'The signal',
        kind: 'natural',
        language: 'en',
        body,
        identity_text: body,
        lean_name: null,
        context_json: {
          facts: [
            ['Day of the signal', day],
            ['Chance that it came from space', probability === null ? null : chance(probability)],
            ['Note', note ?? null],
          ].flatMap(([name, value]) => (name && value ? [{ name, value }] : [])),
          our_words: true,
        },
        license_spdx: null,
      },
    ],
    positions: [
      {
        statement_key: 'event',
        tier: 'empirical',
        value,
        original_word: word,
        source_url: record.url,
        asserted_at: null,
      },
    ],
  } satisfies FactsInput;
}
