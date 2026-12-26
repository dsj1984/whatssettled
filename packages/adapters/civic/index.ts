import { defineAdapter, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { asksWhatToTake } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { changeName, diseaseName, sentence, therapyNames } from './wording.ts';

const COLUMNS = {
  id: 'assertion_id',
  profile: 'molecular_profile',
  disease: 'disease',
  therapies: 'therapies',
  type: 'assertion_type',
  direction: 'assertion_direction',
  significance: 'significance',
  level: 'amp_category',
  summary: 'assertion_summary',
  reviewed: 'last_review_date',
  flagged: 'is_flagged',
} as const;
type Column = keyof typeof COLUMNS;
const rowSchema = z.record(z.enum(Object.keys(COLUMNS) as [Column, ...Column[]]), z.string());
type Row = z.output<typeof rowSchema>;

const wordsSchema = z.object({ change: z.string(), disease: z.string(), therapies: z.string() });
type Words = z.output<typeof wordsSchema>;

/** What the list can say of a change, as a question and as the sentence that answers it. */
const KINDS = {
  response: {
    title: ({ change, disease, therapies }: Words) =>
      `Does ${disease} with ${change} respond to ${therapies}?`,
    body: ({ change, disease, therapies }: Words) =>
      `${sentence(disease)} with ${change} responds to ${therapies}.`,
  },
  resistance: {
    title: ({ change, disease, therapies }: Words) =>
      `Is ${disease} with ${change} resistant to ${therapies}?`,
    body: ({ change, disease, therapies }: Words) =>
      `${sentence(disease)} with ${change} is resistant to ${therapies}.`,
  },
  diagnosis: {
    title: ({ change, disease }: Words) => `Is ${change} a sign of ${disease}?`,
    body: ({ change, disease }: Words) =>
      `${sentence(change)} is a sign that helps to diagnose ${disease}.`,
  },
  outcome: {
    title: ({ change, disease }: Words) => `Does ${change} mean a worse outcome in ${disease}?`,
    body: ({ change, disease }: Words) =>
      `${sentence(change)} means a worse outcome in ${disease}.`,
  },
  cause: {
    title: ({ change, disease }: Words) => `Does ${change} help to cause ${disease}?`,
    body: ({ change, disease }: Words) => `${sentence(change)} helps to cause ${disease}.`,
  },
} as const;
type Kind = keyof typeof KINDS;

/** What a row is about, by its type and its significance. A row of another sort gets no page. */
const KIND_OF: Readonly<Record<string, Kind>> = {
  'Predictive: Sensitivity/Response': 'response',
  'Predictive: Resistance': 'resistance',
  'Diagnostic: Positive': 'diagnosis',
  'Prognostic: Poor Outcome': 'outcome',
};

/** How sure the first four kinds are, on the scale of the American cancer and pathology societies. */
const LEVELS = {
  'Tier I - Level A': 'confirmed',
  'Tier I - Level B': 'confirmed',
  'Tier II - Level C': 'candidate',
  'Tier II - Level D': 'candidate',
} as const;

/** Whether a change helps to cause a disease, in the words that laboratories share. */
const CAUSES = {
  Oncogenic: 'confirmed',
  Pathogenic: 'confirmed',
  'Likely Oncogenic': 'candidate',
  'Likely Pathogenic': 'candidate',
  'Uncertain Significance': 'stated_open',
  'Likely Benign': 'refuted',
  Benign: 'refuted',
} as const;

const fieldsSchema = z.object({
  profile: z.string().min(1),
  disease: z.string().min(1),
  therapies: z.string(),
  kind: z.enum(Object.keys(KINDS) as [Kind, ...Kind[]]),
  significance: z.string(),
  level: z.string(),
  supports: z.boolean(),
  /** One sentence by the editors, with the conditions that a short question leaves out. */
  summary: z.string().nullable(),
  date: z.iso.date(),
});
type Fields = z.output<typeof fieldsSchema>;

function rowsOf(item: RawItem): Row[] {
  const [head = '', ...lines] = item.body.split(/\r?\n/).filter((line) => line !== '');
  const names = head.split('\t');
  return lines.map((line) => {
    const cells = line.split('\t');
    return rowSchema.parse(
      Object.fromEntries(
        Object.entries(COLUMNS).map(([key, name]) => [key, cells[names.indexOf(name)]?.trim()]),
      ),
    );
  });
}

function kindOf({ type, significance, therapies, level }: Row): Kind | null {
  if (type === 'Oncogenic' || type === 'Predisposing') return 'cause';
  const kind = KIND_OF[`${type}: ${significance}`] ?? null;
  if (kind === null || !Object.hasOwn(LEVELS, level)) return null;
  const aboutTherapy = kind === 'response' || kind === 'resistance';
  return aboutTherapy && therapies === '' ? null : kind;
}

const wordsOf = ({ profile, disease, therapies }: Row | Fields): Words => ({
  change: changeName(profile ?? ''),
  disease: diseaseName(disease ?? ''),
  therapies: therapyNames(therapies ?? ''),
});

function positionOf({ kind, significance, level, supports }: Fields) {
  if (kind === 'cause') {
    return { value: readStatus(CAUSES, significance), original_word: significance };
  }
  const value = readStatus(LEVELS, level);
  return supports
    ? { value, original_word: `${significance}, ${level}` }
    : { value: 'refuted' as const, original_word: `Does not support: ${significance}, ${level}` };
}

/** What changes in the genes of a cancer mean, by the editors of CIViC. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    rowsOf(item).flatMap((row) => {
      const kind = kindOf(row);
      // The editors flag an entry that has to be looked at again.
      if (kind === null || row.flagged !== 'false') return [];
      const summary = row.summary !== '' && !asksWhatToTake(row.summary) ? row.summary : null;
      return [
        {
          native_id: row.id,
          url: `https://civicdb.org/links/assertions/${row.id}`,
          title: KINDS[kind].title(wordsOf(row)),
          fields: {
            profile: row.profile,
            disease: row.disease,
            therapies: row.therapies,
            kind,
            significance: row.significance,
            level: row.level,
            supports: row.direction === 'Supports',
            summary,
            date: row.reviewed.slice(0, 10),
          },
        },
      ];
    }),

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const words = wordsOf(fields);
    const body = KINDS[fields.kind].body(words);
    return {
      page: {
        key: `cancer-variant:${record.native_id}`,
        title: record.title ?? body,
        names: [fields.profile],
        label: 'The link',
        // Oncology and Cancer research.
        subfields: ['2730', '1306'],
        opens: true,
      },
      statements: [
        {
          key: 'link',
          role: 'main',
          label: 'The link',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: `cancer-variant:${record.native_id}`,
          lean_name: null,
          context_json: {
            facts: [
              { name: 'Change', value: fields.profile },
              { name: 'Disease', value: words.disease.replace(/^a /, '') },
              ...(fields.summary ? [{ name: 'In the words of CIViC', value: fields.summary }] : []),
            ],
          },
          license_spdx: manifest.license.spdx,
        },
      ],
      positions: [
        {
          statement_key: 'link',
          tier: 'empirical',
          ...positionOf(fields),
          source_url: record.url,
          asserted_at: fields.date,
        },
      ],
    };
  },

  shapeOf: (item) => rowsOf(item),
  guards: { minRecords: 150, maxChangePct: 20, maxGonePct: 10 },
});
