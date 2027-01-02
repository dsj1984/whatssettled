import {
  ALL_CODES,
  type Field,
  fieldByNumber,
  OPEN_FIELDS,
  type Place,
  placeOfCode,
  placeOfOwnField,
  titleCase,
} from '@whatssettled/core';
import { classesByTitle } from './classes-by-title.ts';

/** Whether a field, by its number, may have pages. */
export type IsOpen = (field: string) => boolean;
export const isOpenField: IsOpen = (field) => OPEN_FIELDS.has(field);

/** Classes with a page of their own published before they were renamed keep that address. */
const OLD_NAMES: Readonly<Record<string, string>> = { '68': 'Computer science' };

/** Classes of the Mathematics Subject Classification 2020, https://msc2020.org. */
const MSC: Readonly<Record<string, string>> = {
  '00': 'General mathematics',
  '01': 'History and biography',
  '03': 'Logic and foundations',
  '05': 'Combinatorics',
  '06': 'Order and lattices',
  '08': 'General algebraic systems',
  '11': 'Number theory',
  '12': 'Field theory and polynomials',
  '13': 'Commutative algebra',
  '14': 'Algebraic geometry',
  '15': 'Linear and multilinear algebra',
  '16': 'Associative rings and algebras',
  '17': 'Nonassociative rings and algebras',
  '18': 'Category theory',
  '19': 'K-theory',
  '20': 'Group theory',
  '22': 'Topological groups and Lie groups',
  '26': 'Real functions',
  '28': 'Measure and integration',
  '30': 'Functions of a complex variable',
  '31': 'Potential theory',
  '32': 'Several complex variables',
  '33': 'Special functions',
  '34': 'Ordinary differential equations',
  '35': 'Partial differential equations',
  '37': 'Dynamical systems',
  '39': 'Difference and functional equations',
  '40': 'Sequences and series',
  '41': 'Approximations and expansions',
  '42': 'Harmonic analysis',
  '43': 'Abstract harmonic analysis',
  '44': 'Integral transforms',
  '45': 'Integral equations',
  '46': 'Functional analysis',
  '47': 'Operator theory',
  '49': 'Calculus of variations and optimal control',
  '51': 'Geometry',
  '52': 'Convex and discrete geometry',
  '53': 'Differential geometry',
  '54': 'General topology',
  '55': 'Algebraic topology',
  '57': 'Manifolds and cell complexes',
  '58': 'Global analysis',
  '60': 'Probability',
  '62': 'Statistics',
  '65': 'Numerical analysis',
  '68': 'Theoretical computer science',
  '70': 'Mechanics of particles and systems',
  '74': 'Mechanics of deformable solids',
  '76': 'Fluid mechanics',
  '78': 'Optics and electromagnetism',
  '80': 'Thermodynamics and heat transfer',
  '81': 'Quantum theory',
  '81P': 'Quantum information',
  '82': 'Statistical mechanics',
  '83': 'Relativity and gravitation',
  '85': 'Astronomy and astrophysics',
  '86': 'Geophysics',
  '90': 'Operations research',
  '91': 'Game theory and economics',
  '92': 'Biology and other natural sciences',
  '93': 'Systems theory and control',
  '94': 'Information and communication',
  '97': 'Mathematics education',
};

/** Topics of the Erdős database. A tag that is not here only adds nothing. */
const ERDOS_TAGS: Readonly<Record<string, string>> = {
  'additive basis': '11',
  'additive combinatorics': '11',
  algebra: '08',
  analysis: '26',
  'chromatic number': '05',
  combinatorics: '05',
  convex: '52',
  discrepancy: '11',
  distances: '52',
  geometry: '52',
  'graph theory': '05',
  'group theory': '20',
  hypergraphs: '05',
  irrationality: '11',
  'number theory': '11',
  polynomials: '30',
  primes: '11',
  probability: '60',
  'ramsey theory': '05',
  'set theory': '03',
  topology: '54',
};

/** OpenAlex files both under mathematics, where the first has a class already. */
const SUBFIELD_CLASSES: Readonly<Record<string, string>> = { '2614': '68' };

