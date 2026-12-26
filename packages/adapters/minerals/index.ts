import {
  defineAdapter,
  type HttpClient,
  listedFacts,
  type ParsedRecord,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { LETTERS, listOf, manifest } from './manifest.ts';

const fieldsSchema = z.object({
  letter: z.string(),
  mark: z.string().nullable(),
  approval: z.string().nullable(),
  year: z.string().nullable(),
  group: z.string().nullable(),
  code: z.string().nullable(),
  mindat: z.string().nullable(),
});

/** What the marks behind a name mean, in the words of the list. */
const MARKS = {
  D: { value: 'discarded', word: 'discredited' },
  Q: { value: 'stated_open', word: 'questionable/ doubtful' },
  N: { value: 'candidate', word: 'published without approval' },
} as const;

/** One step between two minerals, or one that was never found in nature. Neither is asked about. */
const NOT_ASKED: ReadonlySet<string> = new Set(['I', 'H', 'ch']);

/** `##Axinite-(Fe)<sup>Q</sup> (group: IMA1968 s.p., 1911) 9.BD.20 [http://www.mindat.org/min-1459.html]`, once links are words. */
const ENTRY =
  /^#+\s*(?<name>[^\s(<].*?)\s*(?:<sup>(?<mark>[A-Za-z]+)(?:,[A-Z])?<\/sup>)?\s+[([](?<about>.*?)[)\]](?=\s|<|$)(?<rest>.*)$/;

function mineralIn(line: string, letter: string): ParsedRecord[] {
  const entry = ENTRY.exec(
    line
      .replace(/'{2,}/g, '')
      .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
      .replace('<sup>2+</sup>)', '²⁺)')
      .replace('<sup>3+</sup>)', '³⁺)')
      .replace('IMA(', '(IMA'),
  )?.groups;
  if (!entry) return [];
  const { name: title = '', mark = null, about = '', rest = '' } = entry;
  // Before the number of a proposal, some give the letter of a later ruling.
  const approval =
    /IMA ?\d{4}-\d+\w*/.exec(about)?.[0] ??
    /IMA ?\d{2,4}(?:-\w+| s\.p\.)?/.exec(about)?.[0] ??
    null;
  const year = /\b(?:1[5-9]|20)\d\d\b/.exec(about.replace(/IMA ?\d+\S*/g, ''))?.[0] ?? null;
  // The name of a group of minerals stands above its members, without a year.
  const isGroup = !approval && !year && !/\bold\b|\bBCE?\b|\bCE\b/.test(about);
  if (isGroup || (mark && NOT_ASKED.has(mark))) return [];
  const group = /^([^:]+):/.exec(about)?.[1]?.trim() ?? null;
  return [
    {
      native_id: slugify(title),
      url: listOf(letter),
      title,
      fields: {
        letter,
        mark,
        approval,
        year,
        group: group === 'Y' ? null : group,
        code: /^\s*0?(\d+\.[\w.?]*)/.exec(rest)?.[1]?.replace(/\.$/, '') ?? null,
        mindat: /mindat\.org\/min-(\d+)/.exec(rest)?.[1] ?? null,
      },
    },
  ];
}

/** Every mineral once. A few stand under two letters, by an older name too. */
function mineralsIn(item: RawItem): ParsedRecord[] {
  const all = LETTERS.flatMap((letter) =>
    (item.context[letter] ?? '').split('\n').flatMap((line) => mineralIn(line, letter)),
  );
  return [...new Map(all.map((mineral) => [mineral.native_id, mineral])).values()];
}

async function* fetchLists(http: HttpClient): AsyncIterable<RawItem> {
  const context: Record<string, string> = {};
  for (const letter of LETTERS)
    context[letter] = (await http.get(`${listOf(letter)}?action=raw`)).body;
  yield { name: 'minerals.json', url: manifest.homeUrl, body: '', context };
}

/** "Quartz" is "quartz" within a sentence. */
const inSentence = (name: string) => name.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase());

/** Whether each name in the list stands for a mineral of its own. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  fetch: ({ http }) => fetchLists(http),

  parse: mineralsIn,

  emit(record) {
    const { mark, approval, year, group, code, mindat } = fieldsSchema.parse(record.fields);
    const name = record.title ?? '';
    // A name from before 1959 has no number. The list calls it grandfathered.
    const { value, word } = mark
      ? readStatus(MARKS, mark)
      : { value: 'confirmed' as const, word: approval ?? 'grandfathered' };
    return listedFacts({
      key: `mineral:${record.native_id}`,
      title: `Is ${inSentence(name)} a mineral of its own?`,
      names: [name],
      label: 'The mineral',
      question: null,
      subfield: 'own:minerals',
      tier: 'empirical',
      value,
      word,
      url: record.url,
      article: record.url,
      facts: [
        ...(approval ? [{ name: 'Number of its approval', value: approval }] : []),
        ...(year ? [{ name: 'First described', value: year }] : []),
        ...(group ? [{ name: 'Group', value: group }] : []),
        ...(code ? [{ name: 'Nickel–Strunz class', value: code }] : []),
        ...(mindat
          ? [
              {
                name: 'More about it',
                value: 'Mindat',
                url: `https://www.mindat.org/min-${mindat}.html`,
              },
            ]
          : []),
      ],
    });
  },

  shapeOf: (item) => mineralsIn(item).map(({ fields }) => fields),
  guards: { minRecords: 5500, maxChangePct: 10, maxGonePct: 3 },
});
