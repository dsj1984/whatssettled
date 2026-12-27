import {
  defineAdapter,
  htmlToText,
  listedFacts,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsSchema = z.strictObject({
  approach: z.string().min(1),
  /** What it should prevent, in the words of the Toolkit: "violent crime". */
  aim: z.string().min(1),
  effect: z.string().min(1),
  /** How good the evidence is, from 1 to 5. Zero when there is too little of it to rate. */
  quality: z.number().int().min(0).max(5),
});

const ITEM = /<li class="js-filter-item /;
const NAME = /js-sort-title"[^>]*><a href="([^"]+)"[^>]*>(.*?)<\/a>/s;
const QUALITY = /data-filter-number="quality_of_evidence">(\d)</;
const IMPACT = /title="([^"]*)" role="img" aria-labelledby="approach-impact/;

/** The sentences about the impact, and whether each one means less violence. */
const EFFECTS = {
  'likely to result in large reductions in': true,
  'likely to result in moderate reduction in': true,
  'likely to result in small reductions in': true,
  'unlikely to have an effect on': 'unlikely',
  'likely to increase': false,
  'not enough evidence': null,
} as const;

const SENTENCE = /^The approach is (.+?) (violent crime|Violence Against Women and Girls)\./;

/** From here on the evidence is what the Toolkit calls high. */
const HIGH_QUALITY = 4;

function read(html: string) {
  const [, url = '', name = ''] = NAME.exec(html) ?? [];
  const [, quality = ''] = QUALITY.exec(html) ?? [];
  const sentence = htmlToText(htmlToText(IMPACT.exec(html)?.[1] ?? ''));
  const [, effect, aim] = SENTENCE.exec(sentence) ?? [];
  const approach = htmlToText(name);
  if (!url || !approach || quality === '')
    throw new Error('An approach has lost its name or rating');
  return {
    native_id: slugify(url.replace(/\/$/, '').split('/').at(-1) ?? ''),
    url,
    title: `Does “${approach}” keep young people from violence?`,
    fields: {
      approach,
      aim: aim ?? 'violent crime',
      effect:
        effect ?? (sentence.startsWith('There is not enough') ? 'not enough evidence' : sentence),
      quality: Number(quality),
    },
  };
}

const approachesIn = (item: RawItem) => item.body.split(ITEM).slice(1).map(read);

function verdictOf({ effect, quality }: z.infer<typeof fieldsSchema>) {
  const works = readStatus(EFFECTS, effect);
  // The Toolkit has "very low confidence" in a rating of one.
  if (works === null || quality <= 1) return 'stated_open';
  if (!works) return 'not_replicated';
  if (works === 'unlikely') return works;
  return quality >= HIGH_QUALITY ? 'confirmed' : 'candidate';
}

/** What keeps young people from violence, as the Youth Endowment Fund rates it. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse: approachesIn,

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { approach, aim, effect, quality } = fields;
    const isRated = effect !== 'not enough evidence';
    return listedFacts({
      key: `youth-violence:${record.native_id}`,
      title: record.title ?? approach,
      names: [approach],
      label: 'The question',
      question: null,
      subfield: 'own:crime',
      tier: 'empirical',
      value: verdictOf(fields),
      word: isRated ? `${effect} ${aim}` : effect,
      url: record.url,
      article: record.url,
      facts: [
        { name: 'Effect', value: isRated ? `${effect} ${aim}` : effect },
        ...(quality > 0 ? [{ name: 'Quality of the evidence', value: `${quality} out of 5` }] : []),
      ],
    });
  },

  shapeOf: approachesIn,
  guards: { minRecords: 35, maxChangePct: 20, maxGonePct: 20 },
});
