import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest, REMOVED } from './manifest.ts';

const listOf = <Item extends z.ZodType>(item: Item) =>
  z.object({
    signature: z.object({ version: z.string().startsWith('2.') }),
    count: z.coerce.number().int(),
    data: z.array(item),
  });

/** Those with a chance to hit Earth. Numbers come as text. */
const atRiskSchema = listOf(
  z.object({
    des: z.string().min(1),
    /** Such as "(2011 TO)", "29075 (1950 DA)" and "101955 Bennu (1999 RQ36)". */
    fullname: z.string().min(1),
    /** For all the dates in the range together. */
    ip: z.coerce.number().positive().max(1),
    range: z.string().regex(/^\d{4}-\d{4}$/),
    /** In kilometers, estimated from how bright it is. */
    diameter: z.coerce.number().positive(),
    last_obs: z.string().regex(/^\d{4}-\d{2}-\d{2}|^\d{4}-\d{2}-[\d.]+$/),
  }),
);
/** Those that better measurements have cleared. */
const removedSchema = listOf(
  z.object({ des: z.string().min(1), removed: z.string().regex(/^\d{4}-\d{2}-\d{2} /) }),
);

/** The list of removed ones gives only a number for those that have one. */
const NUMBERED: Readonly<Record<string, string>> = {
  '29075': '1950 DA',
  '99942': 'Apophis',
  '101955': 'Bennu',
  '144898': '2004 VD17',
  '153814': '2001 WN5',
  '410777': '2009 FD',
  '620100': '2016 WJ1',
};

/** Removed under these names, and listed again later under a number, which tells where they stand. */
const LISTED_AGAIN: ReadonlySet<string> = new Set(['2001 WN5', '2012 DA14', '2016 WJ1']);

const fieldsSchema = z.object({
  chance: z.number().nullable(),
  last_seen: z.string().nullable(),
  range: z.string().nullable(),
  removed: z.string().nullable(),
  size_km: z.number().nullable(),
});

function readList<Entry>(
  schema: z.ZodType<{ count: number; data: Entry[] }>,
  { body }: RawItem,
): Entry[] {
  const { count, data } = schema.parse(JSON.parse(body));
  if (data.length !== count) throw new Error(`Sentry sent ${data.length} of ${count} asteroids`);
  return data;
}
const isRemoved = (item: RawItem) => item.url === REMOVED;

const figures = (value: number, count: number) => Number(value.toPrecision(count));

/** "1 in 5,800", or "1 in 82 million". */
function oddsOf(chance: number): string {
  const one = figures(1 / chance, 2);
  if (one >= 1e9) return 'less than 1 in a billion';
  return one >= 1e6 ? `1 in ${one / 1e6} million` : `1 in ${one.toLocaleString('en-US')}`;
}

const sizeOf = (km: number) =>
  km >= 1 ? `about ${figures(km, 2)} km` : `about ${figures(km * 1000, 2)} meters`;

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    if (isRemoved(item)) {
      const cleared = readList(removedSchema, item).filter(({ des }) => !LISTED_AGAIN.has(des));
      return cleared.map(({ des, removed }) => ({
        native_id: des,
        url: 'https://cneos.jpl.nasa.gov/sentry/removed.html',
        title: NUMBERED[des] ?? des,
        fields: {
          chance: null,
          last_seen: null,
          range: null,
          removed: removed.slice(0, 10),
          size_km: null,
        },
      }));
    }
    return readList(atRiskSchema, item).map(({ des, fullname, ip, range, diameter, last_obs }) => ({
      native_id: des,
      url: `https://cneos.jpl.nasa.gov/sentry/details.html#?des=${encodeURIComponent(des)}`,
      title: NUMBERED[des] ?? (/\(([^)]+)\)$/.exec(fullname)?.[1] || des),
      fields: {
        chance: figures(ip, 3),
        last_seen: last_obs.slice(0, 7),
        range,
        removed: null,
        size_km: diameter,
      },
    }));
  },

  emit(record) {
    const { chance, last_seen, range, removed, size_km } = fieldsSchema.parse(record.fields);
    const [first, last] = range?.split('-') ?? [];
    const name = record.title ?? record.native_id;
    return listedFacts({
      key: `asteroid-impact:${record.native_id.toLowerCase().replaceAll(' ', '-')}`,
      title: `Could the asteroid ${name} hit Earth?`,
      names: [name, ...(name === record.native_id ? [] : [record.native_id])],
      label: 'The asteroid',
      question:
        'The first measurements of its path could not rule out that this asteroid hits Earth one day. Do better measurements rule it out?',
      subfield: 'own:solar-system',
      tier: 'empirical',
      value: removed === null ? 'stated_open' : 'solved_unspecified',
      word: removed === null ? 'Potential future Earth impact' : 'Removed',
      url: record.url,
      // The part after `#` only picks the asteroid on that page.
      article: record.url.split('#')[0] ?? record.url,
      on: removed,
      facts: [
        ...(removed === null ? [] : [{ name: 'Impact ruled out', value: removed }]),
        ...(chance === null ? [] : [{ name: 'Chance that it hits Earth', value: oddsOf(chance) }]),
        ...(first === undefined || last === undefined
          ? []
          : [{ name: 'Possible year', value: first === last ? first : `${first} to ${last}` }]),
        ...(size_km === null ? [] : [{ name: 'Size', value: sizeOf(size_km) }]),
        ...(last_seen === null ? [] : [{ name: 'Last seen', value: last_seen }]),
      ],
    });
  },

  shapeOf: (item) =>
    isRemoved(item) ? readList(removedSchema, item) : readList(atRiskSchema, item),
  guards: { minRecords: 5500, maxChangePct: 5, maxGonePct: 1 },
});
