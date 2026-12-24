export const MODEL: ModelName = 'claude-opus-5-6';

/**
 * US dollars per million tokens in the Batch API, half the standard price.
 * From https://platform.claude.com/docs/en/about-claude/pricing, checked 2026-12-24.
 */
export const PRICES = {
  'claude-opus-5-6': { input: 2, output: 10 },
  'claude-sonnet-5-6': { input: 1, output: 5 },
  'claude-haiku-5-5': { input: 0.05, output: 0.25 },
} as const;
export type ModelName = keyof typeof PRICES;

/** The price list entry for the model a reply names. An unknown one counts as the dearest. */
export function pricedAs(name: string | undefined): ModelName {
  const names = Object.keys(PRICES) as ModelName[];
  return names.find((each) => name?.startsWith(each)) ?? MODEL;
}

/** The most a calendar month (UTC) may cost. The provider console has the same limit. */
export const MONTHLY_CAP_USD = 10;

/**
 * Extra for one-line questions, by month. The owner approved up to $80, once, on
 * 2026-12-24 for the first round. The $8 spent before it came out of the usual cap.
 */
const EXTRA_FOR_QUESTIONS_USD: Readonly<Record<string, number>> = { '2026-12': 77 };

/** The most that questions and explanations together may cost before questions stop. */
export function questionCapUsd(now: Date): number {
  return MONTHLY_CAP_USD + (EXTRA_FOR_QUESTIONS_USD[monthOf(now)] ?? 0);
}

function monthOf(now: Date): string {
  return now.toISOString().slice(0, 7);
}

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

export function costOf(usage: Usage, model: ModelName = MODEL): number {
  const { input, output } = PRICES[model];
  return (usage.input_tokens * input + usage.output_tokens * output) / 1_000_000;
}

/**
 * The most a request can cost. Text runs at three bytes a token or more, so two
 * is a safe guess, and the reply cannot be longer than its limit.
 */
export function worstCost(
  promptText: string,
  model: ModelName = MODEL,
  maxOutputTokens = MAX_OUTPUT_TOKENS,
): number {
  return costOf(
    {
      input_tokens: Math.ceil(Buffer.byteLength(promptText) / 2) + 1_000,
      output_tokens: maxOutputTokens,
    },
    model,
  );
}

export interface Charge {
  readonly submitted_at: string;
  readonly reserved_usd: number;
  readonly settled: { readonly usd: number } | null;
}

/** Spent and promised in the month of `now`. A batch counts in the month it was sent. */
export function spentInMonth(charges: readonly Charge[], now: Date): number {
  const month = monthOf(now);
  return charges
    .filter((charge) => charge.submitted_at.startsWith(month))
    .reduce((sum, charge) => sum + (charge.settled?.usd ?? charge.reserved_usd), 0);
}
