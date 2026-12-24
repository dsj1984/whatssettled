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
  reported:
    'This is a finding and not a proof. Read what later checks found before you rely on it.',
  listed: 'This is what lists say. It is not a proof. Follow the links before you rely on it.',
  retracted: 'Do not rely on this. The paper behind it has been retracted.',
  mixed:
    'This names several statements, and their status differs. Read each one in other_statements.',
  unmatched:
    'A source lists this, and it is not matched to a problem here. Read the entry at its source.',
  unknown: 'Not in this index. That is not evidence that the problem is open.',
} as const;

const BY_RULE: Readonly<Record<string, keyof typeof ADVICE>> = {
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
  E1: 'retracted',
  E3: 'reported',
  E4: 'reported',
  E5: 'reported',
  E6: 'reported',
  E7: 'reported',
  E9: 'reported',
  E10: 'reported',
  E11: 'reported',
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
  C1: 'retracted',
  C2: 'reported',
  C3: 'reported',
  C4: 'reported',
  C5: 'reported',
  C6: 'reported',
  C7: 'reported',
  C8: 'reported',
};

export const HEADLINE_RULES: readonly string[] = Object.keys(BY_RULE);

export function adviceFor(rule: string): (typeof ADVICE)[keyof typeof ADVICE] {
  const advice = BY_RULE[rule];
  if (!advice) throw new Error(`There is no advice for the headline rule ${rule}`);
  return ADVICE[advice];
}
