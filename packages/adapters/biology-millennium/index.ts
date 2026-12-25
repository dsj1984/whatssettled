import { defineAdapter, htmlToText, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { placeOfCode } from '@whatssettled/core';
import { manifest, PAGE } from './manifest.ts';
import { ENTRIES } from './names.ts';

/** The names of the problems, each in a tag of its own. */
function namesIn(item: RawItem): ReadonlySet<string> {
  const start = item.body.indexOf('<ol id="problems"');
  if (start === -1) throw new Error('The page has no list of problems');
  const list = item.body.slice(start);
  return new Set(
    [...list.matchAll(/<span\b[^>]*>([^<]+)<\/span>/g)].map(([, t = '']) => htmlToText(t)),
  );
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const names = namesIn(item);
    return Object.entries(ENTRIES).flatMap(([id, { find, title }]) =>
      names.has(find) ? [{ native_id: id, url: PAGE, title, fields: {} }] : [],
    );
  },

  emit(record) {
    const entry = ENTRIES[record.native_id];
    if (!entry) throw new Error(`${record.native_id} is not in names.ts`);
    const place = placeOfCode(entry.subfield);
    if (!place) throw new Error(`There is no subfield ${entry.subfield}`);
    return listedFacts({
      key: `biology-millennium:${record.native_id}`,
      title: entry.title,
      names: [entry.find],
      label: 'The question',
      question: entry.question,
      subfield: entry.subfield,
      tier: place.tier,
      value: 'stated_open',
      word: 'Millennium Problem for Biology',
      url: record.url,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map(({ native_id }) => ({ native_id })),
  guards: { minRecords: 8, maxChangePct: 20, maxGonePct: 20 },
});
