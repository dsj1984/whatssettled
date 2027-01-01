import { defineAdapter, type FactsInput, listedFacts, nameActor } from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const webUrl = z.url({ protocol: /^https$/ });

const paperSchema = z.strictObject({
  by: z.string().min(1),
  on: z.iso.date(),
  url: webUrl,
  /** What it does for the question, in our words. */
  says: z.string().min(1),
});
type Paper = z.infer<typeof paperSchema>;

const claimSchema = z.strictObject({
  effect: z.enum(['proves', 'disproves']),
  title: z.string().min(1),
});

const problemShape = {
  names: z.array(z.string().min(1)).default([]),
  subfields: z.array(z.string().regex(/^msc:\d{2}$/)).min(1),
  /** The problem as the list words it, where its license allows that. */
  quote: z.string().min(1).optional(),
  asked_by: z.string().min(1).optional(),
  status: z.enum(['proved', 'disproved', 'claimed', 'open']),
  /** The first one decides the status. */
  papers: z.array(paperSchema).default([]),
  /** What the list itself says about the answer, where no paper does. */
  note: z.string().min(1).optional(),
  claim: claimSchema.optional(),
};

const listShape = {
  title: z.string().min(1),
  url: webUrl,
  by: z.string().min(1),
  /** The day it came out. Left out for a list that grew over time. */
  on: z.iso.date().optional(),
  license: z.string().min(1).nullable(),
};

const fileSchema = z.strictObject({
  list: z.string().regex(/^[a-z0-9.-]+$/),
  ...listShape,
  questions: z
    .array(
      z.strictObject({
        ...problemShape,
        /** Its place in the list, and part of the key of its page: never change it. */
        place: z.string().regex(/^[a-z0-9.-]+$/),
        title: z.string().endsWith('?'),
        /** Its own address, where it has one. */
        url: webUrl.optional(),
      }),
    )
    .min(1),
});

const fieldsSchema = z.object({ ...problemShape, list: z.object(listShape) });

/** A claim leaves a question open: nobody else has checked the paper. */
const POSITIONS = {
  proved: 'proved',
  disproved: 'disproved',
  claimed: 'stated_open',
  open: 'stated_open',
} as const;

/** The claim of a paper that it has the answer. */
function claimFacts(
  page: string,
  { effect, title }: z.infer<typeof claimSchema>,
  { by, on, url }: Paper,
): Pick<FactsInput, 'actors' | 'assertions' | 'claims' | 'evidence'> {
  const key = 'claim';
  const authors = by.split(/, | and /).map((name) => nameActor(name));
  return {
    actors: authors,
    claims: [
      {
        key,
        kind: 'result',
        title,
        claimed_at: on,
        not_shown: null,
        source_url: url,
        actor_ids: authors.map(({ id }) => id),
        actor_role: 'claimant',
        about: [{ page, effect }],
      },
    ],
    evidence: [
      {
        key: url,
        claim_key: key,
        kind: 'paper',
        url,
        version_ref: null,
        external_id: null,
        details_json: {},
        stance: 'supports',
      },
    ],
    assertions: authors.slice(0, 1).map(({ id }) => ({
      claim_key: key,
      dimension: 'claimed',
      value: 'asserted',
      actor_id: id,
      method: 'curated',
      method_detail: null,
      evidence_key: url,
      source_url: url,
      asserted_at: on,
    })),
  };
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { list, questions, ...about } = fileSchema.parse(JSON.parse(item.body));
    return questions.map(({ place, title, url = about.url, ...fields }) => ({
      native_id: `${list}-${place}`,
      url,
      title,
      fields: { ...fields, list: about },
    }));
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { names, quote, asked_by, status, papers, note, claim, list } = fields;
    const [subfield, ...also] = fields.subfields;
    const [paper] = papers;
    if (!subfield) throw new Error(`${record.native_id} has no subfield`);
    const key = `workshop:${record.native_id}`;
    const title = record.title ?? '';
    const isSettled = status === 'proved' || status === 'disproved';
    if (isSettled ? !paper && !note : !!claim !== (status === 'claimed'))
      throw new Error(`${record.native_id} is ${status}, and nothing shows it`);
    const decides = isSettled ? paper : undefined;
    const facts = listedFacts({
      key,
      title,
      names,
      label: 'The question',
      question: quote ? null : title,
      quote: quote && list.license ? { text: quote, license: list.license } : undefined,
      subfield,
      also,
      tier: 'formal',
      value: POSITIONS[status],
      word: status,
      url: decides?.url ?? record.url,
      article: decides?.url ?? record.url,
      on: decides?.on ?? (isSettled ? null : (list.on ?? null)),
      ...(decides && {
        saidBy: {
          id: `authors-of-${slugify(decides.url.replace(/^https:\/\/(?:doi\.org\/|arxiv\.org\/abs\/)/, ''))}`,
          name: `${decides.by} (${decides.on.slice(0, 4)})`,
          kind: 'team',
        },
      }),
      facts: [
        ...(asked_by ? [{ name: 'Asked by', value: asked_by, url: record.url }] : []),
        ...papers.map(({ by, on, url, says }) => ({
          name: `${by}, ${on.slice(0, 4)}`,
          value: says,
          url,
        })),
        ...(note ? [{ name: 'The list says', value: note, url: record.url }] : []),
        { name: 'Listed in', value: list.title, url: record.url },
      ],
    });
    return claim && paper ? { ...facts, ...claimFacts(key, claim, paper) } : facts;
  },

  shapeOf: (item) => adapter.parse(item).map(({ fields }) => fields),

  guards: { minRecords: 200, maxChangePct: 10, maxGonePct: 5 },
});
