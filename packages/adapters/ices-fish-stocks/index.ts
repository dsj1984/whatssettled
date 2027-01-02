import {
  decodeEntities,
  defineAdapter,
  type HttpClient,
  listedFacts,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const SERVICE = 'https://sg.ices.dk/StandardGraphsWebServices.asmx';
/** Most stocks are looked at each year, and some only every second or third. */
const YEARS = 3;

/** The size of a stock against the mark that the advice uses. */
const SIZES = {
  Above: 'large',
  'Above trigger': 'large',
  'Above escapement': 'large',
  'Full reproductive capacity': 'large',
  Below: 'small',
  'Below trigger': 'small',
  'Below Itrigger': 'small',
  'Below escapement': 'small',
  'Reduced reproductive capacity': 'small',
  'Increased risk': 'small',
  Undefined: null,
  Unknown: null,
  'Not applicable': null,
} as const;

/** The marks that decide, the stricter one first. */
const MARKS = ['Maximum sustainable yield', 'Precautionary approach'];

const assessmentSchema = z.object({
  key: z.string().regex(/^\d+$/),
  label: z.string().min(1),
  description: z.string().min(1),
  year: z.number().int(),
});
type Assessment = z.output<typeof assessmentSchema>;
const bodySchema = z.object({
  stocks: z.array(
    assessmentSchema.extend({
      statuses: z.array(z.object({ mark: z.string(), size: z.string() })),
    }),
  ),
});
type Stock = z.output<typeof bodySchema>['stocks'][number];

const fieldsSchema = z.object({
  stock: z.string(),
  species: z.string(),
  area: z.string(),
  assessed: z.number().int(),
  /** One for each part of the stock that was looked at. Null where the size is not known. */
  sizes: z.array(z.enum(['large', 'small']).nullable()),
});

const elements = (xml: string, name: string) =>
  xml
    .split(`<${name}>`)
    .slice(1)
    .map((part) => part.split(`</${name}>`)[0] ?? '');
const first = (xml: string, name: string) =>
  decodeEntities(elements(xml, name)[0] ?? '')
    .replace(/\s+/g, ' ')
    .trim();

const assessmentsIn = (xml: string): Assessment[] =>
  elements(xml, 'StocksList')
    .filter((stock) => first(stock, 'Purpose') === 'Advice')
    .map((stock) =>
      assessmentSchema.parse({
        key: first(stock, 'AssessmentKey'),
        label: first(stock, 'StockKeyLabel'),
        description: first(stock, 'StockDescription'),
        year: Number(first(stock, 'AssessmentYear')),
      }),
    );

const statusesIn = (xml: string) =>
  elements(xml, 'StandardGraphStockStatus').map((line) => ({
    mark: first(line, 'lineDescription'),
    size: first(line, 'stockSizeStatus'),
  }));

function byLabel<T extends Assessment>(assessments: readonly T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const each of assessments) groups.set(each.label, [...(groups.get(each.label) ?? []), each]);
  return groups;
}

async function* fetchStocks(http: HttpClient): AsyncIterable<RawItem> {
  const thisYear = new Date().getUTCFullYear();
  const newest = new Map<string, Assessment[]>();
  for (let year = thisYear; year > thisYear - YEARS; year -= 1) {
    const { body } = await http.get(`${SERVICE}/getListStocks?year=${year}`);
    const listed = byLabel(assessmentsIn(body));
    for (const [label, all] of listed) if (!newest.has(label)) newest.set(label, all);
  }
  const stocks: Stock[] = [];
  for (const assessment of [...newest.values()].flat()) {
    const { body } = await http.get(
      `${SERVICE}/getStockStatusValues?assessmentKey=${assessment.key}`,
    );
    stocks.push({ ...assessment, statuses: statusesIn(body) });
  }
  yield {
    name: 'stocks.json',
    url: manifest.homeUrl,
    body: JSON.stringify({ stocks }),
    context: {},
  };
}

function sizeOf({ statuses }: Stock): 'large' | 'small' | null {
  const sizes = MARKS.map((mark) => {
    const line = statuses.find((each) => each.mark === mark);
    return line ? readStatus(SIZES, line.size) : null;
  });
  return sizes.find((size) => size !== null) ?? null;
}

const VERDICTS = {
  large: {
    value: 'confirmed',
    word: 'above the mark for a stock of a good size',
    answer: 'Yes. It is above the mark that the advice on catches uses',
  },
  small: {
    value: 'refuted',
    word: 'below the mark for a stock of a good size',
    answer: 'No. It is below the mark that the advice on catches uses',
  },
  mixed: {
    value: 'mixed',
    word: 'large enough in one part, and too small in another',
    answer: 'It differs between parts of the stock',
  },
  unknown: { value: 'stated_open', word: 'size not known against any mark', answer: null },
} as const;

const PROPER = /^(?:Atlantic|Baltic|European|Greenland|Norway|Senegalese)\b/;

/** "Cod (Gadus morhua) in Division 7.a (Irish Sea)". */
function namesIn(description: string): { species: string; area: string } {
  const [, name = '', rest = ''] = /^([^(]+)\([^)]*\)(.*)$/.exec(description) ?? [];
  if (!name) throw new Error(`A stock is now described as ${description}`);
  const fish = name.trim();
  const places = [...rest.matchAll(/\(([^()]*)\)/g)].map(([, place = '']) => place.trim());
  return {
    species: PROPER.test(fish) ? fish : `${fish.charAt(0).toLowerCase()}${fish.slice(1)}`,
    area: places.at(-1) ?? rest.trim().replace(/^in /, ''),
  };
}

const stocksIn = (item: RawItem) => bodySchema.parse(JSON.parse(item.body)).stocks;

/** Whether each stock of fish in the Northeast Atlantic is large enough, by the body that advises on catches. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  // No page says that something changed.
  probe: async () => null,
  fetch: ({ http }) => fetchStocks(http),

  parse: (item) =>
    [...byLabel(stocksIn(item))].map(([label, parts]) => {
      const [stock] = parts;
      if (!stock) throw new Error(`${label} is empty`);
      const { species, area } = namesIn(stock.description);
      return {
        native_id: slugify(label),
        url: `https://standardgraphs.ices.dk/ViewCharts.aspx?key=${stock.key}`,
        title: `Is the stock of ${species} large enough (${area})?`,
        fields: {
          stock: stock.description,
          species,
          area,
          assessed: stock.year,
          sizes: parts.map(sizeOf),
        },
      };
    }),

  emit(record) {
    const { stock, species, assessed, sizes } = fieldsSchema.parse(record.fields);
    const known = new Set(sizes.filter((size) => size !== null));
    const size = known.size > 1 ? 'mixed' : ([...known][0] ?? null);
    const { value, word, answer } = VERDICTS[size ?? 'unknown'];
    return listedFacts({
      key: `ices-fish-stock:${record.native_id}`,
      title: record.title ?? stock,
      names: [stock],
      label: 'The question',
      question: null,
      subfield: 'own:fisheries',
      tier: 'empirical',
      value,
      word,
      url: record.url,
      article: record.url,
      on: `${assessed}-12-31`,
      facts: [
        ...(answer ? [{ name: 'The answer', value: answer }] : []),
        { name: 'Stock', value: stock },
        { name: 'Species', value: species },
        { name: 'Last assessed', value: String(assessed) },
      ],
    });
  },

  shapeOf: (item) => stocksIn(item).slice(0, 20),
  guards: { minRecords: 150, maxChangePct: 20, maxGonePct: 5 },
});
