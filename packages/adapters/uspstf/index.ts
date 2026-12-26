import {
  defineAdapter,
  type HttpClient,
  htmlToText,
  listedFacts,
  type ParsedRecord,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { shortHash, slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const HOST = 'https://uspstf.ahrq.gov';

const fieldsSchema = z.object({
  topic: z.string().min(1),
  /** The people it is about, in the words of the task force. */
  group: z.string().min(1),
  grade: z.string().min(1),
  date: z.iso.date(),
  subfield: z.string(),
});

/**
 * The question is whether the good of a service outweighs its harm. C stands for a small
 * benefit, D for none or for more harm, and I for too little evidence to say.
 */
const GRADES = {
  A: 'confirmed',
  B: 'confirmed',
  C: 'mixed',
  D: 'not_replicated',
  I: 'stated_open',
} as const;

/** The task force's own definitions, https://uspstf.ahrq.gov/uspstf/grade-definitions */
const MEANING: Record<string, string> = {
  A: 'There is high certainty that the net benefit is substantial.',
  B: 'There is high certainty that the net benefit is moderate or there is moderate certainty that the net benefit is moderate to substantial.',
  C: 'There is at least moderate certainty that the net benefit is small.',
  D: 'There is moderate or high certainty that the service has no net benefit or that the harms outweigh the benefits.',
  I: 'Evidence is lacking, of poor quality, or conflicting, and the balance of benefits and harms cannot be determined.',
};

/** The first that fits a topic, by its title or by the categories of the task force. */
const SUBFIELDS: readonly (readonly [RegExp, string])[] = [
  [/Oral Health|Dental/, '3500'],
  [/Hearing/, '2733'],
  [/tag_cancer\b/, '2730'],
  [/tag_infectious_diseases\b/, '2725'],
  [/tag_mental_health/, '2738'],
  [/tag_(?:obstetric|perinatal)/, '2729'],
  [/tag_cardiovascular/, '2705'],
  [/tag_metabolic/, '2712'],
  [/tag_vision/, '2731'],
  [/tag_musculoskeletal/, '2732'],
  [/tag_pediatric\b/, '2735'],
];
const PUBLIC_HEALTH = '2739';

const ROW = /<tr class='spec_recom[^']*'>\s*<td>(.*?)<\/td>\s*<td>.*?<\/td>\s*<td>(.*?)<\/td>/gs;

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

/** "June      20, 2023". */
function dateOf(text: string): string {
  const [, month = '', day = '', year] = /^(\w+) (\d{1,2}), (\d{4})$/.exec(text) ?? [];
  const at = MONTHS.indexOf(month) + 1;
  if (at === 0) throw new Error(`${text} is not a date`);
  return `${year}-${String(at).padStart(2, '0')}-${day.padStart(2, '0')}`;
}

const partOf = (html: string, attribute: string) =>
  htmlToText(new RegExp(`${attribute}[^>]*>(.*?)</h\\d>`, 's').exec(html)?.[1] ?? '');

/** One record for each group of people. A page without a grade was handed to somebody else. */
function parsePage({ body, name, url }: RawItem): ParsedRecord[] {
  const rows = [...body.matchAll(ROW)].map(([, group = '', grade = '']) => ({
    group: htmlToText(group),
    grade: htmlToText(grade),
  }));
  if (rows.length === 0) return [];
  const topic = partOf(body, 'data-qa="extendedtitle"');
  const date = dateOf(partOf(body, 'data-qa="pubdate"'));
  // Every page also has the categories of its menu, so only those of the article count.
  const tags = /class="recommendation-statement [^"]*"/.exec(body)?.[0] ?? '';
  const subfield =
    SUBFIELDS.find(([sign]) => sign.test(topic) || sign.test(tags))?.[1] ?? PUBLIC_HEALTH;
  return rows.flatMap(({ group, grade }, i) => {
    // Two services for the same people. They share a page, or get none when the grades
    // differ, because only the full text tells them apart.
    const same = rows.filter((row) => slugify(row.group) === slugify(group));
    if (same[0] !== rows[i] || same.some((row) => row.grade !== grade)) return [];
    return [
      {
        native_id: `${name}-${shortHash(slugify(group))}`,
        url,
        title: `${topic} (${group})`,
        fields: { topic, group, grade, date, subfield },
      },
    ];
  });
}

async function* fetchTopics(http: HttpClient): AsyncIterable<RawItem> {
  const topics = new Set<string>();
  for (let page = 1; ; page++) {
    const { body } = await http.get(
      `${HOST}/uspstf/topic_search_results?topic_status=P&PAGE=${page}`,
    );
    const before = topics.size;
    for (const [, topic = ''] of body.matchAll(/\/uspstf\/recommendation\/([\w-]+)/g))
      topics.add(topic);
    // Past the end, the site repeats itself or lists nothing.
    if (topics.size === before) break;
  }
  for (const name of topics) {
    const url = `${HOST}/uspstf/recommendation/${name}`;
    yield { name, url, body: (await http.get(url)).body, context: {} };
  }
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',
  // The list of topics says only the year, so a check could miss a new grade.
  probe: async () => null,
  fetch: ({ http }) => fetchTopics(http),
  parse: parsePage,

  emit(record) {
    const { topic, group, grade, date, subfield } = fieldsSchema.parse(record.fields);
    const value = readStatus(GRADES, grade);
    return listedFacts({
      key: `uspstf:${record.native_id}`,
      title: record.title ?? topic,
      label: 'The question',
      question: `Do the benefits outweigh the harms? Service: “${topic}”. Group: “${group}”.`,
      subfield,
      // The task force writes for family doctors: all of it is care outside hospitals.
      also: ['2714'],
      tier: 'empirical',
      value,
      word: `Grade ${grade}`,
      url: record.url,
      article: record.url,
      on: date,
      facts: [
        { name: 'Grade', value: grade },
        { name: 'What the grade means', value: MEANING[grade] ?? '' },
        { name: 'Decided', value: date },
      ],
    });
  },

  shapeOf: (item) => parsePage(item).map(({ fields }) => fields),
  guards: { minRecords: 100, maxChangePct: 10, maxGonePct: 5 },
});
