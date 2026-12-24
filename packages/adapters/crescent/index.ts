import {
  type ActorInput,
  defineAdapter,
  type FactsInput,
  nameActor,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const eventSchema = z.object({
  id: z.string(),
  date: z.iso.date(),
  kind: z.string(),
  who: z.string().min(1),
  what: z.string().min(1),
  url: z.string().optional(),
  tool: z.string().optional(),
  scope: z.string().optional(),
  covers: z.string().optional(),
  reader: z.string().optional(),
  reads: z.string().optional(),
});
type Event = z.infer<typeof eventSchema>;

const indexSchema = z.object({
  claims: z.array(
    z.object({
      id: z.string().regex(/^ci-\d{4}$/),
      title: z.string().min(1),
      field: z.string(),
      claimants: z.array(z.string().min(1)).min(1),
      not_shown: z.array(z.object({ text: z.string() })),
      events: z.array(eventSchema),
    }),
  ),
});

const fieldsSchema = z.object({
  claimants: z.array(z.string()).min(1),
  events: z.array(eventSchema),
  not_shown: z.array(z.string()),
});

/** What each kind of event is to us. The last three are remarks, which we do not repeat. */
const EVENTS = {
  claim: 'claim',
  artifact: 'evidence',
  machine_check: 'check',
  read: 'review',
  statement: null,
  status: null,
  correction: null,
} as const;

const COVERS = { claim: 'passed', part: 'partial' } as const;

/** Names come with a note, such as "(MIT)" or "(GitHub user, no stated affiliation)". */
const withoutNote = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, '') || name;

/**
 * Who an event is about. The index sometimes writes the claimants in another way,
 * and a check of their own must never look like somebody else's.
 */
function actorOf(who: string, claimants: readonly ActorInput[]): ActorInput {
  const actor = nameActor(withoutNote(who));
  const claimant = claimants.find(({ id }) => `-${actor.id}-`.includes(`-${id}-`));
  const [first] = claimants;
  return claimant ?? (first && /\bauthors?\b/i.test(who) ? first : actor);
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return indexSchema.parse(JSON.parse(item.body)).claims.map((claim) => ({
      native_id: claim.id,
      url: `${manifest.homeUrl}#${claim.id}`,
      title: claim.title,
      fields: {
        claimants: claim.claimants,
        events: claim.events,
        field: claim.field,
        not_shown: claim.not_shown.map((each) => each.text),
      },
    }));
  },

  emit(record) {
    const { claimants: names, events, not_shown } = fieldsSchema.parse(record.fields);
    const claimants = names.map((name) => nameActor(withoutNote(name)));
    const actors = new Map(claimants.map((actor) => [actor.id, actor]));
    const key = 'claim';
    const evidence: NonNullable<FactsInput['evidence']> = [];
    const assertions: NonNullable<FactsInput['assertions']> = [];
    const reviews: NonNullable<FactsInput['reviews']> = [];

    const read = (event: Event) => {
      const kind = readStatus(EVENTS, event.kind);
      if (kind === null) return;
      const url = event.url ?? record.url;
      const actor = actorOf(event.reader ?? event.who, claimants);
      actors.set(actor.id, actor);
      const assertion = {
        claim_key: key,
        actor_id: actor.id,
        method: 'reported',
        evidence_key: null,
        source_url: url,
        asserted_at: event.date,
      } as const;
      switch (kind) {
        case 'claim':
          assertions.push({
            ...assertion,
            dimension: 'claimed',
            value: 'asserted',
            method_detail: null,
          });
          break;
        case 'evidence':
          evidence.push({
            key: event.id,
            claim_key: key,
            kind: 'web_page',
            url,
            version_ref: null,
            external_id: event.id,
            details_json: { published_by: event.who, what: event.what },
            stance: 'supports',
          });
          break;
        case 'check':
          assertions.push({
            ...assertion,
            dimension: 'machine_checked',
            value: readStatus(COVERS, event.covers ?? 'claim'),
            method_detail: event.tool ?? null,
          });
          break;
        case 'review':
          // The index says who read what. It has no field for what they concluded.
          reviews.push({
            claim_key: key,
            reviewer_id: actor.id,
            scope: event.reads ?? event.what,
            url,
            reviewed_at: event.date,
          });
      }
    };
    for (const event of events) read(event);

    return {
      claims: [
        {
          key,
          kind: 'result',
          title: record.title ?? record.native_id,
          claimed_at: events.find((event) => event.kind === 'claim')?.date ?? null,
          not_shown: not_shown.join(' ') || null,
          source_url: record.url,
          actor_ids: [...new Set(claimants.map((actor) => actor.id))],
        },
      ],
      actors: [...actors.values()],
      evidence,
      assertions,
      reviews,
    };
  },

  shapeOf: (item) =>
    indexSchema.parse(JSON.parse(item.body)).claims.map((claim) => ({ ...claim, events: [] })),

  guards: { minRecords: 30, maxChangePct: 10, maxGonePct: 5 },
});
