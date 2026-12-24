import { ADVICE } from './advice.ts';
import type { Status } from './contract.ts';

/** Printed in the guide. Shortened, and typed so that it cannot name a field that is gone. */
export const statusExample = {
  ref: 'ABC.abc',
  title: 'abc conjecture',
  label: 'Main statement',
  match: { statement: 'S21', problem: 'P7', scope: 'statement' },
  headline: {
    rule: 'H6',
    text: 'A proof is claimed and independently computer-checked. No named expert review yet.',
  },
  vector: {
    claimed: { value: 'asserted', actors: ['some-lab'], by_claimant_only: true },
    machine_checked: { value: 'passed', actors: ['some-person'], by_claimant_only: false },
    human_reviewed: null,
  },
  claims: [
    {
      claim: 'C5',
      actors: [{ name: 'Some Lab', role: 'claimant' }],
      statements: [{ statement: 'S21', effect: 'proves' }],
      state: 'live',
      level: 4,
      disputed: false,
      not_shown: null,
      checks: [{ dimension: 'machine_checked', value: 'passed', actor_name: 'Some Person' }],
      reviews: [],
    },
  ],
  positions: [
    { source: 'formal-conjectures', value: 'open', independent: true },
    { source: 'left-to-solve', value: 'open', independent: false },
  ],
  discrepancies: ['evidence_ahead'],
  other_statements: [],
  advice: ADVICE.checked,
} satisfies DeepPartial<Status>;

type DeepPartial<T> = T extends (infer Item)[]
  ? DeepPartial<Item>[]
  : T extends object
    ? { [Key in keyof T]?: DeepPartial<T[Key]> }
    : T;
