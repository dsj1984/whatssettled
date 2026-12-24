import {
  decodeEntities,
  defineAdapter,
  type HttpClient,
  parseCsv,
  planetKeys,
  planetPage,
  planetSuffix,
  readStatus,
  stripTags,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { readRemoved } from './removed.ts';

const ORIGIN = 'https://exoplanetarchive.ipac.caltech.edu';
const TAP = `${ORIGIN}/TAP/sync`;
const REMOVED_PAGE = `${ORIGIN}/docs/removed_targets.html`;

/** One row for each planet, with the values the archive prefers. */
const PLANETS =
  'select pl_name,hostname,hd_name,hip_name,tic_id,pl_letter,pl_controv_flag,disc_year,disc_refname,discoverymethod,disc_facility,pl_orbper from ps where default_flag=1 order by pl_name';
const PAPERS =
  "select pl_name,count(distinct pl_refname) as papers from ps where soltype='Published Confirmed' group by pl_name order by pl_name";

/** The archive lists every row of this table as confirmed. The flag marks those that papers question. */
const CONFIRMED = {
  '0': 'Confirmed',
  '1': 'Confirmed, with Controversial Flag',
} as const;

const POSITIONS = {
  Confirmed: 'confirmed',
  'Confirmed, with Controversial Flag': 'disputed',
  'False Positive Planet': 'refuted',
  'Planet with a published refutation': 'refuted',
} as const;

const paperSchema = z.object({ name: z.string().min(1), url: z.url() });
const fieldsSchema = z.object({
  status: z.string(),
  names: z.array(z.string().min(1)).min(1),
  star: z.string().nullable(),
  period_days: z.number().positive().nullable(),
  method: z.string().nullable(),
  facility: z.string().nullable(),
  year: z.string().nullable(),
  papers: z.number().nullable(),
  discovery: paperSchema.nullable(),
  refutations: z.array(paperSchema),
});

function tapUrl(query: string): string {
  const url = new URL(TAP);
  url.searchParams.set('query', query);
  url.searchParams.set('format', 'csv');
  return url.href;
}

async function* fetchArchive(http: HttpClient) {
  const url = tapUrl(PLANETS);
  const planets = await http.get(url);
  const papers = await http.get(tapUrl(PAPERS));
  const removed = await http.get(REMOVED_PAGE);
  yield {
    name: 'planets.csv',
    url,
    body: planets.body,
    context: { papers: papers.body, removed: removed.body },
  };
}

/** The archive gives a reference as a link in HTML, with an address without quotes around it. */
function paperIn(reference: string): { name: string; url: string } | null {
  const url = /href=(\S+)/.exec(reference)?.[1];
  const name = decodeEntities(stripTags(reference)).trim();
  return url && name ? { name, url: decodeEntities(url).replace(/^http:/, 'https:') } : null;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  fetch: ({ http }) => fetchArchive(http),

  parse(item) {
    const papers = new Map(
      parseCsv(item.context.papers ?? '').map((row) => [row.pl_name, Number(row.papers)]),
    );
    const listed = parseCsv(item.body).map((row) => {
      const name = row.pl_name ?? '';
      const suffix = planetSuffix(name);
      const stars = [row.hostname, row.hd_name, row.hip_name, row.tic_id].filter(Boolean);
      const others = suffix?.startsWith('.') === false ? stars.map((s) => `${s} ${suffix}`) : [];
      return {
        native_id: name,
        url: `${ORIGIN}/overview/${encodeURIComponent(name)}`,
        title: name,
        fields: {
          status: readStatus(CONFIRMED, row.pl_controv_flag ?? ''),
          names: [...new Set([name, ...others])],
          star: row.hostname || null,
          period_days: Number(row.pl_orbper) || null,
          method: row.discoverymethod || null,
          facility: row.disc_facility || null,
          year: row.disc_year || null,
          papers: papers.get(name) ?? null,
          discovery: paperIn(row.disc_refname ?? ''),
          refutations: [],
        },
      };
    });
    // A letter can be given again to a planet found later, so the table goes first.
    const known = new Set(listed.map((record) => record.native_id));
    const removed = readRemoved(item.context.removed ?? '')
      .filter(({ names }) => !known.has(names[0] ?? ''))
      .map(({ names, status, page, papers: refutations }) => ({
        native_id: names[0] ?? '',
        url: page ? `${ORIGIN}${page}` : REMOVED_PAGE,
        title: names[0] ?? null,
        fields: {
          status,
          names: [...names],
          star: null,
          period_days: null,
          method: null,
          facility: null,
          year: null,
          papers: null,
          discovery: null,
          refutations: refutations.map((paper) => ({ ...paper })),
        },
      }));
    return [...listed, ...removed];
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    return planetPage({
      title: record.native_id,
      names: fields.names,
      keys: planetKeys(fields.names),
      star: fields.star,
      period_days: fields.period_days,
      opens: true,
      facts: [
        ['How it was found', fields.method],
        ['Found with', fields.facility],
        ['First reported', fields.year],
        ['Paper that first reported it', fields.discovery?.name ?? null, fields.discovery?.url],
        ['Papers with measurements of it', fields.papers],
        ...fields.refutations.map(({ name, url }) => ['Paper that refutes it', name, url] as const),
      ],
      position: {
        value: readStatus(POSITIONS, fields.status),
        word: fields.status,
        url: record.url,
      },
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 5000, maxChangePct: 2, maxGonePct: 2 },
});
