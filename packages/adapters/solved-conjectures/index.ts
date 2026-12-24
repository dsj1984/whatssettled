import {
  defineAdapter,
  htmlToText,
  readStatus,
  wikiArticle,
  wikiSection,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { DISPROVED, FIELDS, NOW_A_THEOREM } from './names.ts';

/** The headings of the two sections we read. The one between them and the open ones is mixed. */
const PROVED = 'Conjectures_now_proved_(theorems)';
const REFUTED = 'Disproved_(no_longer_conjectures)';

/**
 * Wikipedia also adds proofs that were announced last month. Its word is enough for one that
 * has stood for years. For a newer one we wait for the sources that record who checked it.
 */
const LAST_YEAR = 2023;

const RESULTS = { proved: 'proved', disproved: 'disproved' } as const;

const fieldsSchema = z.object({
  result: z.string(),
  by: z.string().nullable(),
  /** As the list has it, such as "1983 onwards". */
  year: z.string().nullable(),
  field: z.string().nullable(),
});

/** "Bieberbach conjecture, 1916" and "Hirsch conjecture (disproved 2010)" without the end. */
function nameOf(html: string): string {
  const name = htmlToText(html)
    .replace(/^(.*? conjecture) (?:that|also known as|of Thurston)\b.*$/, '$1')
    .replace(/,(?: .*)?$/, '')
    .replace(/ \([^)]*\)$/, '')
    .trim();
  return /^[a-z]{2}/.test(name) ? `${name[0]?.toUpperCase()}${name.slice(1)}` : name;
}

function provedIn(html: string) {
  return [...wikiSection(html, PROVED).matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs)].flatMap(
    ([, row = '']) => {
      const cells = [...row.matchAll(/<td\b[^>]*>(.*?)<\/td>/gs)].map(([, cell = '']) => cell);
      const [date = '', by = '', name = '', field = ''] = cells;
      // The head of the table, and rows that somebody left empty.
      if (htmlToText(name) === '') return [];
      const year = htmlToText(date).replace(/ \([^)]*\)$/, '');
      if (!(Number(/\d{4}/.exec(year)?.[0]) <= LAST_YEAR)) return [];
      return [{ name, year, by: htmlToText(by), field: htmlToText(field), result: 'proved' }];
    },
  );
}

function disprovedIn(html: string) {
  return [...wikiSection(html, REFUTED).matchAll(/<li\b[^>]*>(.*?)<\/li>/gs)].flatMap(
    ([, name = '']) =>
      htmlToText(name).includes('not a conjecture to start with')
        ? []
        : [{ name, year: null, by: null, field: null, result: 'disproved' }],
  );
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return [...provedIn(item.body), ...disprovedIn(item.body)].map(({ name, ...fields }) => ({
      native_id: slugify(nameOf(name)),
      url: wikiArticle(name) ?? manifest.homeUrl,
      title: nameOf(name),
      fields,
    }));
  },

  emit(record) {
    const { result, by, year, field } = fieldsSchema.parse(record.fields);
    const key = record.native_id;
    const title = record.title ?? key;
    const theorem = NOW_A_THEOREM[title];
    const subject = (result === 'proved' ? FIELDS[field ?? ''] : DISPROVED[title]) ?? '00';
    const who = by && by !== 'Collective work' ? ` by ${by}` : '';
    return {
      page: {
        key: theorem ? `theorem:${theorem.id}` : `conjecture:${key}`,
        title,
        names: theorem ? [theorem.name] : [],
        label: 'The conjecture',
        subfields: [`msc:${subject}`],
      },
      statements: [
        {
          key,
          role: 'main',
          label: 'The conjecture',
          kind: 'natural',
          language: 'en',
          // The article explains it, and its text has a license that ours does not fit.
          body: null,
          identity_text: `conjecture:${key}`,
          lean_name: null,
          context_json: {},
          license_spdx: null,
        },
      ],
      positions: [
        {
          statement_key: key,
          tier: 'formal',
          value: readStatus(RESULTS, result),
          original_word: `${result}${who}${year ? `, ${year}` : ''}`,
          source_url: `${manifest.homeUrl}#${result === 'proved' ? PROVED : REFUTED}`,
          // The year is that of the proof, and not of the edit that says so.
          asserted_at: null,
        },
      ],
    };
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 70, maxChangePct: 20, maxGonePct: 10 },
});
