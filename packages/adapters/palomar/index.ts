import { cleanName, defineAdapter, nameActor, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const pageSchema = z.object({
  entries: z.array(
    z.object({
      id: z.string().regex(/^PALOMAR-\d{4}-\d{2}-\d{2}-\d{6}$/),
      title: z.string().min(1),
      authors: z.array(z.object({ name: z.string() })).min(1),
      formalization: z.object({ theorem_names: z.array(z.string()) }),
      published_at: z.iso.datetime(),
      source: z.object({
        repository: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
        commit: z.string().regex(/^[0-9a-f]{40}$/),
        project_path: z.string().nullable(),
      }),
      status: z.string(),
      trust: z.object({ level: z.string() }),
      version: z.int().positive(),
    }),
  ),
});

const fieldsSchema = z.object({
  authors: z.array(z.string()).min(1),
  commit: z.string(),
  project_path: z.string().nullable(),
  published_at: z.string(),
  repository: z.string(),
  status: z.string(),
  theorem_names: z.array(z.string()),
  trust: z.string(),
  version: z.int(),
});

const PALOMAR = nameActor('Palomar Registry', 'site', manifest.homeUrl);

/** An entry is registered only after every check has passed. */
const STATUS = { registered: 'passed' } as const;

/** `qualified` entries build on one more library than Lean's standard one. */
const TRUST = {
  high: 'Comparator, the Lean kernel and a second kernel',
  qualified:
    'Comparator, the Lean kernel and a second kernel. The statement also relies on a library outside Mathlib',
} as const;

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return pageSchema.parse(JSON.parse(item.body)).entries.map((entry) => ({
      native_id: entry.id,
      url: `${manifest.homeUrl}/entry.html?id=${entry.id}&version=${entry.version}`,
      title: entry.title,
      fields: {
        authors: entry.authors.map(({ name }) => cleanName(name)),
        commit: entry.source.commit,
        project_path: entry.source.project_path,
        published_at: entry.published_at,
        repository: entry.source.repository,
        status: entry.status,
        theorem_names: entry.formalization.theorem_names,
        trust: entry.trust.level,
        version: entry.version,
      },
    }));
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const checked = readStatus(STATUS, fields.status);
    const checks = readStatus(TRUST, fields.trust);
    const authors = new Map(fields.authors.map((name) => [nameActor(name).id, nameActor(name)]));
    const asserted = {
      claim_key: 'proof',
      actor_id: PALOMAR.id,
      evidence_key: 'project',
      source_url: record.url,
      asserted_at: fields.published_at,
    };
    const path = fields.project_path ? `/${fields.project_path}` : '';
    return {
      actors: [PALOMAR, ...authors.values()],
      claims: [
        {
          key: 'proof',
          kind: 'result',
          title: record.title ?? record.native_id,
          claimed_at: fields.published_at,
          not_shown:
            'Registration does not say that the result is new or that an expert has read it.',
          source_url: record.url,
          actor_ids: [...authors.keys()],
          // Some entries are ports of other people's proofs, and the list does not say which.
          actor_role: 'submitter',
        },
      ],
      evidence: [
        {
          key: 'project',
          claim_key: 'proof',
          kind: 'lean_proof',
          url: `https://github.com/${fields.repository}/tree/${fields.commit}${path}`,
          version_ref: fields.commit,
          external_id: record.native_id,
          details_json: { theorem_names: fields.theorem_names, entry_version: fields.version },
          stance: 'supports',
        },
      ],
      assertions: [
        {
          ...asserted,
          dimension: 'claimed',
          value: 'asserted',
          method: 'reported',
          method_detail: null,
        },
        {
          ...asserted,
          dimension: 'formalized',
          value: 'full_proof',
          method: 'reported',
          method_detail: null,
        },
        {
          ...asserted,
          dimension: 'machine_checked',
          value: checked,
          method: 'ran_checker',
          method_detail: checks,
        },
      ],
      refs: [{ scheme: 'palomar', value: record.native_id, relation: 'same' }],
    };
  },

  shapeOf: (item) =>
    z.object({ entries: z.array(z.unknown()) }).parse(JSON.parse(item.body)).entries,

  guards: { minRecords: 4000, maxChangePct: 5, maxGonePct: 2 },
});
