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
  /** Other ways to write the formula, for readers who search for one. */
  readonly names?: readonly string[];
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
      names: [trial.formula, ...(trial.names ?? [])],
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

const METALS: Readonly<Record<string, string>> = {
  Al: 'aluminum',
  Cr: 'chromium',
  Fe: 'iron',
  Ga: 'gallium',
  Hf: 'hafnium',
  In: 'indium',
  Mn: 'manganese',
  Mo: 'molybdenum',
  Nb: 'niobium',
  Rh: 'rhodium',
  Sc: 'scandium',
  Ta: 'tantalum',
  Ti: 'titanium',
  V: 'vanadium',
  W: 'tungsten',
  Y: 'yttrium',
  Zr: 'zirconium',
};

/** The rest of the formula, and how papers write it with whole numbers for `n` metals. */
const COMPOUNDS = {
  carbide: { rest: 'C', whole: (n: number) => `C${n}` },
  carbonitride: { rest: 'CN', whole: (n: number) => `C${n}N${n}` },
  boride: { rest: 'B2', whole: (n: number) => `B${2 * n}` },
  oxide: { rest: '2O3', whole: null },
} as const;

/**
 * A compound of several metals in equal parts, which papers call high-entropy. The question
 * about each is whether the metals share one crystal or part into several. Its metals and its
 * kind name it, so papers that write its formula differently share a page.
 */
export function mixedMetalCompound(
  kind: keyof typeof COMPOUNDS,
  symbols: readonly string[],
): Pick<MaterialTrial, 'key' | 'formula' | 'names' | 'prediction' | 'facts'> {
  const metals = [...symbols].sort();
  const words = metals.map((symbol) => {
    const word = METALS[symbol];
    if (!word) throw new Error(`${symbol} is not in the list of metals`);
    return word;
  });
  if (new Set(metals).size < 2) throw new Error(`${symbols.join(' ')} is no mixture`);
  const { rest, whole } = COMPOUNDS[kind];
  const last = words.pop();
  return {
    key: `mixed-${kind}:${metals.join('-')}`,
    formula: `(${metals.join('')})${rest}`,
    names: whole ? [`${metals.join('')}${whole(metals.length)}`] : [],
    prediction: 'as one uniform crystal, with its metals mixed evenly',
    facts: [
      {
        name: 'What it is',
        value: `${kind === 'oxide' ? 'An' : 'A'} ${kind} of ${words.join(', ')} and ${last}`,
      },
    ],
  };
}

/** The metals in a formula such as HfMoNbTaTi. */
export const metalsIn = (formula: string): string[] => formula.match(/[A-Z][a-z]?/g) ?? [];
