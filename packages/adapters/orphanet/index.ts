import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  defineAdapter,
  type FactsInput,
  nameActor,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import type { StatementAnswer } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { type ApprovedUse, approvedUses, medicinesFor } from './medicines.ts';
import { GENES, GENETIC, MONDO, ONSET, PREVALENCE, rareGeneticDiseases } from './sources.ts';

const texts = z.array(z.string()).default([]);
const medicineSchema = z.object({
  agency: z.enum(['FDA', 'EMA']),
  medicine: z.string().min(1),
  url: z.httpUrl(),
  advanced: z.boolean(),
});
type Medicine = z.output<typeof medicineSchema>;

const fieldsSchema = z.object({
  /** The name as it stands inside a sentence. */
  in_text: z.string().default(''),
  genes: texts,
  linked_genes: texts,
  inheritance: texts,
  onset: texts,
  prevalence: z.string().nullable().default(null),
  mondo: z
    .string()
    .regex(/^MONDO:\d+$/)
    .nullable()
    .default(null),
  names: texts,
  kinds: texts,
  medicines: z.array(medicineSchema).default([]),
});
type Fields = z.output<typeof fieldsSchema>;

const diseaseSchema = fieldsSchema.extend({
  code: z.string().regex(/^\d+$/),
  name: z.string().min(1),
});
const bodySchema = z.array(diseaseSchema);

/** Diseases with a page of their own by MedlinePlus, which says whether they can be cured. */
const COMMON = 'packages/adapters/medlineplus/results/diseases.json';
const commonSchema = z.object({
  diseases: z.record(
    z.string(),
    z.object({ mondo: z.string().nullable(), orphanet: z.array(z.string()) }),
  ),
});

const AGENCIES = { FDA: 'US Food and Drug Administration', EMA: 'European Medicines Agency' };
const VERDICTS = { Approved: 'confirmed', 'None found': 'stated_open' } as const;

/** More than this would hide what else the page says. */
const MOST_MEDICINES = 6;
/** The page of a disease is about more than its longest list of names. */
const MOST_NAMES = 12;

/** One line for each medicine and agency, however many strengths have a label. */
function withoutRepeats(uses: readonly ApprovedUse[]): Medicine[] {
  const found = new Map<string, Medicine>();
  for (const { agency, medicine, url, advanced } of uses) {
    const key = `${agency} ${medicine.toLowerCase().split(' ')[0]}`;
    if (!found.has(key)) found.set(key, { agency, medicine, url, advanced });
  }
  return [...found.values()].toSorted((a, b) =>
    `${a.medicine} ${a.agency}` < `${b.medicine} ${b.agency}` ? -1 : 1,
  );
}

const IN_CHROMOSOMES =
  /\b(?:trisomy|monosomy|tetrasomy|polysomy|disomy|ring chromosome|(?:micro)?(?:deletion|duplication|triplication)|(?:\d+|X|Y)[pq]\d*|Down syndrome|Turner syndrome|Klinefelter)\b|^(?:47|48|49),X/i;

const RUNS_IN_FAMILIES = /^(?:autosomal|semi-dominant|X-linked|Y-linked|mitochondrial)/i;

