import { z } from 'zod';
import { defineAdapter } from './define.ts';
import { fetchGit, type GitSource } from './git.ts';
import { readLean } from './lean.ts';
import type { SourceManifest } from './manifest.ts';
import type { Adapter, FetchContext, RawItem } from './types.ts';
import { listedFacts } from './wikipedia.ts';

/** What the readers of libraries of the proof assistant Lean share. A page for each file. */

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

const withoutComments = (lean: string) => lean.replace(/\/-[\s\S]*?-\/|--[^\n]*/g, '');

/** "Topology, Compactness" for the file `Topology/Compactness/Lindelof`. */
const placeOf = (path: string) => path.split('/').slice(-2).join(', ');

export interface LeanLibrary extends Pick<Adapter, 'guards' | 'parserVersion'> {
  readonly manifest: SourceManifest & { readonly git: GitSource };
  /** What the keys of its pages start with. */
  readonly keyPrefix: string;
  /** The folder that holds all of it. Its name is left out of the paths. */
  readonly root: string;
  /** Whether a file is about the subject, and not about the tools for it. */
  readonly isKept: (path: string) => boolean;
  /** The subject of a file, as `subfields` of a page takes it. */
  readonly subjectOf: (path: string) => string;
  /** What the stored field `subject` holds for the subject, when that is shorter. */
  readonly prefix?: string;
  /** The title for a file, from its heading. Without it, the heading. */
  readonly titleFor?: (heading: string, path: string) => string;
  /** What a file must not say outside its comments, such as a word that stands in for a proof. */
  readonly unproved?: RegExp;
}

/** An adapter for a library of checked proofs, with its results listed on a page for each file. */
export function defineLeanLibrary({
  keyPrefix,
  root,
  isKept,
  subjectOf,
  prefix = '',
  titleFor = (heading) => heading,
  unproved,
  ...source
}: LeanLibrary) {
  const { git } = source.manifest;
  const start = root === '' ? '' : `${root}/`;
  const pathOf = (name: string) =>
    (name.startsWith(start) ? name.slice(start.length) : name).replace(/\.lean$/, '');
  const titleOf = (item: RawItem) => {
    const path = pathOf(item.name);
    const heading = readLean(item.body).title ?? placeOf(path);
    return titleFor(plain(heading).replace(/\.$/, ''), path);
  };
  const url = (path: string, commit = git.commit) =>
    `${git.url}/blob/${commit}/${start}${path}.lean`;

  return defineAdapter({
    ...source,

    /** Some files share a heading, such as "Prime numbers". Those get their place in the title. */
    async *fetch(_: FetchContext): AsyncIterable<RawItem> {
      const items: RawItem[] = [];
      for await (const item of fetchGit(git)) items.push(item);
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
      if (!isKept(path) || unproved?.test(withoutComments(item.body))) return [];
      const { about, results } = readLean(item.body);
      if (results.length < LEAST_RESULTS) return [];
      const title = titleOf(item);
      return [
        {
          native_id: path,
          url: url(path, item.context.commit),
          title: item.context.shared ? `${title} (${placeOf(path)})` : title,
          fields: {
            folder: path.split('/').slice(0, -1).join('/'),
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
        key: `${keyPrefix}:${record.native_id}`,
        title: record.title ?? '',
        label: 'The topic',
        question: null,
        quote: about ? { text: about, license: 'Apache-2.0' } : undefined,
        subfield: `${prefix}${subject}`,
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

    shapeOf: (item) => {
      const file = readLean(item.body);
      return [{ ...file, results: file.results.slice(0, 1) }];
    },
  });
}
