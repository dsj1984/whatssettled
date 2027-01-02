import {
  defineAdapter,
  type HttpClient,
  listedFacts,
  type RawItem,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { causeIn, eventIn } from './cause.ts';
import { manifest } from './manifest.ts';

const SEARCH = 'https://www.gov.uk/api/search.json';
const PER_PAGE = 1000;

interface Branch {
  id: string;
  name: string;
  topic: string;
  subfield: string;
  format: string;
  /** Kinds of reports that can give a cause. The others warn, or count accidents. */
  final: readonly string[];
  /** Kinds that come out while the branch still looks for the cause. */
  early: readonly string[];
}

const BRANCHES: Readonly<Record<string, Branch>> = {
  air: {
    id: 'aaib',
    name: 'Air Accidents Investigation Branch',
    topic: 'Aircraft',
    // Aerospace engineering.
    subfield: '2202',
    format: 'aaib_report',
    final: ['field-investigation', 'formal-report'],
    early: ['special-bulletin'],
  },
  sea: {
    id: 'maib',
    name: 'Marine Accident Investigation Branch',
    topic: 'Ships and boats',
    // Ocean engineering.
    subfield: '2212',
    format: 'maib_report',
    final: [
      'investigation-report',
      'completed-preliminary-examination',
      'investigation-report-on-behalf-of-red-ensign-group',
    ],
    early: [],
  },
  rail: {
    id: 'raib',
    name: 'Rail Accident Investigation Branch',
    topic: 'Railways and trams',
    // Transportation.
    subfield: '3313',
    format: 'raib_report',
    final: ['investigation-report', 'bulletin'],
    early: ['interim-report'],
  },
};

const reportSchema = z.object({
  title: z.string().min(1),
  link: z.string().regex(/^\/[amr]aib-reports\/[\w-]+$/),
  report_type: z.array(z.string()).default([]),
  date_of_occurrence: z.iso.date().nullish(),
  public_timestamp: z.string(),
  indexable_content: z.string().nullish(),
});
type Report = z.output<typeof reportSchema>;
const pageSchema = z.object({ results: z.array(reportSchema), total: z.number().int() });

const fieldsSchema = z.object({
  branch: z.enum(['air', 'sea', 'rail']),
  /** The sentence that gives the cause, or null while the branch looks for it. */
  cause: z.string().nullable(),
  certainty: z.enum(['found', 'likely', 'unknown', 'open']),
  happened: z.string(),
  published: z.string().nullable(),
  report: z.string(),
  topic: z.string(),
});

const VALUES = {
  found: 'confirmed',
  likely: 'candidate',
  unknown: 'stated_open',
  open: 'stated_open',
} as const;
const WORDS = { unknown: 'Cause not found', open: 'Still investigated' } as const;

/** One item for each branch, because an early report counts only until the final one is out. */
async function* fetchReports(http: HttpClient): AsyncIterable<RawItem> {
  for (const [branch, { format, final, early }] of Object.entries(BRANCHES)) {
    const url = new URL(SEARCH);
    url.searchParams.set('filter_format', format);
    for (const type of [...final, ...early]) url.searchParams.append('filter_report_type[]', type);
    url.searchParams.set('order', 'public_timestamp');
    url.searchParams.set('count', String(PER_PAGE));
    url.searchParams.set(
      'fields',
      'title,link,report_type,date_of_occurrence,public_timestamp,indexable_content',
    );
    const results: Report[] = [];
    for (;;) {
      url.searchParams.set('start', String(results.length));
      const { body } = await http.get(url.href);
      const page = pageSchema.parse(JSON.parse(body));
      results.push(...page.results);
      if (results.length >= page.total) break;
      if (page.results.length === 0) throw new Error(`${format}: an empty page before the end`);
    }
    yield {
      name: `${branch}.json`,
      url: url.href,
      body: JSON.stringify({ results, total: results.length }),
      context: {},
    };
  }
}

const reportsOf = (item: RawItem) => pageSchema.parse(JSON.parse(item.body)).results;

/** GOV.UK took over the older reports until February 2016, and gives the day of the move for them. */
const SINCE = '2016-03';

const spaced = (text: string) => text.split(/\s+/).join(' ').trim();

/** "AAIB investigation to Airbus A321, G-OATW" and "Report 08/2006: Derailment at Hatherley". */
const subjectOf = (title: string) =>
  spaced(title)
    .replace(/^AAIB (?:investigation to|Report:) /, '')
    // The day of the report, as in "G-CGNV 141121".
    .replace(/ \d{6}$/, '')
    .replace(/^Aircraft Accident Report (?:AAR )?\d+\/\d+ ?[-–:] ?/, '')
    .replace(/^(?:Report|Bulletin|Interim report|Special bulletin) ?(?:IR|S)?\d*\/\d+ ?:? ?/i, '')
    .replace(/(?: [-–]? ?re-issued.*)?, \d{1,2} \w+ \d{4}$/i, '');

function titleOf(branch: string, title: string, year: string, cause: string | null): string {
  const subject = subjectOf(title);
  return branch === 'air'
    ? `${subject}, ${year}: what caused the ${cause ? eventIn(cause) : 'accident'}?`
    : `${subject}${subject.includes(year) ? '' : ` (${year})`}: what caused it?`;
}

/** What caused an accident in the air, at sea or on rails, by the three branches of the United Kingdom. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  fetch: ({ http }) => fetchReports(http),

  parse(item) {
    const name = item.name.replace('.json', '');
    const branch = BRANCHES[name];
    if (!branch) throw new Error(`${item.name} is no branch`);
    const reports = reportsOf(item);
    const ended = new Set(
      reports
        .filter(({ report_type: [type = ''] }) => branch.final.includes(type))
        .map(({ date_of_occurrence }) => date_of_occurrence),
    );
    return reports.flatMap((report) => {
      const { report_type, date_of_occurrence: happened, public_timestamp: on, title } = report;
      const [type = ''] = report_type;
      // A safety bulletin of long ago without a final report says nothing about today.
      if (!happened) return [];
      const isOpen = branch.early.includes(type) && !ended.has(happened) && on >= SINCE;
      const found = branch.final.includes(type) ? causeIn(report.indexable_content ?? '') : null;
      if (!isOpen && !found) return [];
      const cause = found?.cause ?? null;
      return [
        {
          native_id: report.link.slice(1),
          url: `https://www.gov.uk${report.link}`,
          title: titleOf(name, title, happened.slice(0, 4), cause),
          fields: {
            branch: name,
            cause,
            certainty: found?.certainty ?? 'open',
            happened,
            published: on >= SINCE ? on.slice(0, 10) : null,
            report: spaced(title),
            topic: branch.topic,
          },
        },
      ];
    });
  },

  emit(record) {
    const { branch, cause, certainty, happened, published, report, topic } = fieldsSchema.parse(
      record.fields,
    );
    const { id, name, subfield } = BRANCHES[branch] as Branch;
    return listedFacts({
      key: `uk-accident:${branch}-${record.native_id.split('/')[1]}`,
      title: record.title ?? report,
      label: 'The question',
      question: null,
      subfield,
      tier: 'empirical',
      value: VALUES[certainty],
      word: certainty === 'found' || certainty === 'likely' ? (cause ?? '') : WORDS[certainty],
      url: record.url,
      article: record.url,
      on: published,
      saidBy: { id, name, kind: 'organization' },
      facts: [
        { name: 'Subject', value: topic },
        { name: 'Happened', value: happened },
        { name: 'Report', value: report, url: record.url },
        ...(cause ? [{ name: 'In its words', value: cause }] : []),
      ],
    });
  },

  shapeOf: (item) => reportsOf(item).map(({ indexable_content, ...rest }) => rest),
  guards: { minRecords: 280, maxChangePct: 10, maxGonePct: 5 },
});
