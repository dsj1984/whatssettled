import {
  defineAdapter,
  doiUrl,
  normalizeDoi,
  parseCsv,
  stripTags,
  zenodoFile,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsSchema = z.object({
  descriptions: z.array(z.string().min(1)).min(1),
  /** How many the source lists beyond those. */
  more: z.number().int().positive().optional(),
});

/**
 * A paper tested on many measures has one line for each. The first few say what it is about, and
 * the page says how many are left out, because the one that was found again may be among them.
 */
const MOST_DESCRIPTIONS = 4;
/** Shorter ones are labels such as "interaction". */
const SHORTEST = 25;

/** Notes about the repeat study, and not about what the paper found. */
const ABOUT_THE_REPEAT = /\b(?:replicat\w*|reproduc\w*|original (?:study|condition)|SCORE)\b/i;

/**
 * What the paper found, or null when the text does not say. A note in brackets
 * about the repeat study is left out. A title says nothing new.
 */
function findingIn(description: string, title: string): string | null {
  const text = description
    .replace(/\s*\([^()]*\)/g, (note) => (ABOUT_THE_REPEAT.test(note) ? '' : note))
    .trim();
  const letters = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (text.length < SHORTEST || ABOUT_THE_REPEAT.test(text)) return null;
  return letters(title).startsWith(letters(text)) ? null : sentence(text);
}

/** One sentence, with a capital letter and a full stop. */
function sentence(text: string): string {
  const clean = stripTags(text)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s,;:]+$/, '');
  const start = clean.charAt(0).toUpperCase() + clean.slice(1);
  return /[.?!]["”’)]?$/.test(start) ? start : `${start}.`;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',
  ...zenodoFile('24461606', 'fred.csv'),

  parse(item) {
    const papers = new Map<string, { title: string; descriptions: Set<string> }>();
    for (const row of parseCsv(item.body)) {
      const text = findingIn(row.description ?? '', row.title_o ?? '');
      if (!row.doi_o || row.doi_o === 'NA' || text === null) continue;
      const doi = normalizeDoi(row.doi_o);
      const paper = papers.get(doi) ?? { title: row.title_o ?? '', descriptions: new Set() };
      paper.descriptions.add(text);
      papers.set(doi, paper);
    }
    return [...papers].map(([doi, { title, descriptions }]) => ({
      native_id: doi,
      url: doiUrl(doi),
      title: stripTags(title) || null,
      fields: {
        descriptions: [...descriptions].slice(0, MOST_DESCRIPTIONS),
        ...(descriptions.size > MOST_DESCRIPTIONS
          ? { more: descriptions.size - MOST_DESCRIPTIONS }
          : {}),
      },
      locator: { version: item.context.commit ?? null },
    }));
  },

  emit(record) {
    const { descriptions, more } = fieldsSchema.parse(record.fields);
    const body = [...descriptions, ...(more ? [`The database lists ${more} more.`] : [])].join(' ');
    return {
      statements: [
        {
          key: 'finding',
          role: 'main',
          label: 'The finding',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: body,
          lean_name: null,
          context_json: { basis: 'description' },
          license_spdx: manifest.license.spdx,
        },
      ],
      refs: [{ scheme: 'doi', value: record.native_id, relation: 'same' }],
    };
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 400, maxChangePct: 10, maxGonePct: 10 },
});
