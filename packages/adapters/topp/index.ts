import {
  decodeEntities,
  defineAdapter,
  type HttpClient,
  type RawItem,
  readStatus,
  stripTags,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const LIST = 'https://topp.openproblem.net/problems_by_number';

const fieldsSchema = z.object({
  /** Null when the entry tells a story and does not open with a word for it. */
  status: z.string().nullable(),
});

/**
 * An entry that is settled says how in a sentence, and some questions ask for a number
 * or a method. So we do not say which way it went.
 */
const STATUS = {
  open: 'open',
  solved: 'solved_unspecified',
  'just solved': 'solved_unspecified',
  settled: 'solved_unspecified',
  'now settled': 'solved_unspecified',
} as const;

/**
 * Since December 2026 a formula stands there twice, as TeX inside MathML and as drawn letters,
 * in spans inside spans. This keeps the TeX.
 */
function withTex(html: string): string {
  const [before = '', ...formulas] = html.split('<span class="katex">');
  return formulas.reduce((done, rest) => {
    let depth = 1;
    let end = rest.length;
    for (const { 0: tag, index } of rest.matchAll(/<\/?span\b[^>]*>/g)) {
      depth += tag.startsWith('</') ? -1 : 1;
      if (depth > 0) continue;
      end = index + tag.length;
      break;
    }
    const tex = /<annotation[^>]*>(.*?)<\/annotation>/s.exec(rest.slice(0, end))?.[1];
    if (tex === undefined) throw new Error('A formula has no TeX');
    return `${done}$${tex.trim()}$${rest.slice(end)}`;
  }, before);
}

function text(html: string): string {
  // The older pages, which a replay still reads, have the TeX alone.
  const withMath = withTex(html).replace(/<span class="math inline">(.*?)<\/span>/gs, '$$$1$$');
  return decodeEntities(stripTags(withMath)).replace(/\s+/g, ' ').trim();
}

/**
 * The word an entry opens with, such as "Open". Null when a remark in parentheses
 * follows at once, as in "Solved (in a certain sense)", because that takes it back.
 */
function statusWord(sentence: string): string | null {
  return (
    /^((?:(?:just|now) )?(?:open|solved|settled|closed|unsolved|withdrawn))\b(?! \()/i.exec(
      sentence,
    )?.[1] ?? null
  );
}

async function* fetchPages(http: HttpClient): AsyncIterable<RawItem> {
  const list = await http.get(LIST);
  const numbers = [...list.body.matchAll(/href='\/p(\d+)'/g)].flatMap(([, number]) => number ?? []);
  for (const number of new Set(numbers)) {
    const url = `${manifest.homeUrl}p${number}`;
    yield { name: `p${number}`, url, body: (await http.get(url)).body, context: {} };
  }
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  // The list of problems does not change when an entry does.
  probe: async () => null,
  fetch: ({ http }) => fetchPages(http),

  parse(item) {
    const title = /<h1[^>]*>Problem\s+\d+:\s+(.*?)<\/h1>/s.exec(item.body)?.[1];
    const said = /<dt>Status(?:\/Conjectures?)?<\/dt>\s*<dd>(.*?)<\/dd>/s.exec(item.body)?.[1];
    if (title === undefined || said === undefined) {
      throw new Error(`${item.name} has no title or no status`);
    }
    return [
      {
        native_id: item.name.slice(1),
        url: item.url,
        title: text(title),
        fields: { status: statusWord(text(said)) },
      },
    ];
  },

  emit(record) {
    const { status } = fieldsSchema.parse(record.fields);
    if (status === null) return {};
    const key = record.native_id;
    const title = record.title ?? `Problem ${key}`;
    return {
      page: {
        key: `topp:${key}`,
        title,
        names: [`TOPP Problem ${key}`],
        label: 'The question',
        subfields: ['msc:68', 'msc:52'],
      },
      statements: [
        {
          key,
          role: 'main',
          label: 'The question',
          kind: 'natural',
          language: 'en',
          // No license lets us copy the wording.
          body: null,
          identity_text: `topp:${key}`,
          lean_name: null,
          context_json: {},
          license_spdx: null,
        },
      ],
      positions: [
        {
          statement_key: key,
          tier: 'formal',
          value: readStatus(STATUS, status.toLowerCase()),
          original_word: status,
          source_url: record.url,
          asserted_at: null,
        },
      ],
    };
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 70, maxChangePct: 10, maxGonePct: 5 },
});
