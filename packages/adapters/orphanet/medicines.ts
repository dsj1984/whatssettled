import { type HttpClient, HttpError, htmlToText } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { ALSO_CALLED, NOT_FOR } from './names.ts';
import type { RareDisease } from './sources.ts';

/** An approved use of a medicine, in the words of the agency. */
export interface ApprovedUse {
  agency: 'FDA' | 'EMA';
  medicine: string;
  url: string;
  use: string;
  /** A therapy made of genes or cells, which is as near to a cure as a genetic disease gets. */
  advanced: boolean;
}

/** British and American spelling, and signs, make no difference to a name. */
function plain(text: string): string {
  const words = text
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replaceAll('α', 'alpha')
    .replaceAll('β', 'beta')
    .replaceAll('haem', 'hem')
    .replace(/([a-z])aemi/g, '$1emi')
    .replaceAll('oedem', 'edem')
    .replaceAll('oesoph', 'esoph')
    .replaceAll('tumour', 'tumor')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return ` ${words} `;
}

/** From here on a label says what the medicine is not for, up to its next use. */
const LIMITS =
  /\b(?:limitations? of use|not (?:been )?indicated)\b.*?(?=\b(?:is|are) indicated\b|$)/gi;

/** Sentences that name a disease because the medicine is not for it, or only finds it. */
const NOT_A_USE =
  /\bnot (?:been |be |yet )?(?:established|used|recommended|studied|approved|effective|useful|appropriate|for|have)\b|\bother than\b|\bexcept\b|\bexclud|\bdiagnos(?:tic|e|ing)\b|\bfor the diagnosis\b|\baid in\b|\bdifferentiat|\bimaging\b/i;

/** The sentences of an approved use, without those that rule something out. */
function sentences(use: string): string[] {
  return htmlToText(use)
    .replace(/\s+/g, ' ')
    .replace(LIMITS, ' ')
    .split(/(?<=[.;•])\s*(?=[A-Z•\d-])/)
    .filter((sentence) => !NOT_A_USE.test(sentence));
}

/** Shorter names and abbreviations stand for other things too, such as "CF" and "Turner". */
const isTelling = (name: string) => name.length > 7 && !/^[A-Z\d-]+$/.test(name);

/** Whether a text has a name, and not only as in "non-cystic fibrosis bronchiectasis". */
const has = (text: string, name: string) =>
  text.includes(name) && text.replaceAll(` non${name}`, ' ').includes(name);

/** The medicines whose approved use names a disease, by the number of the disease. */
export function medicinesFor(
  diseases: readonly Pick<RareDisease, 'code' | 'name' | 'names'>[],
  uses: readonly ApprovedUse[],
): Map<string, ApprovedUse[]> {
  const texts = uses.map((use) => ({ use, text: sentences(use.use).map(plain).join('|') }));
  const everything = texts.map(({ text }) => text).join('|');
  const words = new Set(everything.split(/[ |]+/));
  const found = new Map<string, ApprovedUse[]>();
  for (const { code, name, names } of diseases) {
    const own = NOT_FOR.has(code) ? [] : [name, ...names];
    const looked = [...own.filter(isTelling), ...(ALSO_CALLED[code] ?? [])]
      .map(plain)
      .filter((each) =>
        each
          .trim()
          .split(' ')
          .every((word) => words.has(word)),
      )
      .filter((each) => everything.includes(each));
    if (looked.length === 0) continue;
    const medicines = texts.filter(({ text }) => looked.some((each) => has(text, each)));
    if (medicines.length > 0)
      found.set(
        code,
        medicines.map(({ use }) => use),
      );
  }
  return found;
}

const EMA =
  'https://www.ema.europa.eu/en/documents/report/medicines-output-medicines_json-report_en.json';