export const ROOT_FIELD: Field = {
  id: 'mathematics',
  parent_id: null,
  name: 'Mathematics',
  scheme_code: null,
  openalex_id: null,
  tier: 'formal',
};

export interface Subject {
  readonly id: string;
  readonly name: string;
  readonly code: string;
}

export function subjectOf(mscClass: string): Subject | null {
  const code = mscClass.padStart(2, '0');
  const name = MSC[code];
  if (name === undefined) return null;
  return {
    id: `mathematics/${(OLD_NAMES[code] ?? name).toLowerCase().replaceAll(' ', '-')}`,
    name: titleCase(name),
    code,
  };
}

export function subjectOfTag(tag: string): Subject | null {
  const code = ERDOS_TAGS[tag];
  return code === undefined ? null : subjectOf(code);
}

export function fieldRow({ id, name, code }: Subject): Field {
  return { ...ROOT_FIELD, id, name, parent_id: ROOT_FIELD.id, scheme_code: code };
}

/**
 * Classes that readers also look for in another field, by the ID of its part. Their
 * problems are in both.
 */
const ALSO_IN: Readonly<Record<string, string>> = {
  '60': 'probability',
  '62': 'statistical-theory',
  '68': 'theory',
  '81P': 'quantum-information',
  '90': 'optimization',
};

/** Every place of a class of mathematics, that class first. */
export function placesOfSubject(subject: Subject): Place[] {
  const own: Place = { field: '26', tier: 'formal', rows: [ROOT_FIELD, fieldRow(subject)] };
  const other = placeOfOwnField(ALSO_IN[subject.code] ?? '');
  return other ? [own, other] : [own];
}

/** The classes of mathematics that a title adds to a problem that has one already. */
export function moreClasses(places: readonly Place[], title: string): Place[] {
  const ids = new Set(places.map(({ rows }) => rows.at(-1)?.id ?? ''));
  if (![...ids].some((id) => id.startsWith(`${ROOT_FIELD.id}/`))) return [];
  return classesByTitle(title)
    .flatMap((code) => subjectOf(code) ?? [])
    .filter(({ id }) => !ids.has(id))
    .flatMap(placesOfSubject);
}

/** OpenAlex files the study of the mind through the brain under neuroscience. */
export const COGNITIVE_NEUROSCIENCE = '2805';
export const PSYCHOLOGY = '32';

/** The same part, as a part of psychology. */
export function inPsychology({ rows }: Place): Place {
  const parent = fieldByNumber(PSYCHOLOGY);
  const part = rows.at(-1);
  if (!parent || !part) throw new Error('Psychology is missing from the fields');
  const id = `${parent.id}/${part.id.split('/').at(-1)}`;
  return {
    field: PSYCHOLOGY,
    tier: parent.tier,
    rows: [parent, { ...part, id, parent_id: parent.id }],
  };
}

/** Where a page belongs, from what an adapter gives under `page.subfields`. */
export function placesOfCode(code: string): Place[] {
  const mscClass = code.startsWith('msc:') ? code.slice(4) : SUBFIELD_CLASSES[code];
  const subject = mscClass === undefined ? null : subjectOf(mscClass);
  if (subject) return placesOfSubject(subject);
  const place = placeOfCode(code);
  if (!place) throw new Error(`There is no subject called ${code}`);
  // Papers on it are in psychology. The questions join them, so that one list has all.
  if (code === COGNITIVE_NEUROSCIENCE) return [place, inPsychology(place)];
  // Mathematics had its row before it had a number, and that row stays as it is.
  return [place.field === '26' ? { ...place, rows: [ROOT_FIELD, ...place.rows.slice(1)] } : place];
}

/** The ID of every field and subject that a page can be in today. */
export function everyFieldId(): Set<string> {
  const codes = [...ALL_CODES, ...Object.keys(MSC).map((code) => `msc:${code}`)];
  const places = codes.flatMap(placesOfCode).filter(({ field }) => isOpenField(field));
  return new Set(places.flatMap(({ rows }) => rows.map(({ id }) => id)));
}