function listOf(names: readonly string[], most: number): string {
  const shown = names.slice(0, most);
  const more = names.length - shown.length;
  if (more > 0) return `${shown.join(', ')} and ${more} more`;
  return shown.length > 1
    ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`
    : (shown[0] ?? '');
}

function causeOf(
  name: string,
  { genes, linked_genes, inheritance }: Fields,
): Omit<StatementAnswer, 'url'> {
  const about = { question: 'Is the cause known?', source: manifest.name };
  const many = genes.length > 1 ? 'one of these genes' : 'the gene';
  if (genes.length > 0) {
    return {
      ...about,
      kind: 'yes',
      answer: `Yes. A change in ${many} causes it: ${listOf(genes, 8)}.`,
    };
  }
  if (IN_CHROMOSOMES.test(name)) {
    return { ...about, kind: 'yes', answer: 'Yes. A change in the chromosomes causes it.' };
  }
  if (linked_genes.length > 0) {
    const answer = `In part. These genes play a role: ${listOf(linked_genes, 8)}.`;
    return { ...about, kind: 'partly', answer };
  }
  if (inheritance.some((way) => RUNS_IN_FAMILIES.test(way))) {
    const answer = 'In part. It runs in families, and no gene is on record as the cause.';
    return { ...about, kind: 'partly', answer };
  }
  return { ...about, kind: 'unknown', answer: 'No gene is on record as the cause.' };
}

function treatmentOf(medicines: readonly Medicine[], url: string): StatementAnswer[] {
  const [first] = medicines;
  const question = 'Is a medicine approved for it?';
  if (!first) {
    const answer = 'We found none. Other treatment may exist.';
    const source = 'FDA and European Medicines Agency';
    return [{ question, kind: 'no', answer, source, url }];
  }
  const names = [...new Set(medicines.map(({ medicine }) => medicine))];
  const advanced = medicines.filter(({ advanced: is }) => is);
  const [therapy] = advanced;
  const shared = { kind: 'yes' as const };
  return [
    {
      ...shared,
      question,
      answer: `Yes: ${listOf(names, MOST_MEDICINES)}.`,
      source: AGENCIES[first.agency],
      url: first.url,
    },
    ...(therapy
      ? [
          {
            ...shared,
            question: 'Is a gene or cell therapy approved for it?',
            answer: `Yes: ${listOf([...new Set(advanced.map((each) => each.medicine))], MOST_MEDICINES)}.`,
            source: AGENCIES[therapy.agency],
            url: therapy.url,
          },
        ]
      : []),
  ];
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  // The approvals change more often than the list of diseases, and neither says when.
  probe: async () => null,
  async *fetch({ http, repoRoot }) {
    const read = async (url: string) => (await http.get(url)).body;
    const all = rareGeneticDiseases({
      genes: await read(GENES),
      genetic: await read(GENETIC),
      prevalence: await read(PREVALENCE),
      onset: await read(ONSET),
      mondo: await read(MONDO),
    });
    const common = commonSchema.parse(
      JSON.parse(await readFile(path.join(repoRoot, COMMON), 'utf8')),
    );
    const covered = new Set(
      Object.values(common.diseases).flatMap(({ orphanet, mondo }) => [...orphanet, mondo]),
    );
    const diseases = all.filter(
      ({ code, mondo }) => !covered.has(code) && !(mondo && covered.has(mondo)),
    );
    const medicines = medicinesFor(diseases, await approvedUses(http));
    // Only the part of the lists that these pages need, which is 1% of it.
    const body = diseases.map((disease) => ({
      ...disease,
      medicines: withoutRepeats(medicines.get(disease.code) ?? []),
    }));
    yield { name: 'rare-diseases.json', url: GENES, body: JSON.stringify(body), context: {} };
  },

  parse: (item: RawItem) =>
    bodySchema.parse(JSON.parse(item.body)).map(({ code, name, ...fields }) => ({
      native_id: code,
      url: `https://www.orpha.net/en/disease/detail/${code}`,
      title: name,
      fields: { ...fields },
    })),

  emit(record): FactsInput {
    const fields = fieldsSchema.parse(record.fields);
    const { medicines, mondo, names, inheritance, onset, prevalence } = fields;
    const name = record.title ?? '';
    const agencies = [...new Set(medicines.map(({ agency }) => agency))].toSorted();
    const word = medicines.length > 0 ? 'Approved' : 'None found';
    // Both lists were read. An approval on one of them is enough.
    const who = medicines.length > 0 ? agencies : (['EMA', 'FDA'] as const);
    const actor = nameActor(
      who.map((agency) => AGENCIES[agency]).join(' and the '),
      'organization',
    );
    const key = mondo ? mondo.toLowerCase().replace(':', '-') : `orphanet-${record.native_id}`;
    return {
      page: {
        key: `disease:${key}`,
        title: `Is there an approved medicine for ${fields.in_text || name}?`,
        names: [name, ...names].slice(0, MOST_NAMES),
        label: 'The medicine',
        // Genetics (clinical), which keeps to the rules for medicine.
        subfields: ['2716'],
      },
      statements: [
        {
          key: 'medicine',
          role: 'main',
          label: 'The medicine',
          kind: 'natural',
          language: 'en',
          body: null,
          identity_text: `A medicine is approved for ${name}, Orphanet ${record.native_id}.`,
          lean_name: null,
          context_json: {
            answers: [
              { ...causeOf(name, fields), url: record.url },
              ...treatmentOf(medicines, record.url),
            ],
            facts: [
              ...medicines.slice(0, MOST_MEDICINES).map(({ agency, medicine, url }) => ({
                name: `Approved, ${agency === 'FDA' ? 'United States' : 'European Union'}`,
                value: medicine,
                url,
              })),
              ...(prevalence ? [{ name: 'How common', value: prevalence }] : []),
              ...(onset.length > 0 ? [{ name: 'Begins', value: onset.join(', ') }] : []),
              ...(inheritance.length > 0
                ? [{ name: 'Inheritance', value: inheritance.join(', ') }]
                : []),
              ...(names.length > 0
                ? [{ name: 'Also called', value: names.slice(0, MOST_NAMES).join('; ') }]
                : []),
              { name: 'Entry', value: `Orphanet ${record.native_id}`, url: record.url },
            ],
          },
          license_spdx: manifest.license.spdx,
        },
      ],
      actors: [actor],
      positions: [
        {
          statement_key: 'medicine',
          tier: 'empirical',
          value: readStatus(VERDICTS, word),
          original_word: word,
          source_url: medicines[0]?.url ?? record.url,
          asserted_at: null,
          said_by: actor.id,
        },
      ],
    };
  },

  shapeOf: (item) => bodySchema.parse(JSON.parse(item.body)).slice(0, 200),
  guards: { minRecords: 4_000, maxChangePct: 5, maxGonePct: 5 },
});
