import {
  defineAdapter,
  htmlToText,
  settledFacts,
  wikiArticle,
  wikiSection,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { NOT_A_THEORY } from './names.ts';

const DISCARDED = 'Discarded_scientific_theories';

/** The sections we read, with the OpenAlex subfield for each. */
const SUBFIELDS: Readonly<Record<string, string>> = {
  Biology: '1105',
  Chemistry: '1606',
  Physics: 'own:general-physics',
  'Astronomy and cosmology': '3103',
  'Geography and climate': '3305',
  Geology: '1907',
  // Clinical psychology, because the entry is a treatment. The rules for medicine hold for it.
  Psychology: '3203',
  Medicine: '2739',
};

const fieldsSchema = z.object({ section: z.string() });

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    let section = '';
    const seen = new Set<string>();
    const parts = wikiSection(item.body, DISCARDED).matchAll(
      /<h4\b[^>]*>(.*?)<\/h4>|<li\b[^>]*>(.*?)(?=<\/?li\b|<\/?ul\b)/gs,
    );
    return [...parts].flatMap(([, head, entry = '']) => {
      if (head !== undefined) {
        section = htmlToText(head);
        return [];
      }
      // An entry that does not open with a link to its theory is a remark on something else.
      const url = wikiArticle(entry);
      const [, link = '', after = ''] = /^\s*<a\b[^>]*>(.*?)<\/a>(.*)$/s.exec(entry) ?? [];
      const title = htmlToText(link);
      const id = slugify(title);
      if (!url || !(section in SUBFIELDS) || /^['’]s\b/.test(htmlToText(after))) return [];
      if (NOT_A_THEORY.has(title) || seen.has(id)) return [];
      seen.add(id);
      return [{ native_id: id, url, title, fields: { section } }];
    });
  },

  emit(record) {
    const { section } = fieldsSchema.parse(record.fields);
    const subfield = SUBFIELDS[section];
    if (!subfield) throw new Error(`No field for the section ${section}`);
    return settledFacts({
      key: `theory:${record.native_id}`,
      title: record.title ?? record.native_id,
      label: 'The theory',
      question: null,
      subfield,
      tier: 'empirical',
      value: 'discarded',
      word: 'discarded',
      url: `${manifest.homeUrl}#${DISCARDED}`,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 40, maxChangePct: 20, maxGonePct: 20 },
});
