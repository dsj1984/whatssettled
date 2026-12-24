export const MODEL = 'claude-opus-5-6';

/** US dollars per million tokens in the Batch API, half the standard price. */
export const PRICE = {
  input: 2,
  output: 10,
  source: 'https://platform.claude.com/docs/en/about-claude/pricing',
  checked_at: '2026-12-24',
} as const;

/** The most a calendar month (UTC) may cost. The provider console has the same limit. */
export const MONTHLY_CAP_USD = 10;

/** Room for thinking and the text. A normal draft uses about a third of it. */
export const MAX_OUTPUT_TOKENS = 16_000;

export interface Usage {
  readonly input_tokens: number;
  readonly output_tokens: number;
}

export const NO_USAGE: Usage = { input_tokens: 0, output_tokens: 0 };

export function addUsage(a: Usage, b: Usage): Usage {
  return {
    input_tokens: a.input_tokens + b.input_tokens,
    output_tokens: a.output_tokens + b.output_tokens,
  };
}

export function costOf(usage: Usage): number {
  return (usage.input_tokens * PRICE.input + usage.output_tokens * PRICE.output) / 1_000_000;
}

/**
 * The most a request can cost. Text runs at three bytes a token or more, so two
 * is a safe guess, and the reply cannot be longer than its limit.
 */
export function worstCost(promptText: string): number {
  return costOf({
    input_tokens: Math.ceil(Buffer.byteLength(promptText) / 2) + 1_000,
    output_tokens: MAX_OUTPUT_TOKENS,
  });
}

interface Charge {
  readonly submitted_at: string;
  readonly reserved_usd: number;
  readonly settled: { readonly usd: number } | null;
}

/** Spent and promised in the month of `now`. A batch counts in the month it was sent. */
export function spentInMonth(charges: readonly Charge[], now: Date): number {
  const month = now.toISOString().slice(0, 7);
  return charges
    .filter((charge) => charge.submitted_at.startsWith(month))
    .reduce((sum, charge) => sum + (charge.settled?.usd ?? charge.reserved_usd), 0);
}
