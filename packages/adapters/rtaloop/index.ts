import { decodeEntities, defineAdapter, listedFacts, stripTags } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

const ENTRY = /<a href=(\d+)\.html>\1<\/a><\/td><td valign=top>(.*?)<\/td>/gs;
const MARK = /^\[([^\]]*)\]\s*/;

/** Questions that can be answered with yes or no. The others ask for a method, or for more work. */
const YES_OR_NO = /^(?:Is|Are|Does|Do|Can|Has|Must)\b.*\?$/;

/**
 * Not marked as solved, although the list's own page about them tells of an answer, or of
 * one to a part (5, 26, 39, 56, 88, 94, 101). For 90 the answer is in Jeż, "Context
 * unification is in PSPACE" (2014), https://doi.org/10.1007/978-3-662-43951-7_21.
 */
const ANSWERED = new Set(['5', '26', '39', '56', '88', '90', '94', '101']);

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return [...item.body.matchAll(ENTRY)].map(([, number = '', cell = '']) => {
      const text = decodeEntities(stripTags(cell)).replace(/\s+/g, ' ').trim();
      const mark = MARK.exec(text)?.[1] ?? null;
      if (mark !== null && mark !== 'Solved')
        throw new Error(`Problem ${number} is marked ${mark}`);
      return {
        native_id: number,
        url: `${manifest.homeUrl}problems/${number}.html`,
        // One of them says "is is".
        title: text.replace(MARK, '').replace(/\b(\w+) \1\b/g, '$1'),
        fields: { solved: mark !== null },
      };
    });
  },

  emit({ native_id, title, url, fields }) {
    const solved = fields.solved === true;
    if (!title || !YES_OR_NO.test(title) || (!solved && ANSWERED.has(native_id))) return {};
    return listedFacts({
      key: `rtaloop:${native_id}`,
      title,
      names: [`RTA Problem ${native_id}`],
      label: 'The question',
      question: null,
      subfield: 'msc:68',
      tier: 'formal',
      // The list was last kept up years ago, so its silence is not proof that nobody has an answer.
      value: solved ? 'solved_unspecified' : 'stated_open',
      word: solved ? 'Solved' : 'On the list, and not marked as solved',
      url,
      article: url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 100, maxChangePct: 10, maxGonePct: 5 },
});
