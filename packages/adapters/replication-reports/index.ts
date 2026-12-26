import {
  defineAdapter,
  doiUrl,
  type FactsInput,
  readStatus,
  teamActor,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const repeatSchema = z.strictObject({
  /** The DOI of the report at Zenodo. */
  doi: z.string().startsWith('10.5281/zenodo.'),
  title: z.string().min(1),
  authors: z.string().min(1),
  year: z.string().regex(/^\d{4}$/),
  /** How Claude read the summary of the report. */
  outcome: z.string().min(1),
});
const paperSchema = z.strictObject({
  doi: z.string().startsWith('10.'),
  title: z.string().min(1),
  authors: z.string().min(1),
  year: z.string().regex(/^\d{4}$/),
  /** Its number at OpenAlex, which says what the paper is about. */
  openalex: z
    .string()
    .regex(/^W\d+$/)
    .optional(),
  repeats: z.array(repeatSchema).min(1),
});
const listSchema = z.array(paperSchema);
const fieldsSchema = paperSchema.omit({ doi: true, title: true });

/** The last three gather new data. The others use the data of the paper again. */
const OUTCOMES = {
  'the results held': { dimension: 'reproduced', value: 'passed' },
  'the results held in part, or with problems': { dimension: 'reproduced', value: 'partial' },
  'the main result did not hold': { dimension: 'reproduced', value: 'failed' },
  // The Institute's own table of papers in Psychological Science.
  'all of the numbers could be calculated again': { dimension: 'reproduced', value: 'passed' },
  'some of the numbers could be calculated again': { dimension: 'reproduced', value: 'partial' },
  'the results held with new data': { dimension: 'replicated', value: 'passed' },
  'the results held in part with new data': { dimension: 'replicated', value: 'partial' },
  'the main result did not hold with new data': { dimension: 'replicated', value: 'failed' },
} as const;

/** Papers in economics, politics and psychology that others calculated again. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    listSchema.parse(JSON.parse(item.body)).map(({ doi, title, ...fields }) => ({
      native_id: doi,
      url: doiUrl(doi),
      title,
      fields,
    })),

  emit(record): FactsInput {
    const { authors, year, openalex, repeats } = fieldsSchema.parse(record.fields);
    const title = record.title ?? record.native_id;
    const label = `${authors} (${year})`;
    const finding = `The finding reported in “${title.replaceAll('“', '‘').replaceAll('”', '’')}”, ${label}.`;
    const team = teamActor(record.native_id, label, record.url);
    const studies = repeats.map((repeat) => {
      const url = doiUrl(repeat.doi);
      return {
        ...repeat,
        ...readStatus(OUTCOMES, repeat.outcome),
        url,
        actor: teamActor(repeat.doi, `${repeat.authors} (${repeat.year})`, url),
      };
    });
    return {
      statements: [
        {
          key: 'finding',
          role: 'main',
          label: 'The finding',
          kind: 'natural',
          language: 'en',
          body: finding,
          identity_text: finding,
          lean_name: null,
          context_json: { basis: 'title' },
          license_spdx: manifest.license.spdx,
        },
      ],
      actors: [team, ...studies.map(({ actor }) => actor)],
      claims: [
        {
          key: 'paper',
          kind: 'result',
          title,
          claimed_at: year,
          not_shown: null,
          source_url: record.url,
          actor_ids: [team.id],
        },
      ],
      evidence: [
        {
          key: 'paper',
          claim_key: 'paper',
          kind: 'paper',
          url: record.url,
          version_ref: null,
          external_id: record.native_id,
          details_json: {},
          stance: 'supports',
        },
        ...studies.map((study) => ({
          key: study.doi,
          claim_key: 'paper',
          kind: 'paper' as const,
          url: study.url,
          version_ref: null,
          external_id: study.doi,
          details_json: {
            repeat: study.dimension,
            by: study.actor.name,
            title: study.title,
            year: study.year,
            result: study.value,
            words: study.outcome,
            // The Institute sends each paper to people who had no part in it.
            shares_authors: false,
            doi: study.doi,
          },
          stance: study.value === 'failed' ? ('attacks' as const) : ('supports' as const),
        })),
      ],
      assertions: [
        {
          claim_key: 'paper',
          dimension: 'claimed',
          value: 'asserted',
          actor_id: team.id,
          method: 'reported',
          method_detail: null,
          evidence_key: null,
          source_url: record.url,
          asserted_at: year,
        },
        ...studies.map((study) => ({
          claim_key: 'paper',
          dimension: study.dimension,
          value: study.value,
          actor_id: study.actor.id,
          method: 'reported' as const,
          method_detail: `The report says that ${study.outcome}`,
          evidence_key: study.doi,
          source_url: study.url,
          asserted_at: study.year,
        })),
      ],
      refs: [
        { scheme: 'doi', value: record.native_id, relation: 'same' },
        ...(openalex ? [{ scheme: 'openalex', value: openalex, relation: 'same' } as const] : []),
      ],
    };
  },

  shapeOf: (item) => listSchema.parse(JSON.parse(item.body)),
  guards: { minRecords: 355, maxChangePct: 10, maxGonePct: 5 },
});
