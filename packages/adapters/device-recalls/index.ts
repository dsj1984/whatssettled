import {
  defineAdapter,
  type HttpClient,
  listedFacts,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const SERVICE = 'https://api.fda.gov/device';
/** The first year in which the FDA's list of serious recalls is complete. */
const FIRST_YEAR = 2012;
/** The service gives no more than 1,000 entries in one answer, and a recall can have dozens. */
const EVENTS_PER_REQUEST = 20;
const MOST = 1000;

const countSchema = z.object({
  results: z.array(z.object({ term: z.union([z.string(), z.number()]).transform(String) })),
});
/** One product of a recall. Only what a page needs is kept, because the lists of lots are huge. */
const entrySchema = z.object({
  cfres_id: z.string(),
  res_event_number: z.string(),
  recalling_firm: z.string(),
  product_description: z.string().default(''),
  reason_for_recall: z.string().default(''),
  root_cause_description: z.string().default(''),
  recall_status: z.string(),
  event_date_initiated: z.iso.date().optional(),
  event_date_terminated: z.iso.date().optional(),
  openfda: z.object({ device_name: z.string().optional() }).default({}),
});
type Entry = z.output<typeof entrySchema>;
const answerSchema = z.object({
  meta: z.object({ results: z.object({ total: z.number() }) }),
  results: z.array(entrySchema),
});
const bodySchema = z.object({ entries: z.array(entrySchema) });

/** What the FDA says went wrong. Null where the company still looks, or never found out. */
const CAUSES: Readonly<Record<string, string | null>> = {
  'Component change control': 'A part was changed without enough control',
  'Component design/selection': 'The design or choice of a part',
  'Device Design': 'The design of the device',
  'Employee error': 'A mistake by an employee',
  'Environmental control': 'Poor control of the surroundings where it was made',
  'Equipment maintenance': 'Poor upkeep of equipment',
  'Error in labeling': 'A mistake in the label or instructions',
  'Incorrect or no expiration date': 'A wrong or missing expiration date',
  'Labeling Change Control': 'A label was changed without enough control',
  'Labeling False and Misleading': 'A false or misleading label',
  'Labeling design': 'The design of the label or instructions',
  'Labeling mix-ups': 'Labels were mixed up',
  'Material/Component Contamination': 'A contaminated material or part',
  'Mixed-up of materials/components': 'Materials or parts were mixed up',
  'No Marketing Application': 'The device was sold without the permission it needed',
  'Nonconforming Material/Component': 'A material or part that did not meet its requirements',
  'Package design/selection': 'The design or choice of the packaging',
  Packaging: 'The packaging',
  'Packaging change control': 'The packaging was changed without enough control',
  'Packaging process control': 'Poor control of how it was packed',
  'Process change control': 'The way it is made was changed without enough control',
  'Process control': 'Poor control of how it was made',
  'Process design': 'The design of the way it is made',
  'Release of Material/Component prior to receiving test results':
    'A material or part was used before its test results were in',
  'Reprocessing Controls': 'Poor control of how used devices were made ready again',
  'Software Design Change': 'A change in the design of the software',
  'Software Manufacturing/Software Deployment': 'How the software was built or installed',
  'Software change control': 'The software was changed without enough control',
  'Software design': 'The design of the software',
  'Software design (manufacturing process)': 'The design of software used in making it',
  'Software in the Use Environment': 'Software at the place where it was used',
  'Use error': 'A mistake in using the device',
  'Vendor change control': 'A supplier changed something without enough control',
  'Under Investigation by firm': null,
  Pending: null,
  'Unknown/Undetermined by firm': null,
};
/** Says nothing about the cause, and that nobody looks for it. */
const SILENT = new Set(['Other', '']);
const NEVER_FOUND = 'Unknown/Undetermined by firm';

const fieldsSchema = z.object({
  causes: z.array(z.string()).min(1),
  device: z.string().nullable(),
  ended: z.iso.date().nullable(),
  entries: z.number().int(),
  firm: z.string().min(1),
  products: z.array(z.string()),
  reason: z.string(),
  started: z.iso.date(),
  status: z.string(),
});

async function get<T>(http: HttpClient, path: string, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(JSON.parse((await http.get(`${SERVICE}/${path}`)).body));
}

async function eventsIn(http: HttpClient, year: number): Promise<string[]> {
  const search = `classification:"Class+I"+AND+report_date:[${year}0101+TO+${year}1231]`;
  const { results } = await get(
    http,
    `enforcement.json?search=${search}&count=event_id&limit=${MOST}`,
    countSchema,
  );
  if (results.length === MOST) throw new Error(`${year} has too many recalls for one answer`);
  return results.map(({ term }) => term);
}

async function* fetchRecalls(http: HttpClient): AsyncIterable<RawItem> {
  const events = new Set<string>();
  const now = new Date();
  // In the first days of a year the list for it can be empty, which the service calls an error.
  const last = now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
  for (let year = FIRST_YEAR; year <= last; year += 1) {
    for (const event of await eventsIn(http, year)) events.add(event);
  }
  const ids = [...events].sort();
  const entries: Entry[] = [];
  for (let i = 0; i < ids.length; i += EVENTS_PER_REQUEST) {
    const names = ids.slice(i, i + EVENTS_PER_REQUEST).map((id) => `"${id}"`);
    const answer = await get(
      http,
      `recall.json?search=res_event_number:(${names.join('+')})&limit=${MOST}`,
      answerSchema,
    );
    if (answer.meta.results.total > MOST) throw new Error('An answer was cut short');
    entries.push(...answer.results);
  }
  yield {
    name: 'recalls.json',
    url: manifest.homeUrl,
    body: JSON.stringify({ entries }),
    context: {},
  };
}

const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

const ADJECTIVE = /^(?:Automatic|Continuous|Electrosurgical)$/i;

/** "Pump, Infusion" is an infusion pump. Words after the second comma only narrow it down. */
export function deviceOf(name: string | undefined): string | null {
  const words = clean((name ?? '').replace(/\([^)]*\)?/g, ' ')).replace(/[.,]$/, '');
  if (!words) return null;
  const [thing = '', kind] = words.split(/ ?, ?/);
  const inOrder = !kind ? thing : ADJECTIVE.test(thing) ? `${thing} ${kind}` : `${kind} ${thing}`;
  return inOrder
    .split(' ')
    .map((word) => (/^[A-Z][a-z]/.test(word) || word.length === 1 ? word.toLowerCase() : word))
    .join(' ')
    .replace(/\bx-ray\b/i, 'X-ray')
    .replace(/(?<=-)[A-Z](?=[a-z])/g, (letter) => letter.toLowerCase());
}

