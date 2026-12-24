import {
  defineAdapter,
  type HttpClient,
  nameActor,
  type ParsedRecord,
  type RawItem,
  readStatus,
  stripTags,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { CHAPTERS } from './selection.ts';

const PUBLISHED = '2023-11-14';

/** Its scale, from the least sure to the most. "Unequivocal" is said without a rating. */
const RATINGS = {
  'low confidence': { rank: 0, position: 'assessed_low' },
  'medium confidence': { rank: 1, position: 'assessed_medium' },
  'medium to high confidence': { rank: 1, position: 'assessed_medium' },
  'high confidence': { rank: 2, position: 'assessed_high' },
  'very high confidence': { rank: 3, position: 'assessed_high' },
  unequivocal: { rank: 4, position: 'assessed_high' },
} as const;
/** How likely an outcome is. The page shows it, and it does not change the position. */
const LIKELIHOOD = /^(?:virtually certain|very likely|likely)$/;

const fieldsSchema = z.object({
  chapter: z.int(),
  /** Number and heading of the key message. */
  message: z.string().min(1),
  text: z.string().min(1),
  /** As written, without the brackets. */
  ratings: z.array(z.string().min(1)).min(1),
});

const OPEN = '\u0001';
const CLOSE = '\u0002';
const MARKED = new RegExp(`\\s*${OPEN}([^${CLOSE}]*)${CLOSE}`, 'g');

const ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&nbsp;': ' ',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&ndash;': '–',
  '&mdash;': '—',
  '&deg;': '°',
};

function plain(html: string): string {
  return stripTags(html)
    .replace(/&[a-z]+;/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim();
}

interface Sentence {
  readonly text: string;
  readonly ratings: readonly string[];
}

/** Splits a paragraph, and takes the ratings out of the sentences they stand in. */
function sentencesOf(html: string): Sentence[] {
  const marked = plain(
    html.replace(/<button class=confidence[^>]*>(.*?)<\/button>/gs, `${OPEN}$1${CLOSE}`),
  );
  return marked.split(/(?<=[.?!])\s+(?=[A-Z“])/).map((sentence) => {
    const ratings: string[] = [];
    const text = sentence.replace(MARKED, (whole, words: string) => {
      // A likelihood without brackets is part of the sentence, as in "is very likely to rise".
      if (!words.startsWith('(')) return whole.replace(OPEN, '').replace(CLOSE, '');
      ratings.push(words.replace(/[()]/g, '').trim());
      return '';
    });
    if (ratings.length === 0 && /\bunequivocal(?:ly)?\b/.test(text)) ratings.push('unequivocal');
    return { text, ratings };
  });
}

function parseChapter(item: RawItem): ParsedRecord[] {
  const chapter = CHAPTERS.find(({ number }) => String(number) === item.name);
  if (!chapter) throw new Error(`Chapter ${item.name} is not one we read`);
  const messages = new Map<string, { heading: string; sentences: Sentence[] }>();
  const found = item.body.matchAll(
    /<section id=key-message-(\d+) .*?<h2>(.*?)<\/h2>(.*?)<button type=button/gs,
  );
  for (const [, number = '', heading = '', body = ''] of found) {
    messages.set(number, { heading: plain(heading), sentences: sentencesOf(body) });
  }
  return chapter.statements.map((place) => {
    const [message = '', position] = place.split('.');
    const from = messages.get(message);
    const sentence = from?.sentences[Number(position) - 1];
    if (!from || !sentence) {
      throw new Error(`Chapter ${item.name} has no sentence ${place}. Its layout may have changed`);
    }
    const named = chapter.named?.test(sentence.text) ?? true;
    return {
      native_id: `${item.name}.${place}`,
      url: `${item.url}#key-message-${message}`,
      title: named ? sentence.text : `${chapter.area}: ${sentence.text}`,
      fields: {
        chapter: chapter.number,
        message: `${item.name}.${message} ${from.heading}`,
        text: sentence.text,
        ratings: [...new Set(sentence.ratings)],
      },
    };
  });
}

/** The rating of a sentence. One with several counts as its least sure part. */
export function positionOf(ratings: readonly string[]) {
  const levels = ratings.map((rating) => {
    const confidence = rating
      .split(',')
      .map((words) => words.trim())
      .filter((words) => !LIKELIHOOD.test(words));
    return readStatus(RATINGS, confidence.join(', '));
  });
  const [weakest] = levels.sort((a, b) => a.rank - b.rank);
  if (!weakest) throw new Error('A statement has no rating');
  return weakest.position;
}

async function* fetchChapters(http: HttpClient): AsyncIterable<RawItem> {
  for (const { number } of CHAPTERS) {
    const url = `${manifest.homeUrl}chapter/${number}`;
    yield { name: String(number), url, body: (await http.get(url)).body, context: {} };
  }
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  // The site gives no version, and reading it is as cheap as asking.
  probe: () => Promise.resolve(null),
  fetch: ({ http }) => fetchChapters(http),
  parse: parseChapter,

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const chapter = CHAPTERS.find(({ number }) => number === fields.chapter);
    if (!chapter) throw new Error(`Chapter ${fields.chapter} is not one we read`);
    const author = nameActor('US Global Change Research Program', 'organization');
    return {
      page: {
        key: `nca5:${record.native_id}`,
        title: record.title ?? fields.text,
        names: [],
        subfields: [...chapter.subfields],
        opens: true,
      },
      actors: [author],
      statements: [
        {
          key: 'statement',
          role: 'main',
          label: 'The statement',
          kind: 'natural',
          language: 'en',
          body: fields.text,
          identity_text: fields.text,
          lean_name: null,
          context_json: {
            facts: [
              { name: 'Area', value: chapter.area },
              { name: 'Part of key message', value: fields.message },
            ],
          },
          license_spdx: manifest.license.spdx,
        },
      ],
      positions: [
        {
          statement_key: 'statement',
          tier: 'empirical',
          value: positionOf(fields.ratings),
          original_word: fields.ratings.join('; '),
          source_url: record.url,
          asserted_at: PUBLISHED,
          said_by: author.id,
        },
      ],
      refs: [{ scheme: 'url', value: record.url, relation: 'cites' }],
    };
  },

  shapeOf: (item) => [{ sections: item.body.includes('<section id=key-message-1 ') }],
  guards: { minRecords: 60, maxChangePct: 5, maxGonePct: 5 },
});
