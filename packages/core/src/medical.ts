import type { Dataset } from './tables.ts';

/** The extra rules for medicine, SPEC 4.11, as far as code outside the site needs them. */

export const NOT_MEDICAL_ADVICE =
  'This is not medical advice. It says what studies found, and not what anybody should do.';

/**
 * Subjects of OpenAlex where a mistake can hurt somebody. Whole fields, and the subfields
 * about health that OpenAlex files elsewhere.
 */
const MEDICAL_SUBJECTS: ReadonlySet<string> = new Set([
  'fields/24', // Immunology and microbiology
  'fields/27', // Medicine
  'fields/29', // Nursing
  'fields/30', // Pharmacology and toxicology
  'fields/34', // Veterinary
  'fields/35', // Dentistry
  'fields/36', // Health professions
  'subfields/1306', // Cancer research
  'subfields/1311', // Genetics, for pages about genes and diseases
  'subfields/1313', // Molecular medicine
  'subfields/2307', // Health, toxicology and mutagenesis
  'subfields/2803', // Biological psychiatry
  'subfields/2808', // Neurology
  'subfields/3203', // Clinical psychology
  'subfields/3306', // Health, as a social science
]);

/** Whether the rules for medicine hold for a field with this number, such as `fields/27`. */
export function isMedicalSubject(openalexId: string | null): boolean {
  return openalexId !== null && MEDICAL_SUBJECTS.has(openalexId);
}

/** The problems that the rules for medicine hold for: any of their fields, or what it is part of. */
export function medicalProblems(
  data: Pick<Dataset, 'fields' | 'problem_fields'>,
): ReadonlySet<string> {
  const fields = new Map(data.fields.map((row) => [row.id, row]));
  const isMedical = (id: string | null): boolean => {
    const row = id === null ? undefined : fields.get(id);
    return row !== undefined && (isMedicalSubject(row.openalex_id) || isMedical(row.parent_id));
  };
  const medical = new Set([...fields.keys()].filter(isMedical));
  return new Set(
    data.problem_fields.filter((row) => medical.has(row.field_id)).map((row) => row.problem_id),
  );
}

const AMOUNT =
  /\b(?:(?:over|mega)?dos(?:e|es|ed|age|ages|ing)|\d[\d.,]*\s?(?:mg|mcg|µg|μg|ml|iu)(?:\/\w+)?)\b/iu;
const ADVICE =
  /\bshould (?:(?:not|never|all|some|most|older|young|healthy|pregnant) )*(?:i|you|we|one|people|patients|adults|children|men|women|infants|mothers|parents)\b|\bshould (?:be )?(?:take|taken|prescribed|given)\b|\b(?:how (?:much|many|often)|what|which|when)\b[^.?!]*\bto (?:take|eat|drink|prescribe)\b/iu;

/**
 * Whether a text is about an amount, or about what somebody should take. Medicine has no page
 * for these. It refuses too much rather than too little, such as studies of radiation doses.
 */
export function asksWhatToTake(text: string): boolean {
  return AMOUNT.test(text) || ADVICE.test(text);
}
