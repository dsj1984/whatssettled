import {
  defineAdapter,
  firstTable,
  htmlToText,
  settledFacts,
  wikiArticle,
  wikiSection,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const TIMELINE = 'Timeline_of_decipherments';

/** Scholars argue about a decipherment for decades, so a newer one is left out. */
const LAST_YEAR = 2005;

/** Language and linguistics, among the arts and humanities. */
const LINGUISTICS = '1203';

const fieldsSchema = z.object({ by: z.string(), year: z.string() });

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const [, ...rows] = firstTable(wikiSection(item.body, TIMELINE));
    return rows.flatMap(([script = '', by = '', date = '']) => {
      const year = htmlToText(date);
      // The list itself says "disputed" and "almost fully" of some.
      if (/disputed|almost|part/i.test(htmlToText(script))) return [];
      if (!(Number(/\d{4}/.exec(year)?.[0]) <= LAST_YEAR)) return [];
      return script.split(/,(?=[^()]*$)/).flatMap((part) => {
        const url = wikiArticle(part);
        if (!url) return [];
        // The article has the full name, such as "Maya script" for "Maya".
        const title = decodeURI(url)
          .replace(/^.*\/wiki\/|#.*$/g, '')
          .replaceAll('_', ' ');
        return [{ native_id: slugify(title), url, title, fields: { by: htmlToText(by), year } }];
      });
    });
  },

  emit(record) {
    const { by, year } = fieldsSchema.parse(record.fields);
    const name = record.title ?? record.native_id;
    return settledFacts({
      key: `script:${record.native_id}`,
      title: `Decipherment of ${name}`,
      names: [name],
      label: 'Can it be read?',
      question: `Can we read this ancient writing: ${name}?`,
      subfield: LINGUISTICS,
      tier: 'interpretive',
      value: 'solved_unspecified',
      word: `deciphered by ${by}, ${year}`,
      url: `${manifest.homeUrl}#${TIMELINE}`,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 15, maxChangePct: 20, maxGonePct: 20 },
});
