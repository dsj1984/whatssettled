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
import { readSymbol } from './symbols.ts';

const ORIGIN = 'https://pdglive.lbl.gov';
/** OpenAlex: Nuclear and High Energy Physics. */
const SUBFIELD = '3106';

/** The groups whose particles are rated, in words for readers. */
const GROUPS: Readonly<Record<string, string>> = {
  BXXX005: 'Proton, neutron and their excited states',
  BXXX010: 'Delta baryons',
  BXXX012: 'Baryons with charm and anticharm, which may hold five quarks',
  BXXX020: 'Lambda baryons',
  BXXX025: 'Sigma baryons',
  BXXX030: 'Xi baryons',
  BXXX035: 'Omega baryons',
  BXXX040: 'Baryons with one charm quark',
  BXXX043: 'Baryons with two charm quarks',
  BXXX045: 'Baryons with a bottom quark',
  MXXX005: 'Light mesons',
  MXXX020: 'Strange mesons',
  MXXX025: 'Mesons of a charm quark and its antiquark',
  MXXX030: 'Mesons of a bottom quark and its antiquark',
  MXXX035: 'Charmed mesons',
  MXXX040: 'Charmed, strange mesons',
  MXXX045: 'Bottom mesons',
  MXXX046: 'Bottom, strange mesons',
  MXXX049: 'Bottom, charmed mesons',
  MXXX050: 'Mesons that may hold four quarks',
};

/** Baryons have one to four stars, and the group says what each means. Mesons have a dot or none. */
const RATINGS = {
  '****': {
    value: 'confirmed',
    says: '**** Existence is certain, and properties are at least fairly explored.',
  },
  '***': {
    value: 'confirmed',
    says: '*** Existence ranges from very likely to certain, but further confirmation is desirable and/or quantum numbers, branching fractions, etc. are not well determined.',
  },
  '**': { value: 'candidate', says: '** Evidence of existence is only fair.' },
  '*': { value: 'candidate', says: '* Evidence of existence is poor.' },
  '•': { value: 'confirmed', says: '• Indicates established particles.' },
  'no dot': { value: 'candidate', says: 'no •' },
} as const;

/** The two that everybody knows by a name and not by a letter. */
const COMMON_NAMES: Readonly<Record<string, string>> = { p: 'Proton', n: 'Neutron' };

const fieldsSchema = z.object({
  status: z.string(),
  ascii: z.string().min(1),
  group: z.string(),
  other_names: z.array(z.string().min(1)),
});

async function* fetchGroups(http: HttpClient): AsyncIterable<RawItem> {
  const { body } = await http.get(`${ORIGIN}/`);
  const links = body.matchAll(/ParticleGroup\.action\?init=0&amp;node=([BM]XXX\d+)/g);
  const groups = [...new Set([...links].map(([, group = '']) => group))].sort();
  for (const group of groups) {
    const url = `${ORIGIN}/ParticleGroup.action?init=0&node=${group}`;
    yield { name: `${group}.html`, url, body: (await http.get(url)).body, context: {} };
  }
}

const ROW =
  /<a [^>]*href="\.\/Particle\.action\?init=0&amp;node=(\w+)&amp;home=\w+"[^>]*>(.*?)<\/a>/gs;

interface Particle {
  readonly id: string;
  readonly text: string;
  readonly ascii: string;
  readonly rating: string;
  readonly otherNames: string[];
}

/** One line of a group. Null for lines that are no particle, such as "Further States". */
function readRow(id: string, html: string, baryons: boolean): Particle | null {
  const cells = [...html.matchAll(/<td\b[^>]*>(.*?)<\/td>/gs)].map(([, cell = '']) => cell);
  const [named = ''] = (cells.find((cell) => cell.includes('$')) ?? '').split(/<font\b/);
  const symbol = readSymbol(named);
  if (!symbol) return null;
  const words = cells.map((cell) => decodeEntities(stripTags(cell)).trim());
  const rating = baryons
    ? words.find((word) => /^\*+$/.test(word))
    : words.includes('•')
      ? '•'
      : 'no dot';
  if (rating === undefined) return null;
  // After the name, in small print: "was X(3900), aka Z(3900)".
  const notes = /<font style='size:8pt;'>(.*?)<\/font>/s.exec(html)?.[1] ?? '';
  const otherNames = [...notes.matchAll(/\$[^$]+\$/g)].flatMap(
    ([latex]) => readSymbol(latex)?.text ?? [],
  );
  return { id, ...symbol, rating, otherNames };
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  probe: async () => null,
  fetch: ({ http }) => fetchGroups(http),

  parse(item) {
    const node = item.name.replace('.html', '');
    const group = GROUPS[node];
    if (!group) throw new Error(`${node} is a new group of particles`);
    return [...item.body.matchAll(ROW)].flatMap(([, id = '', html = '']) => {
      const particle = readRow(id, html, node.startsWith('B'));
      if (!particle) return [];
      const { text, ascii, rating, otherNames } = particle;
      return [
        {
          native_id: id,
          url: `${ORIGIN}/Particle.action?init=0&node=${id}`,
          title: text,
          fields: { status: rating, ascii, group, other_names: otherNames },
        },
      ];
    });
  },

  emit(record) {
    const { status, ascii, group, other_names } = fieldsSchema.parse(record.fields);
    const { value, says } = readStatus(RATINGS, status);
    const symbol = record.title ?? ascii;
    const common = COMMON_NAMES[ascii];
    const title = common ?? `Particle ${symbol}`;
    const body = `${common ? `The ${common.toLowerCase()}` : `The particle ${symbol}`} exists, and is not a false signal in the data.`;
    return {
      page: {
        key: `particle:${record.native_id.toLowerCase()}`,
        title,
        names: [...new Set([symbol, ascii, ...other_names])],
        label: 'The particle',
        subfields: [SUBFIELD],
        opens: true,
      },
      statements: [
        {
          key: 'particle',
          role: 'main',
          label: 'The particle',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: body,
          lean_name: null,
          context_json: {
            facts: [
              { name: 'Kind of particle', value: group },
              ...(status === 'no dot'
                ? [{ name: 'Mark for established particles (•)', value: 'Not given' }]
                : []),
            ],
            our_words: true,
          },
          license_spdx: null,
        },
      ],
      positions: [
        {
          statement_key: 'particle',
          tier: 'empirical',
          value,
          original_word: says,
          source_url: record.url,
          asserted_at: null,
        },
      ],
    };
  },

  shapeOf: (item) =>
    [...item.body.matchAll(ROW)].map(([, id, html = '']) => ({ id, name: html.includes('$') })),
  guards: { minRecords: 380, maxChangePct: 10, maxGonePct: 5 },
});
