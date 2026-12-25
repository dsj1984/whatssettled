import {
  defineAdapter,
  type HttpClient,
  htmlToText,
  listedFacts,
  type ParsedRecord,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const HOME = 'https://ies.ed.gov/ncee/wwc';

const fieldsSchema = z.object({
  advice: z.string().min(1),
  evidence: z.string().min(1),
  guide: z.string().min(1),
  /** The month of the guide, and of its last revision where it had one. */
  released: z.string().regex(/\d{4}/),
});

/** The panel gives advice it believes in. The level says how far studies bear it out. */
const LEVELS = {
  'Strong Evidence': 'confirmed',
  'Moderate Evidence': 'candidate',
  'Minimal Evidence': 'stated_open',
} as const;

/** What each guide is about, because advice such as "Build a committed staff" does not say. */
const SUBJECTS: Readonly<Record<string, string>> = {
  1: 'studying and memory',
  2: 'students who struggle with math',
  3: 'young students who struggle with reading',
  4: 'behavior in elementary school',
  5: 'girls in math and science',
  6: 'English learners in elementary school',
  7: 'turning around failing schools',
  8: 'reading in middle and high school',
  10: 'programs outside school hours',
  11: 'getting into college',
  12: 'using test data in teaching',
  14: 'reading comprehension, kindergarten to grade 3',
  15: 'fractions',
  16: 'math problem solving, grades 4 to 8',
  17: 'writing in elementary school',
  18: 'math for young children',
  19: 'English learners, elementary and middle school',
  20: 'algebra',
  21: 'learning to read, kindergarten to grade 3',
  22: 'writing in middle and high school',
  23: 'college students who need to catch up',
  24: 'keeping students from dropping out',
  25: 'technology in college teaching',
  26: 'elementary students who struggle with math',
  27: 'career training at community colleges',
  28: 'advising college students',
  29: 'reading help, grades 4 to 9',
  30: 'getting ready for school',
  31: 'behavior, kindergarten to grade 5',
};

const first = (html: string, pattern: RegExp) => htmlToText(pattern.exec(html)?.[1] ?? '').trim();

/** One record for each piece of advice. A guide that a newer one replaced gets none. */
function parseGuide({ body, name, url }: RawItem): ParsedRecord[] {
  if (/Practice Guide has been updated/.test(body)) return [];
  const guide = first(body, /class="page-header underGuide"[^>]*>(.*?)<\/div>/s);
  const released = first(body, /<strong>Released:\s*<\/strong>(.*?)<\/span>/s);
  const [, ...parts] = body.split(/<div id="pgr\d+[a-z]?" class="pgr /);
  return parts.map((part) => {
    const place = first(part, /class="pgrNumber[^>]*>(.*?)<\/div>/s);
    const advice = first(part, /class="pgrText">(.*?)<\/div>/s)
      // The steps of a piece of advice follow it in the same paragraph.
      .replace(/ Part \d+A\..*$/s, '')
      .replace(/\s+/g, ' ')
      .replace(/\.$/, '');
    return {
      native_id: `${name}-${place}`,
      url,
      title: `${advice} (${SUBJECTS[name] ?? guide})`,
      fields: { advice, evidence: first(part, /name="([^"]* Evidence)"/), guide, released },
    };
  });
}

async function* fetchGuides(http: HttpClient): AsyncIterable<RawItem> {
  const { body } = await http.get(`${HOME}/PracticeGuides`);
  const guides = new Set([...body.matchAll(/\/PracticeGuide\/(\d+)"/g)].map(([, id = '']) => id));
  for (const name of guides) {
    const url = `${HOME}/PracticeGuide/${name}`;
    yield { name, url, body: (await http.get(url)).body, context: {} };
  }
}

/** Advice for teachers and schools, with how strong the evidence for it is. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  // The list of guides does not say when one was revised.
  probe: async () => null,
  fetch: ({ http }) => fetchGuides(http),
  parse: parseGuide,

  emit(record) {
    const { advice, evidence, guide, released } = fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `wwc-guide:${record.native_id}`,
      title: record.title ?? advice,
      label: 'The question',
      question: `Do studies show that this helps students? “${advice}.”`,
      subfield: '3304',
      tier: 'empirical',
      value: readStatus(LEVELS, evidence),
      word: evidence,
      url: record.url,
      article: record.url,
      on: released.match(/\d{4}/g)?.at(-1) ?? null,
      facts: [
        { name: 'Evidence', value: evidence },
        { name: 'Guide', value: guide },
        { name: 'Published', value: released },
      ],
    });
  },

  shapeOf: (item) => parseGuide(item).map(({ fields }) => fields),
  guards: { minRecords: 120, maxChangePct: 10, maxGonePct: 10 },
});
