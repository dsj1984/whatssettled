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
/** What one web search costs, beside the tokens. Same page, checked 2026-12-27. */
export const SEARCH_USD = 0.01;

export type ModelName = keyof typeof PRICES;

/** The price list entry for the model a reply names. An unknown one counts as the dearest. */
export function pricedAs(name: string | undefined): ModelName {
  const names = Object.keys(PRICES) as ModelName[];
  return names.find((each) => name?.startsWith(each)) ?? MODEL;
}

/** The environment variable that holds the key, which pays for everything. */
export const KEY = 'ANTHROPIC_API_KEY';

/** The most that all jobs together may cost in a calendar month (UTC), set by the owner on 2026-12-29. */
const USUAL_MONTH_CAP_USD = 200;

/** Months (UTC) for which the owner set another limit, that month only. */
const MONTH_CAPS_USD: Readonly<Record<string, number>> = { '2026-12': 300 };

export function monthCapUsd(now: Date): number {
  return MONTH_CAPS_USD[now.toISOString().slice(0, 7)] ?? USUAL_MONTH_CAP_USD;
}

/** The monthly limits began here, so what was spent before is left out. */
const LIMITS_START = '2026-12-27T12:13:00Z';

/** The most that explanations and one-line questions may cost in a calendar month (UTC). */
export const WRITING_CAP_USD = 40;

/** The most that reading new papers and judging new sources may cost in a calendar month (UTC). */
export const READING_CAP_USD = 15;

/** The most that `recent` may cost in a week, which begins on Monday, 00:00 UTC. */
export const RECENT_CAP_USD = 20;

/** What one text or reading has cost on average, checks and second tries included. */
export const TYPICAL_USD = {
  explanation: 0.1,
  question: 0.025,
  outcome: 0.036,
  paper: 0.015,
  parts: 0.06,
  exact: 0.05,
};

/**
 * A sum the owner approved once for one group of problems, outside the monthly limit on writing.
 * What is left of a finished one is for rewrites. When and why each was approved is in
 * docs/scheduled-jobs.md.
 */
const ROUNDS_USD = {
  lists: 12,
  texts: 15,
  settled: 50,
  arxiv: 42,
  'arxiv-rest': 37,
  'field-texts': 23,
  mathoverflow: 45,
  checkable: 15,
  'more-texts': 200,
  answers: 1,
  outcomes: 37,
  'held-back': 45,
  'news-trial': 5,
  'news-round': 45,
  'left-to-solve': 17,
  parts: 43,
  'posed-texts': 88,
  'best-questions': 250,
  'full-details': 175,
  'years-trial': 5,
  years: 40,
} as const;

/** Paid with credit the owner bought for it, so it takes nothing from the month of the others. */
const OUTSIDE_THE_MONTH: ReadonlySet<string | undefined> = new Set(['full-details']);

export function isOutsideTheMonth(round: string | undefined): boolean {
  return OUTSIDE_THE_MONTH.has(round);
}

/**
 * `recent` is no single sum. It explains notable new problems and newly settled ones, and says
 * what the answers are, for at most `RECENT_CAP_USD` a week.
 */
export type Round = keyof typeof ROUNDS_USD | 'recent';

export const ROUNDS: readonly Round[] = [
  ...(Object.keys(ROUNDS_USD) as (keyof typeof ROUNDS_USD)[]),
  'recent',
];

function totalOf(charges: readonly Charge[]): number {
  return charges.reduce((sum, charge) => sum + (charge.settled?.usd ?? charge.reserved_usd), 0);
}

/** The first moment of the month of `now`, or the start of the limits if that came later. */
function monthStart(now: Date): number {
  const month = Date.UTC(now.getUTCFullYear(), now.getUTCMonth());
  const start = Date.parse(LIMITS_START);
  return now.getTime() >= start ? Math.max(month, start) : month;
}

/** Monday, 00:00 UTC. */
export function weekStart(now: Date): Date {
  const daysSinceMonday = (now.getUTCDay() + 6) % 7;
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceMonday),
  );
}

function since(charges: readonly Charge[], start: number): Charge[] {
  return charges.filter((charge) => Date.parse(charge.submitted_at) >= start);
}

/**
 * What the key may still cost this month. The jobs that read run beside those that write, and
 * neither sees what the other is spending. So the writers leave the whole reading limit alone,
 * and `charges` needs those of the reading jobs only when a reading job asks.
 */
export function leftInMonth(
  charges: readonly Charge[],
  now: Date,
  job: 'writing' | 'reading' = 'writing',
): number {
  const spent = since(charges, monthStart(now)).filter(
    ({ key, round }) => key !== 'extra' && !isOutsideTheMonth(round),
  );
  return monthCapUsd(now) - (job === 'writing' ? READING_CAP_USD : 0) - totalOf(spent);
}

/** What is left of a round's money, counting what running batches can still cost. */
export function leftInRound(charges: readonly Charge[], round: Round, now = new Date()): number {
  const ofRound = charges.filter((charge) => charge.round === round);
  return round === 'recent'
    ? RECENT_CAP_USD - totalOf(since(ofRound, weekStart(now).getTime()))
    : ROUNDS_USD[round] - totalOf(ofRound);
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

/**
 * What the region adds to every token price. Work kept in the US costs 1.1 times the list
 * price, and the provider's workspace can ask for that without our requests saying so.
 */
export function regionFactor(region: string | null | undefined): number {
  return region === 'us' ? 1.1 : 1;
}

export function costOf(usage: Usage, model: ModelName = MODEL): number {
  const { input, output } = PRICES[model];
  return (usage.input_tokens * input + usage.output_tokens * output) / 1_000_000;
}

/**
 * The most a request can cost. Text runs at three bytes a token or more, so two
 * is a safe guess, and the reply cannot be longer than its limit. The region is
 * only known from the reply, so the dearer one counts.
 */
export function worstCost(
  promptText: string,
  model: ModelName = MODEL,
  maxOutputTokens = MAX_OUTPUT_TOKENS,
): number {
  const listed = costOf(
    {
      input_tokens: Math.ceil(Buffer.byteLength(promptText) / 2) + 1_000,
      output_tokens: maxOutputTokens,
    },
    model,
  );
  return listed * regionFactor('us');
}

export interface Charge {
  readonly submitted_at: string;
  readonly reserved_usd: number;
  readonly settled: { readonly usd: number } | null;
  /** `extra` marks what a second key paid in December 2026. It had a limit of its own. */
  readonly key?: 'usual' | 'extra' | undefined;
  /** Set when a round of its own paid for it, and no monthly cap. */
  readonly round?: Round | undefined;
}

/**
 * Spent and promised under the cap of the month of `now`, so without the rounds that have
 * money of their own. A batch counts in the month it was sent.
 */
export function spentInMonth(charges: readonly Charge[], now: Date): number {
  return totalOf(since(charges, monthStart(now)).filter((charge) => !charge.round));
}
