import { defineAdapter, htmlToText, settledFacts } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { ENTRIES } from './names.ts';

/** The pages also report proofs from this year. For those we wait for who checked them. */
const LAST_YEAR = 2023;

const LISTS: readonly [page: RegExp, list: string][] = [
  [/Hilbert/, 'hilbert'],
  [/Smale/, 'smale'],
  [/Thurston/, 'thurston'],
  [/Simon/, 'simon'],
];

/** "Resolved." or "Proved by ...". The Painlevé conjecture has a sentence of its own. */
const IS_SOLVED =
  /^(?:\([a-z]\) )?(?:Resolved|Solved|Proved|Essentially solved|In 1988, Xia gave)\b/;

const fieldsSchema = z.object({ by: z.string().nullable(), years: z.string() });

/**
 * "Solved by Brock, Canary, and Minsky." Longer accounts also name people who did a part
 * or something else, so only a sentence that opens this way is read.
 */
function solversIn(status: string): string | null {
  const [, after] =
    /^(?:\([a-z]\) )?(?:Resolved\. )?(?:Solved|Proved|Resolved) (?:independently )?(?:by|through (?:the )?work of) (.*)$/.exec(
      status,
    ) ?? [];
  const [names = ''] = after?.split(/ \(|;|, (?:building|and later)| using|\.$/) ?? [];
  return names !== '' && names.length < 80 ? names : null;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const list = LISTS.find(([page]) => page.test(decodeURIComponent(item.name)))?.[1];
    if (!list) throw new Error(`${item.name} is not one of the lists`);
    // Data for the editor of Wikipedia, which holds tags of its own.
    const html = item.body.replace(/ data-mw=(?:"[^"]*"|'[^']*')/g, '');
    const tables = [...html.matchAll(/<table\b[^>]*\bwikitable\b.*?<\/table>/gs)];
    return tables.flatMap(([table], index) => {
      // Simon wrote two lists, and the page has them in order.
      const name = list === 'simon' ? `simon-${index === 0 ? 1984 : 2000}` : list;
      let number = '';
      return [...table.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs)].flatMap(([, row = '']) => {
        const cells = [...row.matchAll(/<t[dh]\b[^>]*>(.*?)<\/t[dh]>/gs)].map(([, cell = '']) =>
          htmlToText(cell),
        );
        // A problem with parts has its number only in the first row.
        const first = /^(\d+)(?:st|nd|rd|th)$/.exec(cells[0] ?? '')?.[1];
        if (first) number = first;
        const [asked = '', status = '', years = ''] = [cells[first ? 1 : 0], ...cells.slice(-2)];
        const last = Number(/(\d{4})$/.exec(years)?.[1]);
        if (!IS_SOLVED.test(status) || !(last <= LAST_YEAR)) return [];
        const part = /^\(([a-z])\)/.exec(asked)?.[1] ?? /^\(([a-z])\)/.exec(status)?.[1] ?? '';
        const id = `${name}-${number}${part}`;
        const title = ENTRIES[id]?.title;
        if (title === undefined) return [];
        return [{ native_id: id, url: item.url, title, fields: { by: solversIn(status), years } }];
      });
    });
  },

  emit(record) {
    const { by, years } = fieldsSchema.parse(record.fields);
    const entry = ENTRIES[record.native_id];
    if (!entry) throw new Error(`${record.native_id} is not in names.ts`);
    return settledFacts({
      key: `problem-list:${record.native_id}`,
      ...(entry.page ? { page: entry.page } : {}),
      title: entry.title,
      label: entry.page ? entry.title : 'The problem',
      question: entry.question,
      subfield: `msc:${entry.msc}`,
      tier: 'formal',
      value: 'solved_unspecified',
      word: `solved${by ? ` by ${by}` : ''}, ${years}`,
      url: record.url,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 35, maxChangePct: 20, maxGonePct: 20 },
});
