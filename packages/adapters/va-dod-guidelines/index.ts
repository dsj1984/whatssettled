import { defineAdapter, listedFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const recommendationSchema = z.strictObject({
  /** What the recommendation answers, as a question in our words. */
  title: z.string().endsWith('?'),
  subfield: z.string().regex(/^(?:\d{4}|own:[a-z-]+)$/),
  strength: z.string().min(1),
  /** The sentence of the guideline. */
  text: z.string().min(1),
});
const guidelineSchema = z.strictObject({
  guideline: z.string().min(1),
  published: z.string().regex(/^\d{4}$/),
  url: z.url(),
  /** By the number in the guideline. Part of the key of a page. */
  recommendations: z.record(z.string().regex(/^\d+$/), recommendationSchema),
});
const fieldsSchema = recommendationSchema.omit({ title: true }).extend({
  guideline: z.string(),
  published: z.string(),
});

/** A weak recommendation rests on evidence that new studies may still overturn, so it settles nothing. */
const STRENGTHS = {
  'Strong for': 'confirmed',
  'Weak for': 'candidate',
  'Neither for nor against': 'stated_open',
  'Weak against': 'disputed',
  'Strong against': 'not_replicated',
} as const;

/** Guidelines on the common long illnesses of adults, which doctors of internal medicine treat. */
const INTERNAL_MEDICINE: ReadonlySet<string> = new Set(['ckd', 'copd', 'dm', 'htn', 'lipids']);

const guidelineOf = (item: RawItem) => guidelineSchema.parse(JSON.parse(item.body));

/**
 * What to do about common diseases, by the panels of the Departments of Veterans Affairs and Defense.
 * They weigh the studies, and say how strong each recommendation is and where there is too little to go
 * by.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const { recommendations, url, ...about } = guidelineOf(item);
    const id = item.name.replace(/^.*\/|\.json$/g, '');
    return Object.entries(recommendations).map(([number, { title, ...recommendation }]) => ({
      native_id: `${id}-${number}`,
      url,
      title,
      fields: { ...about, ...recommendation },
    }));
  },

  emit(record) {
    const { guideline, published, strength, subfield, text } = fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `va-dod-guideline:${record.native_id}`,
      title: record.title ?? text,
      label: 'The question',
      question: null,
      subfield,
      also: INTERNAL_MEDICINE.has(record.native_id.replace(/-\d+$/, '')) ? ['2724'] : [],
      tier: 'empirical',
      value: readStatus(STRENGTHS, strength),
      word: strength,
      url: record.url,
      article: record.url,
      on: published,
      facts: [
        { name: 'What the guideline says', value: text },
        { name: 'Strength of the recommendation', value: strength },
        { name: 'Guideline', value: `${guideline} (${published})`, url: record.url },
      ],
    });
  },

  shapeOf: (item) => [guidelineOf(item)],
  guards: { minRecords: 700, maxChangePct: 10, maxGonePct: 5 },
});
