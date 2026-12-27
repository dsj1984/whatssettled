import type { ALL_HEADLINES } from '../lib/headline-rules.ts';

/** The license of every answer. Texts from a source name their own. */
export const LICENSE = 'CC-BY-4.0';

/** The only advice the API gives. It never says that something is safe to work on. */
export const ADVICE = {
  contested: 'Do not treat as settled or as untouched. The claims conflict or are disputed.',
  settled: 'Do not treat as untouched. It is listed as settled.',
  checked: 'Do not treat as untouched. A checked proof claim exists.',
  claimed: 'Do not treat as untouched. A proof is claimed, and no independent check is on record.',
  paper:
    'Do not treat as untouched. A paper or a post says this is settled. Only an automatic reader has looked at it.',
  open: 'No live claim of a full proof is on record. That is not evidence that nobody has one.',
  question:
    'A list calls this open. We have not looked for an answer since. That is not evidence that nobody has one.',
  reported:
    'This is a finding and not a proof. Read what later checks found before you rely on it.',
  listed: 'This is what lists say. It is not a proof. Follow the links before you rely on it.',
  retracted: 'Do not rely on this. The paper behind it has been retracted.',
  weakness:
    'Do not take this for safe. A serious attack or weakness is listed, or a quantum computer would break it.',
  guidance:
    'This repeats what agencies and trackers say. It is not a verdict that something is safe to use.',
  views: 'These are views of scholars, and none is marked as right. Name the source with a date.',
  mixed:
    'This names several statements, and their status differs. Read each one in other_statements.',
  unmatched:
    'A source lists this, and it is not matched to a problem here. Read the entry at its source.',
  unknown: 'Not in this index. That is not evidence that the problem is open.',
} as const;

type Rule = (typeof ALL_HEADLINES)[number]['rule'];

/** A rule that is missing here does not compile. Without that, its pages had no answer at all. */
const BY_RULE: Readonly<Record<Rule, keyof typeof ADVICE>> = {
  H1: 'contested',
  H2: 'contested',
  H3: 'settled',
  H4: 'checked',
  H5: 'checked',
  H6: 'checked',
  H7: 'claimed',
  H8: 'claimed',
  H9: 'claimed',
  H10: 'settled',
  H11: 'open',
  H12: 'open',
  H13: 'open',
  H14: 'open',
  H15: 'paper',
  H16: 'settled',
  H18: 'listed',
  H17: 'open',
  H19: 'open',
  E1: 'retracted',
  E3: 'reported',
  E4: 'reported',
  E5: 'reported',
  E6: 'reported',
  E7: 'reported',
  E9: 'reported',
  E10: 'reported',
  E11: 'reported',
  K1: 'weakness',
  K2: 'weakness',
  K3: 'weakness',
  K4: 'weakness',
  K5: 'guidance',
  K6: 'guidance',
  K7: 'guidance',
  K8: 'guidance',
  K9: 'open',
  I1: 'views',
  I2: 'views',
  I3: 'views',
  I4: 'views',
  I5: 'settled',
  I6: 'question',
  E2: 'listed',
  E8: 'listed',
  E12: 'listed',
  E13: 'listed',
  E14: 'listed',
  E15: 'listed',
  E16: 'listed',
  E18: 'listed',
  E19: 'listed',
  E20: 'listed',
  E21: 'listed',
  E22: 'settled',
  E23: 'settled',
  E24: 'listed',
  E25: 'question',
  E26: 'listed',
  E27: 'listed',
  E28: 'guidance',
  E29: 'guidance',
  E30: 'guidance',
  E31: 'guidance',
  E32: 'question',
  E33: 'listed',
  E34: 'settled',
  E35: 'listed',
  E36: 'listed',
  E37: 'question',
  E38: 'guidance',
  E39: 'guidance',
  E40: 'listed',
  E41: 'listed',
  E42: 'guidance',
  E43: 'guidance',
  E44: 'listed',
  E45: 'question',
  E46: 'listed',
  C1: 'retracted',
  C2: 'reported',
  C3: 'reported',
  C4: 'reported',
  C5: 'reported',
  C6: 'reported',
  C7: 'reported',
  C8: 'reported',
  C9: 'settled',
  C10: 'question',
};

export const HEADLINE_RULES: readonly string[] = Object.keys(BY_RULE);

export function adviceFor(rule: string): (typeof ADVICE)[keyof typeof ADVICE] {
  const advice = Object.hasOwn(BY_RULE, rule) ? BY_RULE[rule as Rule] : undefined;
  if (!advice) throw new Error(`There is no advice for the headline rule ${rule}`);
  return ADVICE[advice];
}
