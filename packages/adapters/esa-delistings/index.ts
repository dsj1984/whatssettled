import { defineAdapter, listedFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const row = z.tuple([
  z.string(),
  z.object({ value: z.string().min(1), url: z.url() }),
  z.string(),
  z.string().nullable(),
  z.string().nullable(),
  z.string(),
  z.number().int(),
]);
const listSchema = z.object({
  meta: z.object({ columns: z.array(z.object({ id: z.string() })) }),
  data: z.array(row),
});
const COLUMNS = 'cn,sn,status,desc,listing_date,gn,id';

const fieldsSchema = z.object({
  name: z.string().min(1),
  species: z.string().min(1),
  reason: z.string().min(1),
  /** The population that was on the list, when it was not the whole species. */
  where: z.string().nullable(),
  listed_on: z.iso.date(),
  group: z.string().min(1),
});

/** Both words answer a question of their own, so both are a yes. */
const REASONS = { Recovery: 'confirmed', Extinction: 'confirmed' } as const;

const EVERYWHERE = /^\s*(?:$|wherever found)/i;
/** Longer descriptions list counties and rivers. The page has them below the title. */
const LONGEST_PLACE = 60;

/** "Eastern puma (=cougar)" and "Bradshaw''s lomatium". */
const clean = (name: string) =>
  name
    .replace(/\s*\([^)]*\)/g, '')
    .replaceAll("''", "'")
    .replaceAll('`', '‘')
    .replace(/\s+/g, ' ')
    .trim();

/** "03-11-1967". */
function dateOf(text: string | null): string | null {
  const [, month, day, year] = /^(\d\d)-(\d\d)-(\d{4})$/.exec(text ?? '') ?? [];
  return year ? `${year}-${month}-${day}` : null;
}

function listOf(item: RawItem) {
  const { meta, data } = listSchema.parse(JSON.parse(item.body));
  const columns = meta.columns.map(({ id }) => id).join();
  if (columns !== COLUMNS) throw new Error(`The columns are now ${columns}`);
  return data;
}

function placeOf(where: string | null): string {
  if (where === null) return '';
  if (/lower 48/.test(where)) return ' in the lower 48 states';
  if (where.length > LONGEST_PLACE) return ' in part of its range';
  const place = where
    .replace(/^U\.S\.A\. \((.*)\)$/, '$1')
    .replace(/\bDPS\b/, 'population')
    .replace(/[.\s]+$/, '');
  return ` (${place})`;
}

/** Animals and plants that left the list of endangered species, because they recovered or died out. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    listOf(item).flatMap(([common, { value: species, url }, reason, where, listed, group, id]) => {
      // A name without a date never was an entry of its own, such as the Southern bald eagle.
      const listed_on = dateOf(listed);
      if (!listed_on) return [];
      const scientific = clean(species);
      const name = common === 'No common name' ? scientific : clean(common);
      const part = where === null || EVERYWHERE.test(where) ? null : where.trim();
      // "Bachman's warbler" needs no article.
      const the = name === scientific || /s?'s? /.test(name) ? name : `the ${name}`;
      return [
        {
          native_id: String(id),
          url,
          title:
            reason === 'Extinction'
              ? `Is ${the} extinct?`
              : `Has ${the} recovered${placeOf(part)}?`,
          fields: {
            name,
            species: scientific,
            reason,
            where: part,
            listed_on,
            group,
          },
        },
      ];
    }),

  emit(record) {
    const { name, species, reason, where, listed_on, group } = fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `esa-delisting:${record.native_id}`,
      title: record.title ?? name,
      names: [...new Set([name, species])],
      label: 'The question',
      question: null,
      // Nature conservation.
      subfield: '2309',
      tier: 'empirical',
      value: readStatus(REASONS, reason),
      word: reason,
      url: record.url,
      article: record.url,
      facts: [
        { name: 'Scientific name', value: species },
        { name: 'Group', value: group },
        { name: 'Put on the list of endangered species', value: listed_on },
        ...(where ? [{ name: 'Where', value: where }] : []),
        { name: 'Why it left the list', value: reason },
      ],
    });
  },

  shapeOf: (item) => listOf(item).slice(0, 20),
  guards: { minRecords: 100, maxChangePct: 20, maxGonePct: 5 },
});
