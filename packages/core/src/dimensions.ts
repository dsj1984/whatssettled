import type { Tier } from './vocab/index.ts';

interface DimensionDefinition {
  readonly label: string;
  readonly values: readonly string[];
  readonly tiers: readonly Tier[];
}

const EVERY_TIER = ['formal', 'computational', 'empirical', 'interpretive'] as const;

/**
 * The status dimensions, in display order. They are independent: a claim can be
 * machine-checked and disputed at once. See SPEC 3.3 for who can assert each.
 */
export const DIMENSIONS = {
  claimed: { label: 'Claimed', values: ['asserted', 'withdrawn'], tiers: EVERY_TIER },
  formalized: {
    label: 'Formalized',
    values: ['statement_only', 'partial_proof', 'full_proof'],
    tiers: ['formal'],
  },
  machine_checked: {
    label: 'Machine-checked',
    values: ['passed', 'partial', 'failed'],
    tiers: ['formal'],
  },
  replicated: {
    label: 'Replicated',
    values: ['passed', 'partial', 'failed'],
    tiers: ['formal', 'computational', 'empirical'],
  },
  reproduced: {
    label: 'Same data run again',
    values: ['passed', 'partial', 'failed'],
    tiers: ['computational', 'empirical'],
  },
  agent_reviewed: {
    label: 'Reviewed by an AI system',
    values: ['no_issue_found', 'issue_found', 'inconclusive'],
    tiers: ['formal', 'computational', 'empirical'],
  },
  human_reviewed: {
    label: 'Reviewed by a named person',
    values: ['no_issue_found', 'issue_found', 'inconclusive'],
    tiers: EVERY_TIER,
  },
  community_accepted: {
    label: 'Accepted by the field',
    values: ['accepted', 'contested'],
    tiers: EVERY_TIER,
  },
  refuted: { label: 'Refuted', values: ['disputed', 'refuted', 'rebutted'], tiers: EVERY_TIER },
  superseded: { label: 'Superseded', values: ['superseded'], tiers: EVERY_TIER },
  retracted: {
    label: "The publisher's notice",
    values: ['corrected', 'expression_of_concern', 'retracted', 'reinstated'],
    tiers: ['computational', 'empirical', 'interpretive'],
  },
} as const satisfies Record<string, DimensionDefinition>;

export type Dimension = keyof typeof DIMENSIONS;
export type DimensionValue<D extends Dimension = Dimension> =
  (typeof DIMENSIONS)[D]['values'][number];

export const DIMENSION_NAMES = Object.keys(DIMENSIONS) as [Dimension, ...Dimension[]];

export function isDimensionValue(dimension: Dimension, value: string): boolean {
  const values: readonly string[] = DIMENSIONS[dimension].values;
  return values.includes(value);
}

export function dimensionsFor(tier: Tier): Dimension[] {
  return DIMENSION_NAMES.filter((name) => {
    const tiers: readonly Tier[] = DIMENSIONS[name].tiers;
    return tiers.includes(tier);
  });
}
