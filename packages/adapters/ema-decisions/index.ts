import {
  defineAdapter,
  type FactsInput,
  type HttpClient,
  htmlToText,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { MEDICINES_URL, manifest } from './manifest.ts';

/** One row of the agency's list, as far as it is read. */
const medicineSchema = z.object({
  category: z.string(),
  name_of_medicine: z.string(),
  ema_product_number: z.string(),
  medicine_status: z.string(),
  opinion_status: z.string(),
  therapeutic_area_mesh: z.string(),
  atc_code_human: z.string(),
  therapeutic_indication: z.string(),
  biosimilar: z.string(),
  generic: z.string(),
  conditional_approval: z.string(),
  marketing_authorisation_developer_applicant_holder: z.string(),
  opinion_adopted_date: z.string(),
  marketing_authorisation_date: z.string(),
  refusal_of_marketing_authorisation_date: z.string(),
  withdrawal_expiry_revocation_lapse_of_marketing_authorisation_date: z.string(),
  suspension_of_marketing_authorisation_date: z.string(),
  medicine_url: z.httpUrl(),
});
type Medicine = z.output<typeof medicineSchema>;

/**
 * An ordinary approval is left out, like the ones of the FDA, because it is no open question.
 * So is an approval in "exceptional circumstances", where nobody expects the missing data.
 */
const DECISIONS = {
  early: 'approved_early',
  verified: 'benefit_verified',
  gone: 'approval_withdrawn',
  refused: 'refuted',
  /** Turned down at first, and approved when the company asked again. */
  second_try: 'confirmed',
  second_try_gone: 'approval_withdrawn',
} as const;
const decisionSchema = z.enum([
  'early',
  'verified',
  'gone',
  'refused',
  'second_try',
  'second_try_gone',
]);
type Decision = z.output<typeof decisionSchema>;

/** What becomes of an early approval. "Lapsed" is one that the company never used. */
const GONE = ['Withdrawn', 'Revoked', 'Expired', 'Lapsed', 'Suspended'];

const fieldsSchema = z.object({
  name: z.string().min(1),
  /** What it is for, or was meant for, in the words of the agency. */
  use: z.string().min(1),
  area: z.string(),
  company: z.string(),
  decision: decisionSchema,
  /** The word of the agency. */
  status: z.string().min(1),
  decided_on: z.iso.date().nullable(),
  /** The year of the approval or the refusal, which never changes. */
  year: z.string().regex(/^\d{4}$/),
  /** The year of an approval after a refusal. Records from before 2026-12-26 do not have it. */
  approved_later: z
    .string()
    .regex(/^\d{4}$/)
    .nullable()
    .default(null),
  group: z.enum(['cancer', 'infection', 'other']),
});

/** OpenAlex subfields: oncology, infectious diseases, and pharmacology for the rest. */
const SUBFIELDS = { cancer: ['2730'], infection: ['2725'], other: ['3004'] } as const;

const bodySchema = z.object({
  medicines: z.array(medicineSchema),
  /** The pages of medicines that were on our list as approved early. */
  once_early: z.array(z.string()),
  /** By the page of a refusal: the later approval of a medicine with the same name. */
  approved_later: z.record(z.string(), z.object({ date: z.iso.date(), status: z.string() })),
});
type Later = z.output<typeof bodySchema>['approved_later'];

/** "04/12/2026", with the day first. */
function dateIn(text: string): string | null {
  const [day, month, year] = text.split('/');
  const date = `${year}-${month}-${day}`;
  return z.iso.date().safeParse(date).success ? date : null;
}

function decisionOn(medicine: Medicine, onceEarly: ReadonlySet<string>): Decision | null {
  const { medicine_status: status, opinion_status, conditional_approval } = medicine;
  if (medicine.category !== 'Human') return null;
  if (medicine.generic === 'Yes' || medicine.biosimilar === 'Yes') return null;
  if (status === 'Refused' || opinion_status === 'Negative') return 'refused';
  if (conditional_approval === 'Yes') {
    if (status === 'Authorised') return 'early';
    return GONE.includes(status) ? 'gone' : null;
  }
  // Once the trials are in, the list only drops the mark of an early approval.
  if (!onceEarly.has(medicine.medicine_url)) return null;
  if (status === 'Authorised') return 'verified';
  return GONE.includes(status) ? 'gone' : null;
}

function wordOf({ medicine_status, opinion_status }: Medicine, decision: Decision): string {
  if (decision === 'early') return 'Conditional approval';
  if (decision === 'verified') return 'Standard approval, after a conditional one';
  if (decision === 'gone') return medicine_status;
  return medicine_status === 'Refused' ? 'Refused' : `${opinion_status} opinion`;
}

function decidedOn(medicine: Medicine, decision: Decision): string | null {
  if (decision === 'early') return dateIn(medicine.marketing_authorisation_date);
  // The list does not say when the approval became a standard one.
  if (decision === 'verified') return null;
  if (decision === 'gone')
    return (
      dateIn(medicine.withdrawal_expiry_revocation_lapse_of_marketing_authorisation_date) ??
      dateIn(medicine.suspension_of_marketing_authorisation_date)
    );
  return (
    dateIn(medicine.refusal_of_marketing_authorisation_date) ??
    dateIn(medicine.opinion_adopted_date)
  );
}

function groupOf({ atc_code_human: code, therapeutic_area_mesh: area }: Medicine) {
  if (/^L01/.test(code) || /neoplasm|carcinoma|cancer|leuk|lymphoma|myeloma|sarcoma/i.test(area))
    return 'cancer';
  return /^J/.test(code) || /infection/i.test(area) ? 'infection' : 'other';
}

/** The start of a text, up to a whole word. A shorter form of our own could change its meaning. */
function startOf(text: string, length: number): string {
  if (text.length <= length) return text.replace(/\.$/, '');
  return `${text.slice(0, length + 1).replace(/[\s,;:(]+\S*$/, '')}…`;
}

const plainName = (medicine: Medicine) =>
  medicine.name_of_medicine.toLowerCase().split(' (')[0]?.trim() ?? '';

/** A refusal keeps its row in the list when the medicine is approved years later, in another row. */
function laterApprovals(refused: readonly Medicine[], all: readonly Medicine[]): Later {
  const later: Later = {};
  for (const medicine of refused) {
    const refusedOn = decidedOn(medicine, 'refused') ?? '';
    for (const other of all) {
      if (other.category !== 'Human' || plainName(other) !== plainName(medicine)) continue;
      const date = dateIn(other.marketing_authorisation_date);
      if (date !== null && date > refusedOn) {
        later[medicine.medicine_url] = { date, status: other.medicine_status };
      }
    }
  }
  return later;
}

async function* fetchMedicines(
  http: HttpClient,
  onceEarly: readonly string[],
): AsyncIterable<RawItem> {
  const { body } = await http.get(MEDICINES_URL);
  const { data } = z.object({ data: z.array(medicineSchema) }).parse(JSON.parse(body));
  const early = new Set(onceEarly);
  const medicines = data
    .filter((medicine) => decisionOn(medicine, early) !== null)
    .toSorted((a, b) => (a.ema_product_number < b.ema_product_number ? -1 : 1));
  const urls = new Set(medicines.map(({ medicine_url }) => medicine_url));
  const refused = medicines.filter((medicine) => decisionOn(medicine, early) === 'refused');
  yield {
    name: 'medicines.json',
    url: MEDICINES_URL,
    body: JSON.stringify({
      medicines,
      once_early: onceEarly.filter((url) => urls.has(url)),
      approved_later: laterApprovals(refused, data),
    }),
    context: {},
  };
}

const secondTry = (status: string): Decision =>
  GONE.includes(status) ? 'second_try_gone' : 'second_try';

function parseMedicines(item: RawItem) {
  const { medicines, once_early, approved_later } = bodySchema.parse(JSON.parse(item.body));
  const early = new Set(once_early);
  return medicines.flatMap((medicine) => {
    const first = decisionOn(medicine, early);
    const later = first === 'refused' ? approved_later[medicine.medicine_url] : undefined;
    const use = htmlToText(medicine.therapeutic_indication)
      .replace(/\s+/g, ' ')
      .replaceAll('â??', '’')
      .replace(/^.{0,120}? (?:is|are) indicated for:? (?:the )?/, '')
      .trim();
    const began =
      dateIn(medicine.marketing_authorisation_date) ?? (first && decidedOn(medicine, first));
    if (!first || !use || !began) return [];
    const name = medicine.name_of_medicine.trim();
    const year = began.slice(0, 4);
    const what = first === 'refused' ? 'turned down' : 'approved early';
    const laterYear = later?.date.slice(0, 4);
    const since = laterYear ? ` and approved in ${laterYear}` : '';
    return [
      {
        native_id: medicine.ema_product_number.toLowerCase().replaceAll('/', '-'),
        url: medicine.medicine_url,
        title: `${name}, ${what} in Europe in ${year}${since}: “${startOf(use, 80)}”`,
        fields: {
          name,
          use: startOf(use, 400),
          area: medicine.therapeutic_area_mesh.split(';').join(', '),
          company: medicine.marketing_authorisation_developer_applicant_holder,
          decision: later ? secondTry(later.status) : first,
          status: later ? `Refused in ${year}, approved in ${laterYear}` : wordOf(medicine, first),
          // The day of the approval says nothing about the day it ended.
          decided_on: later
            ? secondTry(later.status) === 'second_try'
              ? later.date
              : null
            : decidedOn(medicine, first),
          year,
          approved_later: laterYear ?? null,
          group: groupOf(medicine),
        },
      },
    ];
  });
}

/** Drugs that Europe approved before their trials were finished, or turned down. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',
  probe: async () => null,
  fetch: async function* ({ http, known }) {
    yield* fetchMedicines(http, known('url'));
  },
  parse: parseMedicines,

  emit(record): FactsInput {
    const { name, use, area, company, decision, status, decided_on, year, approved_later, group } =
      fieldsSchema.parse(record.fields);
    const isRefused = decision === 'refused' || approved_later !== null;
    const body = isRefused
      ? `The European Medicines Agency weighed the benefits and risks of ${name} for this use: “${use}”`
      : `Europe approved ${name} before all trials were finished, for this use: “${use}”`;
    const facts = [
      { name: isRefused ? 'Turned down' : 'Early approval', value: year },
      ...(approved_later
        ? [{ name: 'Approved', value: `${approved_later}, perhaps for a narrower use` }]
        : []),
      ...(decision === 'gone'
        ? [
            { name: 'Approval ended', value: decided_on ?? 'Date not given' },
            { name: 'Reason', value: 'The list does not give one' },
          ]
        : []),
      ...(area ? [{ name: 'Illness', value: area }] : []),
      ...(company ? [{ name: 'Company', value: company }] : []),
    ];
    return {
      page: {
        key: `${manifest.id}:${record.native_id}`,
        title: record.title ?? name,
        names: [name],
        subfields: [...SUBFIELDS[group]],
        opens: true,
      },
      statements: [
        {
          key: 'decision',
          role: 'main',
          label: 'The decision',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: `${manifest.id}:${record.native_id}`,
          lean_name: null,
          context_json: { basis: 'description', facts },
          license_spdx: manifest.license.spdx,
        },
      ],
      positions: [
        {
          statement_key: 'decision',
          tier: 'empirical',
          value: readStatus(DECISIONS, decision),
          original_word: status,
          source_url: record.url,
          asserted_at: decided_on,
        },
      ],
      // How a later run knows that an approval was an early one.
      ...(isRefused
        ? {}
        : { refs: [{ scheme: 'url' as const, value: record.url, relation: 'same' as const }] }),
    };
  },

  shapeOf: (item) => bodySchema.parse(JSON.parse(item.body)).medicines,
  guards: { minRecords: 90, maxChangePct: 15, maxGonePct: 5 },
});
