import { placeOfCode } from '@whatssettled/core';
import { z } from 'zod';
import { defineAdapter } from './define.ts';
import type { SourceManifest } from './manifest.ts';
import { readStatus } from './record.ts';
import type { Adapter, RawItem } from './types.ts';
import { listedFacts } from './wikipedia.ts';

/** What the readers of answers share. An organization tests or rules on many questions of a kind. */

const year = z.string().regex(/^\d{4}$/);
const date = z.union([year, z.iso.date()]);

const listSchema = z.strictObject({
  /** Who gives the answers. */
  by: z.strictObject({ id: z.string().min(1), name: z.string().min(1) }),
  list: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  topic: z.string().min(1),
  /** The year of the answers, or null where the list does not say. */
  decided: year.nullable(),
  subfield: z.string().min(1),
  /** By a name that is part of the key of a page. Never rename them. */
  answers: z.record(
    z.string().regex(/^[a-z\d-]+$/),
    z.strictObject({
      title: z.string().endsWith('?'),
      verdict: z.string(),
      /** The part of the answer that settles it, word for word. */
      word: z.string().min(1),
      /** What the list calls the entry, where that is not a question. */
      entry: z.string().min(1).optional(),
      /** The finding of a test, or the goal of a prize. */
      quote: z.string().min(1).optional(),
      url: z.url({ protocol: /^https$/ }).optional(),
      topic: z.string().min(1).optional(),
      decided: date.optional(),
      subfield: z.string().optional(),
      /** What else the list says, by the name that the page gives it. */
      details: z.record(z.string(), z.string().min(1)).optional(),
    }),
  ),
});

const fieldsSchema = z.object({
  agency: z.string(),
  agency_id: z.string(),
  decided: z.string().nullable(),
  details: z.record(z.string(), z.string()).optional(),
  entry: z.string().nullable(),
  list: z.string(),
  quote: z.string().nullable(),
  subfield: z.string(),
  topic: z.string(),
  verdict: z.string(),
  word: z.string(),
});

/**
 * A test found what was asked, in part, probably, or not at all. A ruling or a prize settles it.
 * Where a field judges texts and finds, one paper often only argues for an answer.
 */
const VERDICTS = {
  argued: 'argued',
  found: 'confirmed',
  likely: 'candidate',
  mixed: 'mixed',
  not_found: 'not_replicated',
  unlikely: 'unlikely',
  inconclusive: 'inconclusive',
  open: 'stated_open',
  settled: 'solved_unspecified',
} as const;

function tierOf(subfield: string): 'empirical' | 'interpretive' {
  const tier = placeOfCode(subfield)?.tier;
  if (tier === 'empirical' || tier === 'interpretive') return tier;
  throw new Error(`${subfield} is no subject of tests or judgment`);
}

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

export interface AnswerSource extends Pick<Adapter, 'guards' | 'parserVersion'> {
  readonly manifest: SourceManifest;
  /** What the keys of its pages start with. */
  readonly keyPrefix: string;
  /** What an answer rests on. Without it, tests. Most fields that study the past judge texts and art. */
  readonly tier?: 'empirical' | 'by subject';
  /** False for a list that many people edit, which does not speak for one organization. */
  readonly speaks?: boolean;
}

/** An adapter for answers copied into this repository, one file for each list. */
export function defineAnswerLists({
  keyPrefix,
  tier = 'empirical',
  speaks = true,
  ...source
}: AnswerSource) {
  return defineAdapter({
    ...source,

    parse(item) {
      const { by, url, answers, ...shared } = listOf(item);
      return Object.entries(answers).map(([name, { title, url: page, ...answer }]) => ({
        native_id: `${by.id}-${name}`,
        url: page ?? url,
        title,
        fields: {
          entry: null,
          quote: null,
          ...shared,
          ...answer,
          agency: by.name,
          agency_id: by.id,
        },
      }));
    },

    emit(record) {
      const answer = fieldsSchema.parse(record.fields);
      const { agency, agency_id, decided, details = {}, entry, list, quote, word } = answer;
      return listedFacts({
        key: `${keyPrefix}:${record.native_id}`,
        title: record.title ?? '',
        label: 'The question',
        question: null,
        subfield: answer.subfield,
        tier: tier === 'empirical' ? tier : tierOf(answer.subfield),
        value: readStatus(VERDICTS, answer.verdict),
        word,
        url: record.url,
        article: record.url,
        on: decided,
        ...(speaks ? { saidBy: { id: agency_id, name: agency, kind: 'organization' } } : {}),
        facts: [
          { name: 'Subject', value: answer.topic },
          ...(entry ? [{ name: 'Entry', value: entry }] : []),
          ...(quote ? [{ name: 'In its words', value: quote }] : []),
          ...Object.entries(details).map(([name, value]) => ({ name, value })),
          { name: 'Listed in', value: list, url: record.url },
        ],
      });
    },

    shapeOf: (item) => [listOf(item)],
  });
}
