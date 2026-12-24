import type { FactsInput } from './facts.ts';
import type { StoredRecord } from './types.ts';

/**
 * A crystal that a database worked out on a computer, and what a laboratory got when it
 * tried to make it. Several papers can try the same prediction, and share its page.
 */
export interface MaterialTrial {
  /** Names the prediction. A formula alone does not: one formula can have many structures. */
  readonly key: string;
  readonly formula: string;
  /** What was predicted, as the rest of "The compound X can be made …". */
  readonly prediction: string;
  readonly facts: readonly { readonly name: string; readonly value: string }[];
  /** Whether the paper gives this prediction a page, or only adds to one that exists. */
  readonly opens: boolean;
  readonly result: 'confirmed' | 'mixed' | 'not_replicated' | 'candidate' | 'disputed';
  /** What the paper says, in its own words. */
  readonly words: string;
  readonly on: string;
  readonly license: string;
}

const MATERIALS_CHEMISTRY = '2505';

/** Writes the numbers of a formula low, as print does: Mg3NiO4 becomes Mg₃NiO₄. */
export function printFormula(formula: string): string {
  return formula.replace(/\d/g, (digit) => String.fromCodePoint(0x2080 + Number(digit)));
}

export function materialFacts(record: StoredRecord, trial: MaterialTrial): FactsInput {
  const formula = printFormula(trial.formula);
  const body = `The compound ${formula} can be made ${trial.prediction}.`;
  return {
    page: {
      key: `material:${trial.key}`,
      title: `Predicted material ${formula}`,
      names: [trial.formula],
      label: 'The prediction',
      subfields: [MATERIALS_CHEMISTRY],
      opens: trial.opens,
    },
    statements: [
      {
        key: 'material',
        role: 'main',
        label: 'The prediction',
        kind: 'natural',
        language: 'en',
        body,
        identity_text: body,
        lean_name: null,
        context_json: { basis: 'description', facts: [...trial.facts] },
        license_spdx: trial.license,
      },
    ],
    positions: [
      {
        statement_key: 'material',
        tier: 'empirical',
        value: trial.result,
        original_word: trial.words,
        source_url: record.url,
        asserted_at: trial.on,
      },
    ],
  };
}
