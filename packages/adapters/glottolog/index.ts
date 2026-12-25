import { defineAdapter, listedFacts, parseCsv, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const rowSchema = z.object({
  ID: z.string().regex(/^[a-z0-9]{4}\d{4}$/),
  Name: z.string().min(1),
  Macroarea: z.string(),
  Level: z.enum(['family', 'language', 'dialect']),
  /** Codes of two letters, with a semicolon between them. */
  Countries: z.string(),
  Family_ID: z.string(),
  Is_Isolate: z.enum(['true', 'false', '']),
});
type Row = z.output<typeof rowSchema>;

const fieldsSchema = z.object({
  kind: z.enum(['family', 'isolate', 'unclassifiable']),
  /** How many languages a family has. */
  languages: z.number().int().nullable(),
  where: z.string(),
  /** The part of the world, for families and single languages alike. For the rings.
   * Records from before 2026-12-25 lack it. */
  area: z.string().default(''),
});
type Kind = z.output<typeof fieldsSchema>['kind'];

const UNCLASSIFIABLE = 'uncl1493';

/** Drawers that Glottolog files among the families. Their languages need not be related. */
const NOT_A_FAMILY: ReadonlySet<string> = new Set([
  UNCLASSIFIABLE,
  'arti1236', // Artificial Language
  'book1242', // Bookkeeping
  'mixe1287', // Mixed Language
  'pidg1258', // Pidgin
  'sign1238', // Sign Language
  'spee1234', // Speech Register
  'unat1236', // Unattested
]);

/** Secret or ritual vocabularies on the grammar of a known language. They have no family of their own. */
const VOCABULARIES: ReadonlySet<string> = new Set([
  'Gail',
  'Haitian Vodoun Culture Language',
  'Polari',
  'Quinqui',
  'Traveller Scottish',
]);

const AREAS: Readonly<Record<string, string>> = { Papunesia: 'New Guinea and the Pacific' };
const countries = new Intl.DisplayNames(['en'], { type: 'region' });

const rowsIn = (item: RawItem) => z.array(rowSchema).parse(parseCsv(item.body));

function kindOf(row: Row): Kind | null {
  if (row.Level === 'family') return row.Family_ID || NOT_A_FAMILY.has(row.ID) ? null : 'family';
  if (row.Level !== 'language') return null;
  if (row.Is_Isolate === 'true') return 'isolate';
  return row.Family_ID === UNCLASSIFIABLE && !VOCABULARIES.has(row.Name) ? 'unclassifiable' : null;
}

const areasOf = ({ Macroarea }: Pick<Row, 'Macroarea'>) =>
  Macroarea.split(';').map((area) => AREAS[area] ?? area);

function whereIs({ Countries, Macroarea }: Row): string {
  const codes = Countries.split(';').filter(Boolean);
  if (codes.length > 0) return codes.map((code) => countries.of(code) ?? code).join(', ');
  return areasOf({ Macroarea }).join(', ');
}

const QUESTIONS: Readonly<Record<Kind, (name: string) => string>> = {
  family: (name) => `Do the ${name} languages come from one common ancestor?`,
  isolate: (name) => `Is ${name} related to any other known language?`,
  unclassifiable: (name) => `Which language family does ${name} belong to?`,
};

/** What Glottolog means by each of its words, from its page about the classification. */
const MEANINGS: Readonly<Record<Kind, string>> = {
  family: 'Inheritance from a common ancestor is the best explanation of what they share',
  isolate: 'It has been compared with others, and no relative has been shown',
  unclassifiable: 'Too few of its words are known to compare it with others',
};

/**
 * Which languages are related. Glottolog accepts a family only when a common ancestor is the
 * best explanation of what its languages share. It names those without a known relative, and
 * those of which too little is known to tell.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const rows = rowsIn(item);
    const sizes = new Map<string, number>();
    for (const { Level, Family_ID } of rows)
      if (Level === 'language') sizes.set(Family_ID, (sizes.get(Family_ID) ?? 0) + 1);
    return rows.flatMap((row) => {
      const kind = kindOf(row);
      if (!kind) return [];
      return [
        {
          native_id: row.ID,
          url: `https://glottolog.org/resource/languoid/id/${row.ID}`,
          title: row.Name,
          fields: {
            kind,
            languages: kind === 'family' ? (sizes.get(row.ID) ?? 0) : null,
            where: whereIs(row),
            area: areasOf(row)[0] ?? '',
          },
        },
      ];
    });
  },

  emit(record) {
    const { kind, languages, where } = fieldsSchema.parse(record.fields);
    const name = record.title ?? record.native_id;
    return listedFacts({
      key: `languages:${record.native_id}`,
      title: QUESTIONS[kind](name),
      names: [name],
      label: 'The question',
      question: null,
      subfield: 'own:language-families',
      tier: 'empirical',
      value: kind === 'family' ? 'confirmed' : 'stated_open',
      word: kind,
      url: record.url,
      article: record.url,
      facts: [
        { name: `What “${kind}” means`, value: MEANINGS[kind] },
        ...(languages === null ? [] : [{ name: 'Languages', value: String(languages) }]),
        ...(where ? [{ name: 'Where', value: where }] : []),
      ],
    });
  },

  shapeOf: rowsIn,
  guards: { minRecords: 480, maxChangePct: 10, maxGonePct: 10 },
});
