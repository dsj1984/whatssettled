import {
  defineAdapter,
  htmlToText,
  listedFacts,
  wikiArticle,
  wikiRows,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/**
 * Entries that are no false report of an island: myths, real land under a wrong name, land that may
 * have sunk since, and names that real islands have.
 */
const LEFT_OUT: ReadonlySet<string> = new Set([
  'atlantis',
  'bacalao',
  'cassiterides',
  'davis-land',
  'filippo-reef',
  'great-ireland',
  'groclant',
  'gunnbjorns-skerries',
  'hyperborea',
  'ilha-de-vera-cruz',
  'island-of-california',
  'jave-la-grande',
  'kianida-island',
  'mokupapapa',
  'mount-penglai',
  'pactolus-bank',
  'sannikov-land',
  'sefton-reef',
  'thule',
  'tiburones',
  'torca-island',
  'transit-reef',
  'truls-island',
  'tuanaki',
  'yosemite-rock',
]);

/** Names that need more than the list says, because another place has the same one. */
const NAMES: Readonly<Record<string, string>> = {
  brasil: 'Hy-Brasil',
  crockerland: 'Crocker Land',
  'elizabeth-island': 'Elizabeth Island near Cape Horn',
  'lenfants-perdu-islands': 'Enfants Perdu Islands',
  petermannland: 'Petermann Land',
  reed: 'Reed Rocks',
  'sandy-island': 'Sandy Island in the Coral Sea',
  'st-matthew-island': 'Saint Matthew Island off Africa',
};

/** Islands that share the name of an older report, whose year the list gives. */
const OTHER_YEAR: ReadonlySet<string> = new Set(['sandy-island']);

const fieldsSchema = z.object({ year: z.string().nullable() });

/** "Is Bermeja really there", but "Are the Nimrod Islands really there". */
export const askWhether = (name: string, year: string | null) => {
  const verb = /(?:Islands|Rocks)$|^(?:Islas|Los) /.test(name) ? 'Are' : 'Is';
  const the = /(?:Islands|Rocks|Archipelago)$|^Isl(?:as|e of) /.test(name) ? 'the ' : '';
  return `${verb} ${the}${name}${year ? `, reported in ${year},` : ''} really there?`;
};

/** Islands that sailors reported and maps showed, and that nobody could find again. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    return wikiRows(item.body).flatMap(([cell = '', date]) => {
      const [listed = ''] = htmlToText(cell).split(/ or |\/| \(/);
      const id = slugify(listed);
      const url = wikiArticle(cell);
      const year = /^\d{3,4}$/.exec(htmlToText(date ?? ''))?.[0] ?? null;
      // Without a year or an article there is nothing to tell the island by.
      if (date === undefined || !/^\p{L}/u.test(listed) || (!url && !year) || LEFT_OUT.has(id))
        return [];
      return [
        { native_id: id, url: url ?? item.url, title: NAMES[id] ?? listed, fields: { year } },
      ];
    });
  },

  emit(record) {
    const listed = fieldsSchema.parse(record.fields);
    const year = OTHER_YEAR.has(record.native_id) ? null : listed.year;
    const name = record.title ?? record.native_id;
    return listedFacts({
      key: `phantom-island:${record.native_id}`,
      title: askWhether(name, year),
      names: [name],
      label: 'The island',
      question: null,
      subfield: '3305',
      tier: 'empirical',
      value: 'solved_unspecified',
      word: 'phantom island',
      url: manifest.homeUrl,
      article: record.url,
      facts: [
        { name: 'The answer', value: 'No. It is on the list of phantom islands' },
        ...(year ? [{ name: 'Reported in', value: year }] : []),
      ],
    });
  },

  shapeOf: (item) => adapter.parse(item).map(({ fields }) => fields),
  guards: { minRecords: 60, maxChangePct: 20, maxGonePct: 15 },
});