const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const unique = (values: readonly string[]) => [...new Set(values)];

function recallOf(entries: readonly Entry[]) {
  const [first] = entries;
  const started = entries.flatMap((each) => each.event_date_initiated ?? []).sort()[0];
  if (!first || !started) return null;
  const words = unique(entries.map((each) => each.root_cause_description.trim())).filter(
    (word) => !SILENT.has(word),
  );
  const found = words.filter((word) => readStatus(CAUSES, word) !== null);
  const isOver = entries.every((each) => /^Terminated/.test(each.recall_status));
  // The recall ended, and the list still says that the company is looking.
  const causes = found.length > 0 ? found : isOver ? words.filter((w) => w === NEVER_FOUND) : words;
  if (causes.length === 0) return null;
  const device = deviceOf(first.openfda.device_name);
  return {
    native_id: first.res_event_number,
    url: `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfRES/res.cfm?id=${first.cfres_id}`,
    title: `What went wrong with the ${device ?? 'medical device'} that ${clean(first.recalling_firm)} recalled on ${day.format(new Date(started))}?`,
    fields: {
      causes,
      device,
      ended: isOver
        ? (entries
            .flatMap((each) => each.event_date_terminated ?? [])
            .sort()
            .at(-1) ?? null)
        : null,
      entries: entries.length,
      firm: clean(first.recalling_firm),
      products: unique(entries.map((each) => clean(each.product_description).slice(0, 200))).slice(
        0,
        3,
      ),
      reason: clean(first.reason_for_recall),
      started,
      status: isOver ? 'Terminated' : 'Open',
    },
  };
}

const entriesIn = (item: RawItem) => bodySchema.parse(JSON.parse(item.body)).entries;

/** What was behind each of the most serious recalls of medical devices in the US. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  // The service does not say when a recall changed.
  probe: async () => null,
  fetch: ({ http }) => fetchRecalls(http),

  parse(item) {
    const byEvent = new Map<string, Entry[]>();
    for (const entry of entriesIn(item)) {
      const event = entry.res_event_number;
      byEvent.set(event, [...(byEvent.get(event) ?? []), entry]);
    }
    return [...byEvent.values()].flatMap((entries) => recallOf(entries) ?? []);
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { causes, ended, entries, firm, products, reason, started } = fields;
    const answers = causes.flatMap((cause) => readStatus(CAUSES, cause) ?? []);
    return listedFacts({
      key: `device-recall:${record.native_id}`,
      title: record.title ?? firm,
      label: 'The question',
      question: null,
      // Biomedical engineering.
      subfield: '2204',
      tier: 'empirical',
      value: answers.length > 0 ? 'solved_unspecified' : 'stated_open',
      word: causes.join('; '),
      url: record.url,
      article: record.url,
      on: answers.length > 0 ? ended : null,
      facts: [
        ...(answers.length > 0
          ? [
              {
                name: 'The answer',
                value: [
                  answers[0],
                  ...answers.slice(1).map((a) => `${a.charAt(0).toLowerCase()}${a.slice(1)}`),
                ].join(', and '),
              },
            ]
          : []),
        ...(reason ? [{ name: 'Why it was recalled', value: reason }] : []),
        { name: 'Recall began', value: started },
        ...(ended ? [{ name: 'Recall ended', value: ended }] : []),
        { name: 'Company', value: firm },
        ...products.filter(Boolean).map((value) => ({ name: 'Product', value })),
        ...(entries > products.length
          ? [{ name: 'Products in the recall', value: String(entries) }]
          : []),
      ],
    });
  },

  shapeOf: (item) => entriesIn(item).slice(0, 20),
  guards: { minRecords: 800, maxChangePct: 20, maxGonePct: 5 },
});
