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
import { SAME_AS_ZOO } from './same.ts';

const SITEMAP = 'https://openquantumproblems.com/sitemap.xml';

const fieldsSchema = z.object({
  /** Null for a broad theme, which the catalog gives no status. */
  status: z.string().nullable(),
  /** Its word for how well defined the question is. Null when it gives none. */
  scope: z.string().nullable(),
  area: z.string(),
  statement: z.string().min(1),
  why: z.string().nullable(),
  lean: z.boolean(),
  edited: z.iso.date(),
});

/** From "Statuses" on https://openquantumproblems.com/about. */
const STATUS = {
  Open: 'open',
  /** "Significant partial progress." The question as a whole is open. */
  Improved: 'open',
  /** "A complete solution has been announced and is awaiting independent assessment." */
  'Claimed solved': 'claimed',
} as const;

/** The areas of the catalog, as subjects. */
const AREAS = {
  complexity: ['msc:81P', 'msc:68'],
  entanglement: ['msc:81P'],
  channels: ['msc:81P'],
  nonlocality: ['msc:81P'],
  undecidability: ['msc:81P', '2610'],
  'many-body': ['msc:82', '2610'],
  renormalization: ['msc:82', '2610'],
  spectral: ['msc:81', '2610'],
  qft: ['msc:81', '2610'],
  foundations: ['msc:81', '2610'],
  'open-systems': ['msc:81', '2610'],
  'semiclassical-gravity': ['msc:83', '2610'],
  holography: ['msc:83', '2610'],
  'quantum-gravity': ['msc:83', '2610'],
} as const;

/** Each formula is in the page twice: as TeX inside MathML, and as boxes to look at. */
function formulas(html: string): string {
  let text = '';
  let rest = html;
  for (;;) {
    const start = rest.search(/<span class="katex(?:-display)?">/);
    if (start === -1) return text + rest;
    const isDisplay = rest.startsWith('<span class="katex-display">', start);
    let depth = 0;
    let end = -1;
    for (const tag of rest.slice(start).matchAll(/<(\/?)span\b[^>]*>/g)) {
      depth += tag[1] === '/' ? -1 : 1;
      if (depth > 0) continue;
      end = start + tag.index + tag[0].length;
      break;
    }
    const formula = rest.slice(start, end);
    const tex = /<annotation encoding="application\/x-tex">(.*?)<\/annotation>/s.exec(formula)?.[1];
    if (end === -1 || tex === undefined) throw new Error('A formula has no end or no TeX');
    const mark = isDisplay ? '$$' : '$';
    text += rest.slice(0, start) + mark + tex.trim() + mark;
    rest = rest.slice(end);
  }
}

function text(html: string): string {
  return decodeEntities(stripTags(formulas(html)))
    .replace(/\s+/g, ' ')
    .trim();
}

/** The text between two marks of the page. */
function between(html: string, start: string, end: string): string | null {
  const from = html.indexOf(start);
  if (from === -1) return null;
  const to = html.indexOf(end, from + start.length);
  return to === -1 ? null : html.slice(from + start.length, to);
}

export function entriesOf(sitemap: string): { id: string; url: string; edited: string }[] {
  return [
    ...sitemap.matchAll(
      /<loc>(https:\/\/openquantumproblems\.com\/p\/([A-Z]+\d+))<\/loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})/g,
    ),
  ].map(([, url = '', id = '', edited = '']) => ({ id, url, edited }));
}

async function* fetchPages(http: HttpClient): AsyncIterable<RawItem> {
  const { body: sitemap } = await http.get(SITEMAP);
  for (const { id, url, edited } of entriesOf(sitemap)) {
    const { body } = await http.get(url);
    // After it come scripts that hold the same page a second time.
    const page = between(body, '<body>', '<footer');
    if (page === null) throw new Error(`${id} has no body or no footer`);
    yield { name: id, url, body: page, context: { edited } };
  }
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  async probe({ http }) {
    const { body } = await http.get(SITEMAP);
    const entries = entriesOf(body);
    const newest = entries.map(({ edited }) => edited).sort();
    return `${entries.length} entries, ${newest.at(-1)}`;
  },
  fetch: ({ http }) => fetchPages(http),

  parse({ name, url, body, context }) {
    const title = between(body, '<h2>', '</h2>');
    const badges = body.slice(0, body.indexOf('<h2>'));
    const statement = between(body, '<div class="statement">', '</div>');
    const area = /<a href="\/c\/([a-z-]+)"/.exec(body)?.[1];
    if (title === null || statement === null || area === undefined) {
      throw new Error(`${name} has no title, no statement or no area`);
    }
    const badge = (kind: string) => {
      const found = new RegExp(`<span class="badge ${kind}-[^>]*>(?:<span[^>]*></span>)?([^<]+)<`);
      return found.exec(badges)?.[1] ?? null;
    };
    const why = between(body, '<b>Why this status.</b>', '</aside>');
    return [
      {
        native_id: name,
        url,
        title: text(title),
        fields: {
          status: badge('st'),
          scope: badge('h'),
          area,
          statement: text(statement),
          why: why === null ? null : text(why),
          lean: badges.includes('class="badge lean-badge"'),
          edited: context.edited ?? null,
        },
      },
    ];
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const key = record.native_id;
    // Only of a sharp question does the catalog say that a proof would settle it.
    if (fields.status === null || fields.scope !== 'Sharp') return {};
    const twin = SAME_AS_ZOO[key];
    return {
      page: {
        key: `open-quantum:${key}`,
        title: record.title ?? key,
        names: [`OQM ${key}`],
        label: 'The question',
        subfields: [...readStatus(AREAS, fields.area)],
        ...(twin ? { opens: 'alone' as const, also: [`qiqcop:${twin}`] } : {}),
      },
      statements: [
        {
          key,
          role: 'main',
          label: 'The question',
          kind: 'natural',
          language: 'en',
          body: fields.statement,
          identity_text: fields.statement,
          lean_name: null,
          context_json: {
            facts: [
              ...(fields.why ? [{ name: 'Why this status', value: fields.why }] : []),
              ...(fields.lean
                ? [
                    {
                      name: 'Lean',
                      value:
                        'A claimed solution has a full formal proof, which the list did not run again',
                    },
                  ]
                : []),
              { name: 'Last edited there', value: fields.edited },
            ],
          },
          license_spdx: 'CC-BY-4.0',
        },
      ],
      positions: [
        {
          statement_key: key,
          tier: 'formal',
          value: readStatus(STATUS, fields.status),
          original_word: fields.status,
          source_url: record.url,
          // The date is of the last edit to the page, and not of its status.
          asserted_at: null,
        },
      ],
    };
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 240, maxChangePct: 20, maxGonePct: 5 },
});
