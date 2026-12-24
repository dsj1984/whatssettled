import type { Tier } from '@whatssettled/core';
import { STATUS_GROUPS, type StatusGroup } from './status-groups.ts';

/** Who stands behind a value. Shown as a shape, so it survives print and color blindness. */
export type Mark = 'other' | 'claimant' | 'none' | 'problem';

/** A list also needs "settled according to a source", for which we hold no claim to mark. */
export type StatusMark = Mark | 'listed';

interface StatusKind {
  mark: StatusMark;
  /** The headline rules that lead to this status. */
  rules: readonly string[];
  /** Set for a status that only a finding can have, and never a proof. */
  finding?: true;
  /** Set for a status that only one kind of field has. */
  tier?: Tier;
}

/** What the build knows about each group in STATUS_GROUPS, by its slug. */
export const STATUS_KINDS: Readonly<Record<string, StatusKind>> = {
  conflicting: { mark: 'problem', rules: ['H1'] },
  disputed: { mark: 'problem', rules: ['H2'] },
  accepted: { mark: 'other', rules: ['H3'] },
  'checked-and-read': { mark: 'other', rules: ['H4'] },
  'read-by-an-expert': { mark: 'other', rules: ['H5'] },
  'independently-checked': { mark: 'other', rules: ['H6'] },
  'checked-by-its-authors': { mark: 'claimant', rules: ['H7'] },
  'not-checked': { mark: 'claimant', rules: ['H8'] },
  'not-public': { mark: 'claimant', rules: ['H9'] },
  'settled-elsewhere': { mark: 'listed', rules: ['H10'] },
  open: { mark: 'none', rules: ['H11', 'H15', 'H12', 'H14', 'H13'] },
  retracted: { mark: 'problem', rules: ['E1', 'E16', 'C1'], finding: true },
  'mixed-results': { mark: 'problem', rules: ['E3', 'E10', 'E6', 'C2', 'C6'], finding: true },
  'not-found-again': { mark: 'problem', rules: ['E4', 'E15', 'C3'], finding: true },
  'found-again': { mark: 'other', rules: ['E5', 'C4', 'C5'], finding: true },
  'no-outside-repeat': { mark: 'claimant', rules: ['E7', 'E11', 'E9', 'C7', 'C8'], finding: true },
  'disputed-in-lists': { mark: 'problem', rules: ['E13', 'E14'], finding: true },
  'listed-as-refuted': { mark: 'problem', rules: ['E2'], finding: true },
  'listed-as-confirmed': { mark: 'listed', rules: ['E8'], finding: true },
  candidate: { mark: 'none', rules: ['E12'], finding: true },
  rated: { mark: 'listed', rules: ['E18'], finding: true },
  broken: { mark: 'problem', rules: ['K1', 'K2', 'K3'], tier: 'security' },
  'quantum-breakable': { mark: 'problem', rules: ['K4'], tier: 'security' },
  'agencies-differ': { mark: 'problem', rules: ['K5'], tier: 'security' },
  'agencies-agree': { mark: 'listed', rules: ['K6'], tier: 'security' },
  'no-serious-attack': { mark: 'none', rules: ['K7', 'K8'], tier: 'security' },
  'sources-differ': { mark: 'problem', rules: ['I1'], tier: 'interpretive' },
  'no-difference': { mark: 'listed', rules: ['I2', 'I3', 'I4'], tier: 'interpretive' },
};

export function kindOf({ slug }: StatusGroup): StatusKind {
  const kind = STATUS_KINDS[slug];
  if (!kind) throw new Error(`STATUS_KINDS does not describe the status ${slug}`);
  return kind;
}

export function statusOfRule(rule: string): StatusGroup {
  const group = STATUS_GROUPS.find((each) => kindOf(each).rules.includes(rule));
  if (!group) throw new Error(`No status group holds the headline rule ${rule}`);
  return group;
}
