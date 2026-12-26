import {
  defineAdapter,
  type FetchContext,
  fetchGit,
  listedFacts,
  type RawItem,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { readLean } from './lean.ts';
import { manifest } from './manifest.ts';
import { subjectOf } from './subjects.ts';

/** Folders about the proof assistant itself, and not about mathematics. */
const TOOLS = new Set(['Control', 'Deprecated', 'Lean', 'Tactic', 'Testing', 'Util']);
/** A file with fewer results is a stepping stone for others and makes no page. */
const LEAST_RESULTS = 5;
const LONGEST_ABOUT = 700;
const LONGEST_SENTENCE = 240;

const fieldsSchema = z.object({
  /** Where the file is, such as `Topology/Compactness`. It sorts the topics. */
  folder: z.string(),
  subject: z.string(),
  about: z.string().nullable(),
  results: z.array(z.object({ name: z.string(), line: z.number(), about: z.string().optional() })),
});

const pathOf = (name: string) => name.replace(/^Mathlib\//, '').replace(/\.lean$/, '');

/** Without the marks of Markdown. The site shows formulas between dollar signs itself. */
const plain = (text: string) =>
  text
    // `{name}` and similar say what the code after them is.
    .replace(/\{\w+(?: "[^"]*")?\}(?=[`[])/g, '')
    .replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/`+|\*\*/g, '')
    // Emphasis, and not the sign for multiplying.
    .replace(/(?<!\S)([*_])(?=\S)([^*_]+)(?<=\S)\1(?![\w*])/g, '$2')
    .replace(/\s+/g, ' ')
    .trim();

/** The first paragraph, unless it leads up to a list or a formula and says little without it. */
function firstParagraph(text: string): string | null {
  const paragraph = plain((text.split(/\n\s*\n/)[0] ?? '').split(/^\s*[*-] /m)[0] ?? '');
  const isWhole = /[.!?)]$/.test(paragraph) && paragraph.split('$').length % 2 === 1;
  return isWhole && paragraph.length <= LONGEST_ABOUT ? paragraph : null;
}

/** The first sentence, unless it is long or holds a formula that a list cannot show. */
function firstSentence(text: string): string | null {
  const [sentence = ''] = plain(text.split(/\n\s*\n/)[0] ?? '').split(/(?<=[.?!]) (?=[A-Z])/);
  const fits = sentence.length <= LONGEST_SENTENCE && !/\$|:$/.test(sentence);
  return fits && sentence !== '' ? sentence : null;
}

/** "Topology, Compactness" for the file `Topology/Compactness/Lindelof`. */
const placeOf = (path: string) => path.split('/').slice(-2).join(', ');

const titleOf = (item: RawItem) =>
  plain(readLean(item.body).title ?? placeOf(pathOf(item.name))).replace(/\.$/, '');

const url = (path: string, commit = manifest.git.commit) =>
  `${manifest.git.url}/blob/${commit}/Mathlib/${path}.lean`;

/**
 * The library of the Lean proof assistant, with a page for each of its files on mathematics.
 * A file is about one topic and says so in its heading. Its theorems are listed on the page.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  /** Some files share a heading, such as "Prime numbers". Those get their place in the title. */
  async *fetch(_: FetchContext): AsyncIterable<RawItem> {
    const items: RawItem[] = [];
    for await (const item of fetchGit(manifest.git)) items.push(item);
    const seen = new Map<string, number>();
    for (const item of items) {
      const title = titleOf(item).toLowerCase();
      seen.set(title, (seen.get(title) ?? 0) + 1);
    }
    for (const item of items) {
      const isShared = (seen.get(titleOf(item).toLowerCase()) ?? 0) > 1;
      yield isShared ? { ...item, context: { ...item.context, shared: 'yes' } } : item;
    }
  },

  parse(item) {
    const path = pathOf(item.name);
    const folders = path.split('/').slice(0, -1);
    if (folders.length === 0 || TOOLS.has(folders[0] ?? '')) return [];
    const { about, results } = readLean(item.body);
    if (results.length < LEAST_RESULTS) return [];
    const title = titleOf(item);
    return [
      {
        native_id: path,
        url: url(path, item.context.commit),
        title: item.context.shared ? `${title} (${placeOf(path)})` : title,
        fields: {
          folder: folders.join('/'),
          subject: subjectOf(path),
          about: firstParagraph(about),
          results: results.map(({ name, line, about: comment }) => {
            const sentence = firstSentence(comment);
            return { name, line, ...(sentence ? { about: sentence } : {}) };
          }),
        },
      },
    ];
  },

  emit(record) {
    const { about, folder, results, subject } = fieldsSchema.parse(record.fields);
    const count = `${results.length} results`;
    return listedFacts({
      key: `mathlib-topic:${record.native_id}`,
      title: record.title ?? '',
      names: [`Mathlib/${record.native_id}.lean`],
      label: 'The topic',
      question: null,
      quote: about ? { text: about, license: 'Apache-2.0' } : undefined,
      subfield: `msc:${subject}`,
      tier: 'formal',
      value: 'proved',
      word: `${count}, each with a proof that a computer checked`,
      url: record.url,
      article: record.url,
      facts: [{ name: 'Part of the library', value: folder.split('/').join(', ') }],
      topic: {
        title: `The ${count}`,
        note: 'By their names in the library. Each link leads to the exact statement and its proof.',
        base: `${record.url}#L`,
        findable: true,
        lists: [
          {
            name: count,
            entries: results.map(({ name, line, about: text }) => ({
              name,
              at: String(line),
              ...(text ? { text } : {}),
            })),
          },
        ],
      },
    });
  },

  shapeOf: (item) => [{ ...readLean(item.body), results: readLean(item.body).results.slice(0, 1) }],
  guards: { minRecords: 5500, maxChangePct: 5, maxGonePct: 5 },
});
