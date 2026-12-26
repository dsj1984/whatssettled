import {
  defineAdapter,
  htmlToText,
  type ListedQuestion,
  listedFacts,
  type RawItem,
  wikiArticle,
  wikiPieces,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { ARTICLES, manifest } from './manifest.ts';
import { MORE_FACTS, QUESTIONS, SHIPS, TREASURE_QUESTIONS, TREASURES } from './names.ts';

/** Later losses are fresh grief, or a matter for the police, and not yet history. */
const LAST_YEAR = 1976;

const fieldsSchema = z.object({ list: z.string(), year: z.string().nullable() });

const listOf = (item: RawItem) => decodeURIComponent(item.url.slice(ARTICLES.length));

/** The cells of every row, in all tables of a page. */
const rowsOf = (html: string) =>
  [...html.replace(/ data-mw=(?:"[^"]*"|'[^']*')/g, '').matchAll(/<tr\b.*?<\/tr>/gs)].map(([row]) =>
    [...row.matchAll(/<(t[hd])\b[^>]*>(.*?)<\/\1>/gs)].map(([, , cell = '']) => cell),
  );

const articleIn = (cell: string) => wikiArticle(cell.replace(/^(?:\s|<(?:i|b|span)\b[^>]*>)+/, ''));

/** "Where is the Jutland": a ship takes "the", and one with letters before its name does not. */
export const shipInWords = (name: string) =>
  /^(?:[A-Z]{2,4} |U[BC]?-\d|L[ea] |De )/.test(name) ? name : `the ${name}`;

function shipsIn(item: RawItem) {
  const ships = rowsOf(item.body).flatMap(([cell = '', date = '']) => {
    const title = htmlToText(cell);
    const year = /\b1\d{3}\b/.exec(htmlToText(date))?.[0];
    if (!title || !year || Number(year) > LAST_YEAR) return [];
    return [
      {
        native_id: `ship-${slugify(title)}-${year}`,
        url: articleIn(cell) ?? item.url,
        title,
        fields: { list: SHIPS, year },
      },
    ];
  });
  // Some are in two parts of the list, by country and by ocean.
  return [...new Map(ships.map((ship) => [ship.native_id, ship])).values()];
}

function treasuresIn(item: RawItem) {
  const rows = rowsOf(item.body);
  return Object.entries(TREASURE_QUESTIONS).flatMap(([id, { find, title }]) => {
    const row = rows.find(([name = '']) => htmlToText(name).startsWith(find));
    if (!row || htmlToText(row[1] ?? '') !== 'Confirmed') return [];
    return [
      {
        native_id: `treasure-${id}`,
        url: articleIn(row[0] ?? '') ?? item.url,
        title,
        fields: { list: TREASURES, year: null },
      },
    ];
  });
}

function questionsIn(item: RawItem, list: string) {
  // Categories have short addresses, and articles have whole ones.
  const pieces = wikiPieces(item.body.replaceAll('href="/wiki/', `href="${ARTICLES}`));
  return Object.entries(QUESTIONS[list]?.entries ?? {}).flatMap(([id, { find, title }]) => {
    const piece = pieces.find(({ text }) => text === find);
    if (!piece) return [];
    return [
      {
        native_id: id,
        url: wikiArticle(piece.html) ?? item.url,
        title,
        fields: { list, year: null },
      },
    ];
  });
}

/** What a page asks, by the list that its subject is on. */
function questionAbout(
  id: string,
  title: string,
  { list, year }: z.infer<typeof fieldsSchema>,
): Pick<ListedQuestion, 'key' | 'title' | 'question' | 'subfield' | 'value' | 'word'> &
  Pick<ListedQuestion, 'names' | 'facts'> {
  if (list === SHIPS) {
    return {
      key: `lost:${id}`,
      title: `Where is ${shipInWords(title)}, lost in ${year}?`,
      names: [title],
      question: `Where did ${shipInWords(title)} go down in ${year}, or what else became of it?`,
      subfield: 'own:lost-things',
      value: 'stated_open',
      word: 'missing',
    };
  }
  if (list === TREASURES) {
    const entry = TREASURE_QUESTIONS[id.replace(/^treasure-/, '')];
    if (!entry) throw new Error(`${id} is not in names.ts`);
    const { question } = entry;
    const subfield = 'own:lost-things';
    return { key: `lost:${id}`, title, question, subfield, value: 'stated_open', word: 'missing' };
  }
  const about = QUESTIONS[list];
  const entry = about?.entries[id];
  if (!about || !entry) throw new Error(`${id} is not in names.ts`);
  return {
    key: `question:${id}`,
    title,
    question: entry.question,
    subfield: about.subfield,
    value: about.value,
    word: about.word,
    facts: [
      ...(about.answer ? [{ name: 'The answer', value: about.answer }] : []),
      ...(MORE_FACTS[id] ?? []),
    ],
  };
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const list = listOf(item);
    if (list === SHIPS) return shipsIn(item);
    if (list === TREASURES) return treasuresIn(item);
    if (!QUESTIONS[list]) throw new Error(`${item.name} is not one of the lists`);
    return questionsIn(item, list);
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    return listedFacts({
      ...questionAbout(record.native_id, record.title ?? '', fields),
      label: 'The question',
      tier: 'interpretive',
      url: ARTICLES + fields.list,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 230, maxChangePct: 20, maxGonePct: 20 },
});
