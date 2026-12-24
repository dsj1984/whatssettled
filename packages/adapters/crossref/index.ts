import {
  defineAdapter,
  doiUrl,
  type HttpClient,
  nameActor,
  normalizeDoi,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const API = 'https://api.crossref.org/works';
/** Longer lists take Crossref more than ten seconds each. */
const PER_REQUEST = 40;
const LISTABLE = /^10\.\d{4,9}\/[^\s,]+$/;

const updateSchema = z.object({
  type: z.string(),
  DOI: z.string().optional(),
  source: z.string(),
  updated: z.object({ 'date-time': z.iso.datetime() }),
});
const workSchema = z.object({
  DOI: z.string(),
  title: z.array(z.string()).optional(),
  publisher: z.string(),
  'updated-by': z.array(updateSchema).optional(),
});
const pageSchema = z.object({ message: z.object({ items: z.array(workSchema) }) });

const noticeSchema = z.object({ type: z.string(), on: z.iso.date(), url: z.string() });
type Notice = z.output<typeof noticeSchema>;
const fieldsSchema = z.object({ publisher: z.string(), notices: z.array(noticeSchema).min(1) });

/** Null for a notice that takes nothing back, such as a new edition. */
const NOTICES = {
  retraction: 'retracted',
  withdrawal: 'retracted',
  removal: 'retracted',
  expression_of_concern: 'expression_of_concern',
  partial_retraction: 'expression_of_concern',
  correction: 'corrected',
  corrigendum: 'corrected',
  erratum: 'corrected',
  reinstatement: 'reinstated',
  addendum: null,
  clarification: null,
  new_edition: null,
  new_version: null,
} as const;
type Value = Exclude<(typeof NOTICES)[keyof typeof NOTICES], null>;

const WEIGHT: Record<Value, number> = {
  corrected: 1,
  expression_of_concern: 2,
  retracted: 3,
  reinstated: 4,
};

async function* fetchWorks(http: HttpClient, dois: readonly string[]): AsyncIterable<RawItem> {
  // One value that is not a DOI makes Crossref refuse the whole list, and so does a comma.
  const listed = dois.filter((doi) => LISTABLE.test(doi));
  for (let from = 0; from < listed.length; from += PER_REQUEST) {
    const url = new URL(API);
    const batch = listed.slice(from, from + PER_REQUEST);
    url.searchParams.set('filter', batch.map((doi) => `doi:${doi}`).join(','));
    url.searchParams.set('select', 'DOI,title,publisher,updated-by');
    url.searchParams.set('rows', String(PER_REQUEST));
    const { body } = await http.get(url.href);
    yield { name: `works-${from}.json`, url: url.href, body, context: {} };
  }
}

/**
 * The publisher and Retraction Watch often report the same notice. It counts once, with the
 * date of Retraction Watch: some publishers give the date of the paper as that of the notice.
 */
function noticesOf(updates: readonly z.output<typeof updateSchema>[], paper: string): Notice[] {
  const notices = new Map<string, Notice>();
  const watchLast = updates.toSorted(
    (a, b) => Number(a.source === 'retraction-watch') - Number(b.source === 'retraction-watch'),
  );
  for (const { type, DOI, updated } of watchLast) {
    if (Object.hasOwn(NOTICES, type) && NOTICES[type as keyof typeof NOTICES] === null) continue;
    const notice = {
      type,
      on: updated['date-time'].slice(0, 10),
      url: doiUrl(normalizeDoi(DOI ?? paper)),
    };
    notices.set(`${type} ${notice.url}`, notice);
  }
  return [...notices.values()].sort((a, b) =>
    a.on === b.on ? (a.type < b.type ? -1 : 1) : a.on < b.on ? -1 : 1,
  );
}

/** The notice that stands. A correction does not undo a warning, and only a reinstatement does. */
function standing(notices: readonly Notice[]): { notice: Notice; value: Value } | null {
  let stands: { notice: Notice; value: Value } | null = null;
  for (const notice of notices) {
    const value = readStatus(NOTICES, notice.type);
    if (value === null) continue;
    if (!stands || stands.value === 'reinstated' || WEIGHT[value] >= WEIGHT[stands.value]) {
      stands = { notice, value };
    }
  }
  return stands;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '3',

  probe: async () => null,
  fetch: ({ http, known }) => fetchWorks(http, known('doi', true)),

  parse(item) {
    return pageSchema.parse(JSON.parse(item.body)).message.items.flatMap((work) => {
      const doi = normalizeDoi(work.DOI);
      const notices = noticesOf(work['updated-by'] ?? [], doi);
      // Nearly every paper has none. Those are not kept.
      if (notices.length === 0) return [];
      return [
        {
          native_id: doi,
          url: doiUrl(doi),
          title: work.title?.[0]?.replace(/\s+/g, ' ').trim() || null,
          fields: { publisher: work.publisher, notices },
        },
      ];
    });
  },

  emit(record) {
    const { publisher, notices } = fieldsSchema.parse(record.fields);
    const actor = nameActor(publisher, 'organization');
    const stands = standing(notices);
    if (!stands) return {};
    const key = 'notice';
    return {
      actors: [actor],
      claims: [
        {
          key,
          kind: 'result',
          title: record.title ?? record.native_id,
          claimed_at: null,
          not_shown: null,
          source_url: record.url,
          actor_ids: [actor.id],
          same_as: `paper:${record.native_id}`,
        },
      ],
      assertions: [
        {
          claim_key: key,
          dimension: 'retracted',
          value: stands.value,
          actor_id: actor.id,
          method: 'reported',
          method_detail: 'Notice listed by Crossref',
          evidence_key: null,
          source_url: stands.notice.url,
          asserted_at: stands.notice.on,
        },
      ],
      refs: [{ scheme: 'doi', value: record.native_id, relation: 'same' }],
    };
  },

  shapeOf: (item) =>
    pageSchema.parse(JSON.parse(item.body)).message.items.map(({ DOI, publisher }) => ({
      DOI,
      publisher,
    })),
  guards: { minRecords: 10, maxChangePct: 20, maxGonePct: 20 },
});