const FDA = 'https://api.fda.gov/drug';
/** Medicines that the FDA approved for a rare disease. It calls them orphan drugs. */
const ORPHANS = `${FDA}/drugsfda.json?search=submissions.submission_property_type.code:Orphan&limit=1000`;
/** Blood products, and therapies of genes and cells. They are not on the list above. */
const BIOLOGICS = ['BLA1254*', 'BLA1255*', 'BLA1256*', 'BLA1257*', 'BLA1258*', 'BLA1259*'];
const LABELS_PER_REQUEST = 25;

const euSchema = z.object({
  data: z.array(
    z.object({
      category: z.string(),
      name_of_medicine: z.string(),
      medicine_status: z.string(),
      therapeutic_indication: z.string(),
      biosimilar: z.string(),
      generic: z.string(),
      advanced_therapy: z.string(),
      medicine_url: z.httpUrl(),
    }),
  ),
});
const orphanSchema = z.object({ results: z.array(z.object({ application_number: z.string() })) });
const labelSchema = z.object({
  results: z.array(
    z.object({
      set_id: z.string(),
      indications_and_usage: z.array(z.string()).default([]),
      openfda: z
        .object({
          application_number: z.array(z.string()).default([]),
          brand_name: z.array(z.string()).default([]),
          generic_name: z.array(z.string()).default([]),
        })
        .default({ application_number: [], brand_name: [], generic_name: [] }),
    }),
  ),
});

const GENES_OR_CELLS = /\bgene therapy\b|\bautologous .{0,60}cell|\bcell-based gene\b/i;

/** "VOXZOGO 0.4mg" and "Voxzogo" are one medicine. */
export function brandOf(name: string): string {
  const short = name
    .replace(/ \(previously .*$/i, '')
    .replace(/[,\s]+\d[\d./]*\s?(?:mg|mcg|g|ml|iu)\b.*$/i, '')
    .trim();
  return short === short.toUpperCase()
    ? short
        .toLowerCase()
        .replace(/(^|[\s-])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase())
    : short;
}

async function labels(http: HttpClient, search: string): Promise<ApprovedUse[]> {
  const url = `${FDA}/label.json?search=openfda.application_number:${search}&limit=1000`;
  let body: string;
  try {
    ({ body } = await http.get(url));
  } catch (error) {
    // The way openFDA says that nothing was found.
    if (error instanceof HttpError && error.status === 404) return [];
    throw error;
  }
  return labelSchema.parse(JSON.parse(body)).results.flatMap((label) => {
    const use = label.indications_and_usage.join(' ');
    const { brand_name, generic_name } = label.openfda;
    const medicine = brand_name[0] ?? generic_name[0];
    if (!medicine || !use) return [];
    return {
      agency: 'FDA' as const,
      medicine: brandOf(medicine),
      url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${label.set_id}`,
      use,
      advanced: GENES_OR_CELLS.test(use),
    };
  });
}

/** Every approved use in Europe, and those in the United States that were made for few people. */
export async function approvedUses(http: HttpClient): Promise<ApprovedUse[]> {
  const { data } = euSchema.parse(JSON.parse((await http.get(EMA)).body));
  const europe = data
    .filter(
      (row) =>
        row.category === 'Human' &&
        row.medicine_status === 'Authorised' &&
        row.generic === 'No' &&
        row.biosimilar === 'No',
    )
    .map((row) => ({
      agency: 'EMA' as const,
      medicine: brandOf(row.name_of_medicine),
      url: row.medicine_url,
      use: row.therapeutic_indication,
      advanced: row.advanced_therapy === 'Yes',
    }));

  const { results } = orphanSchema.parse(JSON.parse((await http.get(ORPHANS)).body));
  const numbers = [...new Set(results.map((row) => row.application_number))].toSorted();
  const america: ApprovedUse[] = [];
  for (let i = 0; i < numbers.length; i += LABELS_PER_REQUEST) {
    const some = numbers.slice(i, i + LABELS_PER_REQUEST);
    america.push(...(await labels(http, `(${some.join('+')})`)));
  }
  for (const group of BIOLOGICS) america.push(...(await labels(http, group)));
  return [...europe, ...america];
}
