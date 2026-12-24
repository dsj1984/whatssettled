import { asksWhatToTake, followsMedicalRules, type Row } from '@whatssettled/core';
import type { Entry } from './entries.ts';

/** Medicine has no page about these, in the title or in the words that say what was found. */
export function isAboutTaking(
  place: readonly Pick<Row<'fields'>, 'openalex_id'>[],
  entries: readonly Entry[],
): boolean {
  return (
    place.some((field) => followsMedicalRules(field.openalex_id)) &&
    entries.some(({ record, facts }) =>
      [record.title, ...facts.statements.map((statement) => statement.body)].some((text) =>
        asksWhatToTake(text ?? ''),
      ),
    )
  );
}

/** Why such a thing has no page, for the report. */
export const ABOUT_TAKING = 'doses, or what to take';
