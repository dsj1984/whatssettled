import {
  compareText,
  fieldByNumber,
  isDimensionValue,
  isMedicalSubject,
  type Place,
  placeOfSubfield,
  type Tier,
} from '@whatssettled/core';
import { z } from 'zod';
import { type Entry, sameRef } from './entries.ts';
import { ABOUT_TAKING, isAboutTaking } from './medical.ts';
import type { Page } from './pages.ts';
import { type IsOpen, isOpenField } from './subjects.ts';

/** Says in plain words what some of the papers found. */
const DESCRIPTIONS = 'fred';
/** Says which subject a paper belongs to. */
const SUBJECTS = 'openalex';

/**
 * What the ledgers know a finding by, for the problem and for its one statement. Every
 * source that lists a paper uses the ID of the paper, so it is the same in all.
 */
export function findingKey(entry: Entry): string {
  return `finding:${entry.record.native_id}`;
}

export interface FindingsReport {
  readonly listed: number;
  /** Papers without a page, by the reason. */
  readonly heldBack: Readonly<Record<string, number>>;
}

/** OpenAlex files the study of the mind through the brain under neuroscience. */
const COGNITIVE_NEUROSCIENCE = '2805';
const PSYCHOLOGY = '32';
/** Pages about health need rules of their own first: immunology to veterinary medicine. */
const HEALTH: readonly string[] = ['24', '27', '29', '30', '34', '35', '36'];
/** Fields where a second subject that is medical makes the paper medical too. */
const NEAR_HEALTH: readonly string[] = ['11', '13', '15', '16', '23', '25', '28'];

const subjectsSchema = z.array(
  z.object({ field: z.string(), subfield: z.string(), name: z.string() }),
);
type Subject = z.output<typeof subjectsSchema>[number];

/**
 * Where a paper belongs, or why it has no page yet. Its source decides which kinds of
 * field come into question: an experiment with people is no theorem of statistics.
 */
export function placeOf(
  subjects: readonly Subject[],
  tiers: readonly Tier[],
  isOpen: IsOpen = isOpenField,
): Place | { readonly heldBack: string } {
  const [first] = subjects;
  if (!first) return { heldBack: 'no subject known' };
  if (HEALTH.includes(first.field) && !isOpen(first.field)) return { heldBack: 'health' };
  const isMedical = subjects.some(
    ({ field, subfield }) =>
      isMedicalSubject(`fields/${field}`) || isMedicalSubject(`subfields/${subfield}`),
  );
  for (const { field, subfield } of subjects) {
    const place = placeOfSubfield(subfield);
    const mind = subfield === COGNITIVE_NEUROSCIENCE ? fieldByNumber(PSYCHOLOGY) : null;
    const [parent, part] = mind ? [mind, place?.rows[1]] : (place?.rows ?? []);
    if (!parent || !part || !tiers.includes(parent.tier)) continue;
    if (!isOpen(mind ? PSYCHOLOGY : field)) continue;
    if (!mind && isMedical && NEAR_HEALTH.includes(field)) continue;
    const id = `${parent.id}/${part.id.split('/').at(-1)}`;
    return {
      field: mind ? PSYCHOLOGY : field,
      tier: parent.tier,
      rows: [parent, { ...part, id, parent_id: parent.id }],
    };
  }
  return { heldBack: 'another field' };
}

function byRef(entries: readonly Entry[], source: string, scheme: string): Map<string, Entry> {
  return new Map(
    entries.flatMap((entry) => {
      const ref = entry.sourceId === source && !entry.gone ? sameRef(entry, scheme) : null;
      return ref === null ? [] : [[ref, entry] as const];
    }),
  );
}

/** Whether anybody looked at the finding again with a result either way. */
function isChecked(entry: Entry): boolean {
  return entry.facts.assertions.some(
    ({ dimension, value }) =>
      ['replicated', 'reproduced'].includes(dimension) && isDimensionValue(dimension, value),
  );
}

/**
 * The page of every tested paper of an open field. The ID of the paper, nearly always
 * its DOI, is its identity, so nothing is matched by its words.
 */
export function pagesOfFindings(
  entries: readonly Entry[],
  isOpen: IsOpen = isOpenField,
): {
  readonly pages: readonly Page[];
  readonly report: FindingsReport;
} {
  const descriptions = byRef(entries, DESCRIPTIONS, 'doi');
  const subjects = byRef(entries, SUBJECTS, 'openalex');
  const heldBack: Record<string, number> = {};
  const pages = new Map<string, Page>();

  const papers = entries
    .filter((entry) => entry.isPaper && !entry.gone)
    .sort((a, b) => compareText(a.id, b.id));
  for (const entry of papers) {
    const key = findingKey(entry);
    // Another source lists it too. The page is there, and the claim is shared.
    if (pages.has(key)) continue;
    const work = subjects.get(sameRef(entry, 'openalex') ?? '');
    const place = placeOf(
      subjectsSchema.parse(work?.record.fields.subjects ?? []),
      entry.tiers,
      isOpen,
    );
    const doi = sameRef(entry, 'doi');
    const described = descriptions.get(doi ?? '') ?? entry;
    const reason =
      'heldBack' in place
        ? place.heldBack
        : !isChecked(entry)
          ? 'no result'
          : isAboutTaking(place.rows, [entry, described])
            ? ABOUT_TAKING
            : null;
    if ('heldBack' in place || reason !== null) {
      heldBack[reason ?? ''] = (heldBack[reason ?? ''] ?? 0) + 1;
      continue;
    }
    const label = entry.facts.actors[0]?.name ?? '';
    pages.set(key, {
      key,
      title: entry.record.title || label,
      label: 'The finding',
      names: [
        { alias: label, kind: 'name' },
        ...(doi === null ? [] : [{ alias: doi, kind: 'external_id' } as const]),
      ],
      places: [place],
      wording: described,
    });
  }
  return { pages: [...pages.values()], report: { listed: pages.size, heldBack } };
}
