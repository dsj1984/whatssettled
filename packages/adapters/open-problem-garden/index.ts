import {
  defineAdapter,
  type FactsInput,
  listedFacts,
  nameActor,
  readStatus,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { parse } from 'yaml';
import { z } from 'zod';
import { GARDEN, manifest } from './manifest.ts';

const webUrl = z.url({ protocol: /^https$/ });

const paperSchema = z.strictObject({
  by: z.string().min(1),
  /** The day it came out, or only the year where that is all we know. */
  on: z.union([z.iso.date(), z.string().regex(/^\d{4}$/)]),
  url: webUrl,
  /** What it does for the question, in our words. */
  says: z.string().min(1),
});
type Paper = z.infer<typeof paperSchema>;

const fieldsShape = {
  names: z.array(z.string().min(1)).default([]),
  subfields: z.array(z.string().regex(/^msc:\d{2}$/)).min(1),
  question: z.string().regex(/[.?]$/),
  asked: z.strictObject({ by: z.string().min(1), url: webUrl.optional() }),
  status: z.enum(['proved', 'disproved', 'claimed', 'open']),
  /** The first one decides the status. */
  papers: z.array(paperSchema).min(1),
  /** Left out when another source already lists the claim. */
  claim: z
    .strictObject({ effect: z.enum(['proves', 'disproves']), title: z.string().min(1) })
    .optional(),
};
const fieldsSchema = z.object(fieldsShape);
const entrySchema = z.strictObject({
  ...fieldsShape,
  /** The address of the entry at the Garden. */
  id: z.string().regex(/^[a-z0-9_]+$/),
  title: z.string().min(1),
});

/** A claim leaves a question open: the Garden lists it, and nobody else has checked the paper. */
const POSITIONS = {
  proved: 'proved',
  disproved: 'disproved',
  claimed: 'stated_open',
  open: 'stated_open',
} as const;

const dayOf = ({ on }: Paper) => (on.length === 4 ? null : on);

/** The claim of the first paper that it has the answer. */
function claimFacts(
  page: string,
  { effect, title }: NonNullable<z.infer<typeof fieldsSchema>['claim']>,
  paper: Paper,
): Pick<FactsInput, 'actors' | 'assertions' | 'claims' | 'evidence'> {
  const key = 'claim';
  const authors = paper.by.split(/, | and /).map((name) => nameActor(name));
  const claimed_at = dayOf(paper);
  return {
    actors: authors,
    claims: [
      {
        key,
        kind: 'result',
        title,
        claimed_at,
        not_shown: null,
        source_url: paper.url,
        actor_ids: authors.map(({ id }) => id),
        actor_role: 'claimant',
        about: [{ page, effect }],
      },
    ],
    evidence: [
      {
        key: paper.url,
        claim_key: key,
        kind: 'paper',
        url: paper.url,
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
      evidence_key: paper.url,
      source_url: paper.url,
      asserted_at: claimed_at,
    })),
  };
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return z
      .array(entrySchema)
      .parse(parse(item.body))
      .map(({ id, title, ...fields }) => ({
        native_id: id,
        url: `${GARDEN}/op/${id}`,
        title,
        fields,
      }));
  },

  emit(record) {
    const { names, subfields, question, asked, status, papers, claim } = fieldsSchema.parse(
      record.fields,
    );
    const [subfield, ...also] = subfields;
    const [paper] = papers;
    if (!subfield || !paper) throw new Error(`${record.native_id} has no subfield or no paper`);
    const key = `garden:${record.native_id}`;
    const isClaimed = status === 'claimed';
    const facts = listedFacts({
      key,
      title: record.title ?? '',
      names,
      label: 'The question',
      question,
      subfield,
      also,
      tier: 'formal',
      value: readStatus(POSITIONS, status),
      word: status,
      url: isClaimed ? record.url : paper.url,
      article: isClaimed ? record.url : paper.url,
      on: isClaimed ? null : dayOf(paper),
      ...(!isClaimed && {
        saidBy: {
          id: `authors-of-${slugify(paper.url.replace(/^https:\/\/(?:doi\.org\/|arxiv\.org\/abs\/)/, ''))}`,
          name: `${paper.by} (${paper.on.slice(0, 4)})`,
          kind: 'team',
        },
      }),
      facts: [
        { name: 'Asked by', value: asked.by, url: asked.url ?? record.url },
        ...papers.map(({ by, on, url, says }) => ({
          name: `${by}, ${on.slice(0, 4)}`,
          value: says,
          url,
        })),
        { name: 'Listed in', value: 'Open Problem Garden', url: record.url },
      ],
    });
    return claim ? { ...facts, ...claimFacts(key, claim, paper) } : facts;
  },

  shapeOf: (item) => adapter.parse(item).map(({ fields }) => fields),

  guards: { minRecords: 55, maxChangePct: 10, maxGonePct: 5 },
});
