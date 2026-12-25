import { defineAdapter, htmlToText, listedFacts, wikiSection } from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { LIST, manifest } from './manifest.ts';
import { PROPOSALS } from './names.ts';

const CONSIDERED = 'Under_considerations';
const REJECTED = 'Widely_rejected';

const fieldsSchema = z.object({ rejected: z.boolean() });

/**
 * The first cell of every row in a section. Family trees are tables within the rows, so this
 * holds the names of their branches too. That does no harm, because only names we know count.
 */
function namesIn(html: string, section: string): ReadonlySet<string> {
  const cells = wikiSection(html, section).matchAll(
    /<tr\b[^>]*>\s*<t[dh]\b[^>]*>(.*?)(?=<\/t[dh]>|<table\b)/gs,
  );
  return new Set([...cells].map(([, cell = '']) => htmlToText(cell)));
}

/** Larger families that would join known ones, and whether most linguists have rejected them. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const considered = namesIn(item.body, CONSIDERED);
    const rejected = namesIn(item.body, REJECTED);
    return Object.keys(PROPOSALS).flatMap((name) => {
      if (!considered.has(name) && !rejected.has(name)) return [];
      return [
        {
          native_id: slugify(name),
          url: LIST,
          title: name,
          // A rejected proposal can have others as its branches, which may still be considered.
          fields: { rejected: !considered.has(name) },
        },
      ];
    });
  },

  emit(record) {
    const { rejected } = fieldsSchema.parse(record.fields);
    const name = record.title ?? record.native_id;
    const question = PROPOSALS[name];
    if (!question) throw new Error(`${name} is not in names.ts`);
    return listedFacts({
      key: `language-proposal:${record.native_id}`,
      title: `${name} language family`,
      names: [name],
      label: 'The proposal',
      question,
      subfield: 'own:language-families',
      tier: 'empirical',
      value: rejected ? 'discarded' : 'stated_open',
      word: rejected ? 'widely rejected' : 'under consideration',
      url: `${LIST}#${rejected ? REJECTED : CONSIDERED}`,
      article: LIST,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 40, maxChangePct: 20, maxGonePct: 20 },
});
