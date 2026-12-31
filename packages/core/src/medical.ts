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
  'subfields/2713', // Epidemiology
  'subfields/2738', // Psychiatry and mental health
  'subfields/2739', // Public health
  'subfields/2803', // Biological psychiatry
  'subfields/2808', // Neurology
  'subfields/2916', // Nutrition
  'subfields/3203', // Clinical psychology
  'subfields/3306', // Health, as a social science
]);

/**
 * Subjects that follow the rules for medicine although many of their papers are not
 * medical. Some link a gene to an illness, and none of their subjects says so.
 */
const NEXT_TO_MEDICINE: ReadonlySet<string> = new Set([
  'fields/13', // Genetics and molecular biology
  'fields/28', // Neuroscience
  'subfields/1307', // Cell biology
  'subfields/1309', // Developmental biology
]);

/**
 * Parts of such a field that hold pure mathematics, by our own ID. A proof settles their
 * problems, which are about a model and never about a patient. The owner allowed texts for
 * them on 2026-12-29, and for nothing else in neuroscience.
 */
const PURE_MATHEMATICS: ReadonlySet<string> = new Set(['neuroscience/mathematical-neuroscience']);

/** Whether a field with this number, such as `fields/27`, is about health itself. */
export function isMedicalSubject(openalexId: string | null): boolean {
  return openalexId !== null && MEDICAL_SUBJECTS.has(openalexId);
}

/** Whether the rules for medicine hold for the pages of a field with this number. */
export function followsMedicalRules(openalexId: string | null): boolean {
  return isMedicalSubject(openalexId) || (openalexId !== null && NEXT_TO_MEDICINE.has(openalexId));
}

/** The problems that the rules for medicine hold for: any of their fields, or what it is part of. */
export function medicalProblems(
  data: Pick<Dataset, 'fields' | 'problem_fields'>,
): ReadonlySet<string> {
  const fields = new Map(data.fields.map((row) => [row.id, row]));
  const isMedical = (id: string | null): boolean => {
    if (id === null || PURE_MATHEMATICS.has(id)) return false;
    const row = fields.get(id);
    return row !== undefined && (followsMedicalRules(row.openalex_id) || isMedical(row.parent_id));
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

const DOSE = /\b\d[\d.,]*\s?(?:mg|mcg|µg|μg|iu|milligrams?|micrograms?|international units?)\b/iu;
const TO_THE_READER = new RegExp(
  [
    String.raw`\b(?:patients|people|adults|children|men|women|parents|doctors|you|everyone|anyone)\b(?: \S+){0,6} (?:should|must|need to|ought to)\b`,
    String.raw`\b(?:ask|see|consult|call|tell|talk to|speak (?:to|with)) (?:your|a|their) (?:doctor|physician|nurse|pharmacist)\b`,
    String.raw`\byour (?:doctor|symptoms?|medicines?|medications?|treatment|risk|health|diet)\b`,
    String.raw`\bif you (?:are|have|feel|take|notice|think)\b`,
    String.raw`\b(?:is|are) (?:\w+ )?safe (?:to|for)\b`,
  ].join('|'),
  'iu',
);

/**
 * The words in an explanation that tell somebody what to do, or name a dose. A sentence that
 * asks is left alone, because many questions here are about what people should do.
 */
export function adviceIn(text: string): string | null {
  const dose = text.match(DOSE)?.[0];
  if (dose) return dose;
  const told = text
    .split(/(?<=[.?!])\s+/)
    .filter((sentence) => !/\?\s*$|\bwhether\b/i.test(sentence));
  return told.map((sentence) => sentence.match(TO_THE_READER)?.[0]).find(Boolean) ?? null;
}

/**
 * Whether a text is about an amount, or about what somebody should take. Medicine has no page
 * for these. It refuses too much rather than too little, such as studies of radiation doses.
 */
export function asksWhatToTake(text: string): boolean {
  return AMOUNT.test(text) || ADVICE.test(text);
}
