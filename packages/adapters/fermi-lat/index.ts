import {
  defineAdapter,
  type HttpClient,
  listedFacts,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { readFitsTable } from './fits.ts';
import { manifest } from './manifest.ts';

/** What we read of the list, by the names of its columns. */
const COLUMNS = [
  'Source_Name',
  'RAJ2000',
  'DEJ2000',
  'Signif_Avg',
  'ASSOC_FGL',
  'CLASS1',
  'ASSOC1',
  'ASSOC2',
  'Flags',
] as const;

const rowSchema = z.object({
  Source_Name: z.string().regex(/^\w+ J\d{4}\.\d[+-]\d{4}[a-zA-Z]?$/),
  RAJ2000: z.coerce.number().min(0).max(360),
  DEJ2000: z.coerce.number().min(-90).max(90),
  Signif_Avg: z.coerce.number(),
  /** The name in an earlier list. */
  ASSOC_FGL: z.string(),
  /** Capitals when the object is identified, small letters when it only lies in the right place. */
  CLASS1: z.string(),
  ASSOC1: z.string(),
  /** An object that fits less well. */
  ASSOC2: z.string(),
  Flags: z.coerce.number().int(),
});
type Row = z.output<typeof rowSchema>;

/** The classes of the list, in words. */
const KINDS: Readonly<Record<string, string>> = {
  agn: 'active galaxy',
  bcu: 'active galaxy',
  bin: 'pair of stars',
  bll: 'active galaxy',
  css: 'active galaxy',
  fsrq: 'active galaxy',
  gal: 'galaxy',
  gc: 'center of our galaxy',
  glc: 'globular cluster',
  hmb: 'pair of stars',
  lmb: 'pair of stars',
  msp: 'pulsar',
  nlsy1: 'active galaxy',
  nov: 'nova',
  psr: 'pulsar',
  pwn: 'nebula around a pulsar',
  rdg: 'active galaxy',
  sbg: 'galaxy with many new stars',
  sey: 'active galaxy',
  sfr: 'region where stars form',
  snr: 'remnant of a supernova',
  spp: 'remnant of a supernova or nebula around a pulsar',
  ssrq: 'active galaxy',
};
/** The class of an object that is seen at other wavelengths, and that nobody has explained. */
const UNKNOWN = 'unk';

const STATUSES = {
  identified: 'solved_unspecified',
  associated: 'candidate',
  unassociated: 'stated_open',
} as const;

const fieldsSchema = z.object({
  kind: z.string(),
  object: z.string().nullable(),
  weak_match: z.string().nullable(),
  names: z.array(z.string()),
  position: z.string(),
  sigma: z.number(),
  is_flagged: z.boolean(),
});

/** The newest version of the list that the page links to. */
async function newestList(http: HttpClient): Promise<string> {
  const { body } = await http.get(manifest.homeUrl);
  const versions = [...body.matchAll(/href="(gll_psc_v(\d+)\.fit)"/g)];
  const [, name] = versions.toSorted((a, b) => Number(b[2]) - Number(a[2]))[0] ?? [];
  if (!name) throw new Error('The page of the telescope links to no list');
  return new URL(name, manifest.homeUrl).href;
}

async function* fetchList(http: HttpClient): AsyncIterable<RawItem> {
  const url = await newestList(http);
  const rows = readFitsTable((await http.get(url)).body, 'LAT_Point_Source_Catalog', COLUMNS);
  // The file holds the measurements of 16 years, and we keep a few columns.
  const lines = rows.map((row) => COLUMNS.map((name) => row[name]).join('\t'));
  yield { name: 'sources.tsv', url, body: [COLUMNS.join('\t'), ...lines].join('\n'), context: {} };
}

function rowsIn(item: RawItem): Row[] {
  const [header = [], ...rows] = item.body
    .trimEnd()
    .split('\n')
    .map((line) => line.split('\t'));
  return (
    rows
      .map((row) => rowSchema.parse(Object.fromEntries(header.map((name, at) => [name, row[at]]))))
      // A few objects have a second entry for another part of the same light.
      .filter((row) => !/[Bs]$/.test(row.Source_Name))
  );
}

/**
 * The name in the fourth catalog, which papers use, or the one in the newest list. When a
 * source of the catalog turned out to be two, the brighter one keeps its name.
 */
function nameSources(rows: readonly Row[]): Map<string, Row> {
  const named = new Map<string, Row>();
  for (const row of rows.toSorted((a, b) => b.Signif_Avg - a.Signif_Avg)) {
    const older = row.ASSOC_FGL.startsWith('4FGL ') ? row.ASSOC_FGL : row.Source_Name;
    named.set(named.has(older) ? row.Source_Name : older, row);
  }
  return named;
}

function verdictOf(kind: string): keyof typeof STATUSES {
  if (kind === '') return 'unassociated';
  return kind === kind.toUpperCase() && kind.toLowerCase() !== UNKNOWN
    ? 'identified'
    : 'associated';
}

const degrees = (value: number) => `${String(Math.abs(value))}°`;

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: ({ http }) => newestList(http),
  fetch: ({ http }) => fetchList(http),

  parse: (item) =>
    [...nameSources(rowsIn(item))]
      .toSorted(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, row]) => ({
        native_id: name,
        url: manifest.homeUrl,
        title: name,
        fields: {
          kind: row.CLASS1,
          object: row.ASSOC1 || null,
          weak_match: row.ASSOC2 || null,
          names: [...new Set([row.Source_Name, row.ASSOC_FGL])].filter(
            (each) => each !== '' && each !== name,
          ),
          position: `${degrees(Number(row.RAJ2000.toFixed(1)))} east, ${degrees(Number(row.DEJ2000.toFixed(1)))} ${row.DEJ2000 < 0 ? 'south' : 'north'}`,
          sigma: Math.round(row.Signif_Avg),
          is_flagged: row.Flags !== 0,
        },
      })),

  emit(record) {
    const { kind, object, weak_match, names, position, sigma, is_flagged } = fieldsSchema.parse(
      record.fields,
    );
    const code = kind.toLowerCase();
    const inWords = code === '' || code === UNKNOWN ? null : readStatus(KINDS, code);
    const verdict = verdictOf(kind);
    const found = [inWords, object].filter(Boolean).join(', ');
    return listedFacts({
      key: `gamma-ray-source:${record.native_id.toLowerCase().replace(' ', '-')}`,
      title: `What is the gamma-ray source ${record.native_id}?`,
      names: [record.native_id, ...names],
      label: 'The signal',
      question:
        'What sends out the gamma rays that the Fermi space telescope sees at this place in the sky?',
      subfield: 'own:space-signals',
      tier: 'empirical',
      value: STATUSES[verdict],
      word: kind === '' ? verdict : `${verdict}, ${kind}`,
      url: record.url,
      article: record.url,
      facts: [
        ...(found
          ? [{ name: verdict === 'identified' ? 'What it is' : 'Likely source', value: found }]
          : []),
        ...(weak_match ? [{ name: 'Weaker match', value: weak_match }] : []),
        { name: 'Place in the sky', value: position },
        { name: 'Strength of the signal', value: `${sigma} sigma` },
        ...(is_flagged
          ? [{ name: 'Warning', value: 'The list marks this source as less certain than others' }]
          : []),
      ],
    });
  },

  shapeOf: rowsIn,
  guards: { minRecords: 6500, maxChangePct: 20, maxGonePct: 5 },
});
