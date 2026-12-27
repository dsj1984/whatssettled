import type { Tier } from '@whatssettled/core';
import { STATUS_GROUPS, type StatusGroup } from './status-groups.ts';

/** Who stands behind a value. Shown as a shape, so it survives print and color blindness. */
export type Mark = 'other' | 'claimant' | 'none' | 'problem';

/** A list also needs "settled according to a source", for which we hold no claim to mark. */
export type StatusMark = Mark | 'listed';

interface StatusKind {
  mark: StatusMark;
  /** What the status means. Browsers get it with the catalog, and not with the code. */
  note: string;
  /** The headline rules that lead to this status. */
  rules: readonly string[];
  /** Set for a status that only a finding can have, and never a proof. */
  finding?: true;
  /** Set for a status that only one kind of field has. */
  tier?: Tier;
}

/** What the build knows about each group in STATUS_GROUPS, by its slug. */
export const STATUS_KINDS: Readonly<Record<string, StatusKind>> = {
  settled: {
    mark: 'listed',
    note: 'A source we name lists it as proved, disproved, solved or given up, and none that we read differs',
    rules: ['H16', 'E22', 'E23', 'E34', 'C9', 'I5'],
  },
  conflicting: { mark: 'problem', note: 'Two checked claims with opposite results', rules: ['H1'] },
  disputed: {
    mark: 'problem',
    note: 'Someone has raised a problem that is not resolved',
    rules: ['H2'],
  },
  accepted: {
    mark: 'other',
    note: 'A journal, academy or prize body has accepted it',
    rules: ['H3', 'E24'],
  },
  'checked-and-read': {
    mark: 'other',
    note: 'Independent computer check and a named expert',
    rules: ['H4'],
  },
  'read-by-an-expert': {
    mark: 'other',
    note: 'No independent computer check on record',
    rules: ['H5'],
  },
  'independently-checked': {
    mark: 'other',
    note: 'No named expert review on record',
    rules: ['H6'],
  },
  'checked-by-its-authors': { mark: 'claimant', note: 'No outside check on record', rules: ['H7'] },
  'not-checked': { mark: 'claimant', note: 'The proof is public', rules: ['H8'] },
  'not-public': { mark: 'claimant', note: 'There is nothing to check yet', rules: ['H9'] },
  'settled-elsewhere': {
    mark: 'listed',
    note: 'Another source still says open, and we hold no proof record',
    rules: ['H10'],
  },
  open: {
    mark: 'none',
    note: 'We know of no live claim of a full answer. Some lists only say that it was open when they were written',
    rules: ['H11', 'H15', 'H12', 'H14', 'H17', 'H19', 'H13', 'E25', 'E32', 'C10', 'I6', 'K9'],
  },
  retracted: {
    mark: 'problem',
    note: 'The publisher took the paper back',
    rules: ['E1', 'E16', 'C1'],
    finding: true,
  },
  'mixed-results': {
    mark: 'problem',
    note: 'Later checks differ, found only part of it, or had problems with the data',
    rules: ['E3', 'E10', 'E6', 'C2', 'C6'],
    finding: true,
  },
  'not-found-again': {
    mark: 'problem',
    note: 'Other people tried it and did not get the same result',
    rules: ['E4', 'E15', 'E46', 'C3'],
    finding: true,
  },
  'found-again': {
    mark: 'other',
    note: 'Other people tried it and got the same result',
    rules: ['E5', 'C4', 'C5'],
    finding: true,
  },
  'no-outside-repeat': {
    mark: 'claimant',
    note: 'We know of no other people who tried it for themselves',
    rules: ['E7', 'E11', 'E9', 'C7', 'C8'],
    finding: true,
  },
  'disputed-in-lists': {
    mark: 'problem',
    note: 'Lists give different answers, or one of them calls it disputed',
    rules: ['E13', 'E14'],
    finding: true,
  },
  'listed-as-refuted': {
    mark: 'problem',
    note: 'A list says it turned out to be wrong',
    rules: ['E2'],
    finding: true,
  },
  'listed-as-confirmed': {
    mark: 'listed',
    note: 'A list that specialists keep says so, and no list says otherwise',
    rules: ['E8'],
    finding: true,
  },
  'evidence-supports': {
    mark: 'other',
    note: 'Somebody weighed the studies together and found that they support it',
    rules: ['E26'],
    finding: true,
  },
  recommended: {
    mark: 'other',
    note: 'A panel weighed benefits and harms. That is advice, and not a measured result',
    rules: ['E28'],
    finding: true,
  },
  'advised-against': {
    mark: 'problem',
    note: 'A panel found no benefit, or more harm than benefit',
    rules: ['E29'],
    finding: true,
  },
  'weakly-recommended': {
    mark: 'none',
    note: 'A panel suggests it, and calls its own advice weak because the evidence is',
    rules: ['E42'],
    finding: true,
  },
  'weakly-advised-against': {
    mark: 'none',
    note: 'A panel suggests not to do it, and calls its own advice weak because the evidence is',
    rules: ['E43'],
    finding: true,
  },
  approved: {
    mark: 'listed',
    note: 'An office allows it under its own rules. That is a decision, and not a study',
    rules: ['E30', 'E38'],
    finding: true,
  },
  rejected: {
    mark: 'problem',
    note: 'An office refused it under its own rules, which can also mean that proof was missing',
    rules: ['E31'],
    finding: true,
  },
  'some-evidence': {
    mark: 'none',
    note: 'A review of the studies found support for it, but not enough to be sure',
    rules: ['E27'],
    finding: true,
  },
  unlikely: {
    mark: 'none',
    note: 'A source doubts it, and nobody has ruled it out',
    rules: ['E44'],
    finding: true,
  },
  'no-clear-answer': {
    mark: 'none',
    note: 'A review of the studies found no clear effect, which does not rule one out',
    rules: ['E45'],
    finding: true,
  },
  candidate: {
    mark: 'none',
    note: 'A list has it, and it is not confirmed yet',
    rules: ['E12'],
    finding: true,
  },
  rated: {
    mark: 'listed',
    note: 'A group of experts says how sure it is',
    rules: ['E18'],
    finding: true,
  },
  broken: {
    mark: 'problem',
    note: 'Somebody who tracks attacks lists a serious one',
    rules: ['K1', 'K2', 'K3'],
    tier: 'security',
  },
  'quantum-breakable': {
    mark: 'problem',
    note: 'Safe only until somebody has a large quantum computer',
    rules: ['K4'],
    tier: 'security',
  },
  'agencies-differ': {
    mark: 'problem',
    note: 'They do not give the same advice about using it',
    rules: ['K5'],
    tier: 'security',
  },
  'agencies-agree': {
    mark: 'listed',
    note: 'All that we track give the same advice',
    rules: ['K6'],
    tier: 'security',
  },
  'no-serious-attack': {
    mark: 'none',
    note: 'That does not show that it is safe',
    rules: ['K7', 'K8'],
    tier: 'security',
  },
  'sources-differ': {
    mark: 'problem',
    note: 'Sources are more than five years apart',
    rules: ['I1'],
    tier: 'interpretive',
  },
  'no-difference': {
    mark: 'listed',
    note: 'Sources give the same dates, or only one gives any',
    rules: ['I2', 'I3', 'I4'],
    tier: 'interpretive',
  },
  'approval-withdrawn': {
    mark: 'problem',
    note: 'The approval for this use was taken back. The list does not say why',
    rules: ['E21'],
    finding: true,
  },
  'approved-and-confirmed': {
    mark: 'listed',
    note: 'The regulator says that later trials confirmed a benefit',
    rules: ['E20'],
    finding: true,
  },
  'approved-early': {
    mark: 'none',
    note: 'The trials that must confirm a benefit are still to come',
    rules: ['E19'],
    finding: true,
  },
  'partly-settled': {
    mark: 'none',
    note: 'A page about a whole topic. A part of what the source lists there is still in doubt',
    rules: ['E33', 'H18'],
    finding: true,
  },
  'can-be-cured': {
    mark: 'listed',
    note: 'A health agency says that the disease can be cured',
    rules: ['E35'],
    finding: true,
  },
  'cured-in-some-cases': {
    mark: 'none',
    note: 'A cure depends on the kind of disease, on the stage, or on who can have the treatment',
    rules: ['E36'],
    finding: true,
  },
  'no-cure-yet': {
    mark: 'none',
    note: 'A health agency says so. Treatment can still help',
    rules: ['E37'],
    finding: true,
  },
  'no-medicine-yet': {
    mark: 'none',
    note: 'No approved use on the lists we read names the disease. Other treatment may exist',
    rules: ['E39'],
    finding: true,
  },
  'most-get-better': {
    mark: 'none',
    note: 'A health agency says that most people recover, often without a cure',
    rules: ['E40'],
    finding: true,
  },
  'can-be-treated': {
    mark: 'none',
    note: 'A health agency describes a treatment, and we found no clear statement about a cure',
    rules: ['E41'],
    finding: true,
  },
};

/** What each family means, by its slug. Browsers get it with the catalog. */
export const FAMILY_NOTES: Readonly<Record<string, string>> = {
  settled: 'A source we name lists it as settled, or the field has accepted it',
  'held-up': 'Others checked it, or repeated it and got the same result, or specialists agree',
  open: 'We know of no live claim of a full answer, or a part is still in doubt',
  waiting: 'Someone reported it, and we know of no outside check yet',
  disputed: 'Later checks or sources give different answers',
  'did-not-hold-up': 'Others did not find it again, or it was refuted, broken or taken back',
  'under-review': 'Experts keep judging it, and no single result settles it',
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
