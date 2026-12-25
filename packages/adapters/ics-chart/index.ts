import {
  defineAdapter,
  type HttpClient,
  htmlToText,
  listedFacts,
  type ParsedRecord,
  type RawItem,
  UnknownStatusWordError,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const CHART = 'https://raw.githubusercontent.com/i-c-stratigraphy/chart/main/chart.ttl';
const POINTS = 'https://stratigraphy.org/gssps/';

const fieldsSchema = z.object({
  rank: z.enum(['Age', 'Period']),
  /** Millions of years ago, as the chart writes it. */
  starts: z.string(),
  is_ratified: z.boolean(),
  /** What the table of boundary points says, such as "Ratified 2018" or "Proposed". */
  status: z.string().nullable(),
  /** Where the point is, or may come to be. */
  place: z.string().nullable(),
});

/** Before the Cambrian the chart has no ages, so a period is the smallest unit. */
const WITHOUT_AGES = new Set(['Paleoproterozoic', 'Mesoproterozoic', 'Neoproterozoic']);

/** The entries of the chart, each from its identifier to the period that ends it. */
const blocksOf = (body: string) =>
  [...body.matchAll(/^gtsd:(\w+)\n {4}a skos:Concept ;\n(.*?)^\.$/gms)].map(
    ([, id = '', block = '']) => ({ id, block }),
  );

/** "CambrianStage10" becomes "Cambrian Stage 10". Some entries have no English name. */
const nameOf = (id: string) => id.replace(/(?<=[a-z])(?=[A-Z\d])/g, ' ');

/** The table of boundary points, by the name of the unit that begins there. */
function readPoints(html: string): Map<string, { status: string; place: string }> {
  const rows = html.matchAll(/<tr data-record="[^"]*\/gssps\/(\w+)">(.*?)<\/tr>/gs);
  return new Map(
    [...rows].map(([, id = '', row = '']) => {
      const cells = [...row.matchAll(/<td\b[^>]*>(.*?)<\/td>/gs)].map(([, cell = '']) =>
        htmlToText(cell),
      );
      const [, , place, , , , status] = cells;
      if (!place || !status) throw new Error(`The point of ${id} has no place or no status`);
      return [id, { place, status }];
    }),
  );
}

function parseChart(item: RawItem): ParsedRecord[] {
  const points = readPoints(item.context.points ?? '');
  return blocksOf(item.body).flatMap(({ id, block }) => {
    const rank = /gts:rank rank:(\w+)/.exec(block)?.[1];
    const parent = /skos:broader gtsd:(\w+)/.exec(block)?.[1] ?? '';
    if (rank !== 'Age' && !(rank === 'Period' && WITHOUT_AGES.has(parent))) return [];
    const starts = /time:hasBeginning\s*\[.*?gtsd:inMYA ([\d.]+)/s.exec(block)?.[1];
    if (!starts) throw new Error(`${id} has no beginning`);
    const point = points.get(id);
    return [
      {
        native_id: id,
        url: point ? POINTS : manifest.homeUrl,
        title: nameOf(id),
        fields: {
          rank,
          starts,
          is_ratified: /gts:ratifiedGSSP true/.test(block),
          status: point?.status ?? null,
          place: point?.place ?? null,
        },
      },
    ];
  });
}

async function* fetchChart(http: HttpClient): AsyncIterable<RawItem> {
  const { body } = await http.get(CHART);
  yield { name: 'chart.ttl', url: CHART, body, context: { points: (await http.get(POINTS)).body } };
}

/** The chart counts in millions of years, which reads badly for the youngest ages. */
const yearsAgo = (millions: string) =>
  Number(millions) < 1
    ? `${Math.round(Number(millions) * 1e6).toLocaleString('en-US')} years ago`
    : `${millions} million years ago`;

/** The last year in "Ratified 1985 as base of Pleistocene; Ratified 2011 as base of Calabrian". */
const ratifiedIn = (status: string | null) =>
  [...(status ?? '').matchAll(/ratif\D*(\d{4})/gi)].at(-1)?.[1] ?? null;

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  fetch: ({ http }) => fetchChart(http),
  parse: parseChart,

  emit(record) {
    const { rank, starts, is_ratified, status, place } = fieldsSchema.parse(record.fields);
    const name = record.title ?? '';
    // "Stage 10" is what the chart calls an age that has no name yet.
    const unit = /Stage \d+$/.test(name) ? name : `the ${name} ${rank.toLowerCase()}`;
    // The chart marks only boundaries that are a place. The table also has those set as a number.
    const isAgreed = status === null ? is_ratified : /\bratif/i.test(status);
    if (status !== null && !isAgreed && !/^proposed/i.test(status)) {
      throw new UnknownStatusWordError(status);
    }
    // Some boundaries are a number of years, and not a place.
    const isPlace = place !== null && !/^(?:defined|will be|gssp not)/i.test(place);
    return listedFacts({
      key: `geologic-start:${record.native_id}`,
      title: `Is the start of ${unit} officially defined?`,
      names: [name],
      label: 'The boundary',
      question: `Have geologists officially agreed on what marks the start of ${unit}, about ${yearsAgo(starts)}?`,
      subfield: '1907',
      tier: 'empirical',
      value: isAgreed ? 'solved_unspecified' : 'stated_open',
      word: status ?? (isAgreed ? 'Ratified' : 'No ratified boundary point'),
      url: record.url,
      article: record.url,
      on: isAgreed ? ratifiedIn(status) : null,
      facts: [
        { name: 'Starts', value: yearsAgo(starts) },
        ...(isPlace ? [{ name: isAgreed ? 'Marked at' : 'Proposed place', value: place }] : []),
      ],
    });
  },

  shapeOf: (item) => parseChart(item).map((record) => record.fields),
  guards: { minRecords: 100, maxChangePct: 10, maxGonePct: 5 },
});
