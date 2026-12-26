import {
  defineAdapter,
  type HttpClient,
  htmlToText,
  listedFacts,
  type RawItem,
  readStatus,
  wikiArticle,
  wikiSection,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { ARTICLES, CONFIRMED, manifest, POSSIBLE } from './manifest.ts';

const pagesSchema = z.strictObject({ confirmed: z.string(), possible: z.string() });
const fieldsSchema = z.object({
  list: z.enum([CONFIRMED, POSSIBLE]),
  word: z.string(),
  place: z.string().nullable(),
  country: z.string().nullable(),
  diameter: z.string().nullable(),
});

const VERDICTS = { confirmed: 'confirmed', possible: 'stated_open' } as const;

/** A row about seven places at once, two of which are confirmed. */
const NOT_ONE: ReadonlySet<string> = new Set(['38th-parallel-structures']);

/** The cells of every row that has some, in all tables of a piece of a page. */
const rowsOf = (html: string) =>
  [...html.replace(/ data-mw=(?:"[^"]*"|'[^']*')/g, '').matchAll(/<tr\b.*?<\/tr>/gs)]
    .map(([row]) =>
      [...row.matchAll(/<td\b[^>]*>(.*?)<\/td>/gs)].map(([, cell = '']) =>
        cell
          .replace(/<sup\b[^>]*class="[^"]*reference.*?<\/sup>/gs, '')
          // Style sheets, which are text to a reader of plain words.
          .split(/<style\b.*?<\/style>/gs)
          .join(' '),
      ),
    )
    .filter((cells) => cells.length > 0);

/** "000.024" is padded so that the column sorts. */
const sizeOf = (cell: string) => {
  const size = htmlToText(cell).replace(/^0+(?=\d)/, '');
  return /\d/.test(size) ? size : null;
};

function structuresIn(item: RawItem) {
  const { confirmed, possible } = pagesSchema.parse(JSON.parse(item.body));
  const lists = [
    {
      list: CONFIRMED,
      word: 'confirmed',
      rows: rowsOf(wikiSection(confirmed, 'Confirmed_impact_structures_listed_by_size_and_age')),
    },
    {
      list: POSSIBLE,
      word: 'possible',
      rows: rowsOf(wikiSection(possible, 'List_of_confirmed_and_possible_impact_structures')),
    },
  ] as const;
  const seen = new Set<string>();
  return lists.flatMap(({ list, word, rows }) =>
    rows.flatMap(([name = '', ...cells]) => {
      const title = htmlToText(name)
        .replace(/ ?\(.*$/, '')
        .replace(/ impact structure$/i, '');
      const id = slugify(title);
      // The first list has it when both do, which are the ones confirmed of late.
      if (!title || NOT_ONE.has(id) || seen.has(id)) return [];
      seen.add(id);
      // A few rows share the cells of their place with the row above, and start with the size.
      const [place = '', country = '', diameter = ''] = /^\d/.test(htmlToText(cells[0] ?? ''))
        ? ['', '', cells[0]]
        : cells;
      return [
        {
          native_id: id,
          url:
            wikiArticle(name.replace(/^(?:\s|<\/?(?:i|b|span)\b[^>]*>)+/, '')) ?? ARTICLES + list,
          title,
          fields: {
            list,
            word,
            place: htmlToText(place) || null,
            country: htmlToText(country) || null,
            diameter: sizeOf(diameter),
          },
        },
      ];
    }),
  );
}

/** Both pages in one item, so that a structure in both counts once. */
async function* fetchLists(http: HttpClient): AsyncIterable<RawItem> {
  const { body: confirmed } = await http.get(ARTICLES + CONFIRMED);
  const { body: possible } = await http.get(ARTICLES + POSSIBLE);
  yield {
    name: 'structures.json',
    url: ARTICLES + POSSIBLE,
    body: JSON.stringify({ confirmed, possible }),
    context: {},
  };
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  fetch: ({ http }) => fetchLists(http),

  parse: structuresIn,

  emit(record) {
    const { list, word, place: region, country, diameter } = fieldsSchema.parse(record.fields);
    const name = record.title ?? '';
    // A place under the sea has no country, and its ocean says enough.
    const where = (country ?? region)?.replace(/ \(.*$/, '');
    const place = where ? ` (${where})` : '';
    return listedFacts({
      key: `impact-crater:${record.native_id}`,
      title: name.endsWith(' structures')
        ? `Are the ${name}${place} impact craters?`
        : `Is ${name}${place} an impact crater?`,
      names: [name],
      label: 'The structure',
      question: `Did something from space make ${name} when it hit the Earth?`,
      subfield: 'own:impact-craters',
      tier: 'empirical',
      value: readStatus(VERDICTS, word),
      word,
      url: ARTICLES + list,
      article: record.url,
      facts: [
        ...(region ? [{ name: 'Place', value: region }] : []),
        ...(country && country !== region ? [{ name: 'Country', value: country }] : []),
        ...(diameter ? [{ name: 'Kilometers across', value: diameter }] : []),
      ],
    });
  },

  shapeOf: (item) => structuresIn(item).map(({ fields }) => fields),
  guards: { minRecords: 280, maxChangePct: 15, maxGonePct: 10 },
});
