import { computational } from './computational.ts';
import { empirical } from './empirical.ts';
import { formal } from './formal.ts';
import { interpretive } from './interpretive.ts';
import { security } from './security.ts';

export const TIERS = ['formal', 'computational', 'empirical', 'interpretive', 'security'] as const;
export type Tier = (typeof TIERS)[number];

/**
 * Allowed words by tier. They are checked here and not by database constraints,
 * so a new field needs no migration. The compiler asks for the words of every tier.
 */
const VOCABULARIES = {
  formal,
  computational,
  empirical,
  interpretive,
  security,
} as const satisfies Record<Tier, unknown>;

type Vocabulary = (typeof VOCABULARIES)[Tier];
export type PositionValue = Vocabulary['positions'][number];
export type ClaimEffect = Vocabulary['effects'][number];

export function vocabularyFor(tier: Tier): Vocabulary {
  return VOCABULARIES[tier];
}

export function isPositionValue(tier: Tier, value: string): value is PositionValue {
  return (vocabularyFor(tier).positions as readonly string[]).includes(value);
}

export function isClaimEffect(tier: Tier, value: string): value is ClaimEffect {
  return (vocabularyFor(tier).effects as readonly string[]).includes(value);
}
