import { defineAdapter, htmlToText, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const placeSchema = z.object({
  id: z.string().regex(/^a[0-9a-f]+$/),
  /** Places of the same name have a number: "Aphek 2". */
  friendly_id: z.string().min(1),
  preceding_article: z.string().default(''),
  url_slug: z.string().min(1),
  verses: z.array(z.object({ readable: z.string() })).default([]),
  identifications: z.array(
    z.object({
      class: z.string(),
      description: z.string(),
      id_source: z.string(),
      modifier: z.string().optional(),
      score: z.object({ time_total: z.number(), vote_total: z.number() }),
    }),
  ),
});
type Place = z.infer<typeof placeSchema>;

const proposalSchema = z.strictObject({
  place: z.string(),
  /** Of today's scholars, in percent. Below zero when more reject it than accept it. */
  confidence: z.number(),
});
const fieldsSchema = z.strictObject({
  confident: z.boolean(),
  name: z.string(),
  proposals: z.array(proposalSchema).min(1),
  slug: z.string(),
  verses: z.array(z.string()).min(1),
});

/** From here on the source calls an identification one of high confidence. */
const HIGH = 500;
const MOST_NAMED = 5;

const placesIn = (item: RawItem) =>
  item.body
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => placeSchema.parse(JSON.parse(line)));

/** "another name for Aphek 1" is about the number that the source gave, which says nothing here. */
const withoutNumbers = (text: string) => text.replace(/(\p{Lu}[\p{L}’‘-]+) \d+\b/gu, '$1');

function read(place: Place) {
  const found = place.identifications.toSorted((a, b) => b.score.time_total - a.score.time_total);
  const [first] = found;
  const [verse] = place.verses;
  // Most sources take a "special" one for a person or a word, and not for a place.
  if (!first || !verse || first.class === 'special') return [];
  const name = withoutNumbers(place.friendly_id);
  const answer = withoutNumbers(htmlToText(first.description));
  const confident = first.score.time_total >= HIGH && first.score.vote_total >= HIGH;
  // Nobody asks where Cyprus was, or learns much from "in Jerusalem".
  const isPlain =
    first.id_source !== 'modern' ||
    first.modifier !== undefined ||
    answer.split(' ').includes(name) ||
    answer === name;
  if (confident && isPlain) return [];
  const proposals = new Map<string, number>();
  for (const { description, score } of found) {
    const text = withoutNumbers(htmlToText(description));
    if (!proposals.has(text)) proposals.set(text, Math.round(score.time_total / 10));
  }
  return [
    {
      native_id: place.id,
      url: `https://www.openbible.info/geo/ancient/${place.id}/${place.url_slug}`,
      title: `Where was ${[place.preceding_article, name].join(' ').trim()}, named in ${verse.readable}?`,
      fields: {
        confident,
        name,
        proposals: [...proposals]
          .slice(0, MOST_NAMED)
          .map(([text, confidence]) => ({ place: text, confidence })),
        slug: place.url_slug,
        verses: place.verses.map(({ readable }) => readable),
      },
    },
  ];
}

const said = ({ place, confidence }: z.infer<typeof proposalSchema>) =>
  confidence > 0 ? `${place} (${confidence}%)` : `${place} (doubted)`;

/** Places named in the Bible, and how sure atlases and dictionaries are of where they were. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) => placesIn(item).flatMap(read),

  emit(record) {
    const { confident, name, proposals, verses } = fieldsSchema.parse(record.fields);
    const [first, ...others] = proposals.map(said);
    const more = verses.length - MOST_NAMED;
    return listedFacts({
      key: `bible-place:${record.native_id}`,
      title: record.title ?? name,
      names: [name],
      label: 'The place',
      question: null,
      subfield: 'own:lost-places',
      tier: 'interpretive',
      value: confident ? 'solved_unspecified' : 'stated_open',
      word: confident ? 'high confidence' : 'no high confidence',
      url: record.url,
      article: record.url,
      facts: [
        { name: 'Best supported today', value: first ?? '' },
        ...(others.length > 0 ? [{ name: 'Also proposed', value: others.join('; ') }] : []),
        {
          name: 'Named in',
          value: `${verses.slice(0, MOST_NAMED).join(', ')}${more > 0 ? ` and ${more} more` : ''}`,
        },
      ],
    });
  },

  shapeOf: placesIn,
  guards: { minRecords: 800, maxChangePct: 15, maxGonePct: 10 },
});
