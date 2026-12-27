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
 * A sum the owner approved for one group of problems, outside every monthly cap. `lists`
 * is $12, once, approved on 2026-12-24 for the problems that three lists brought: quantum
 * information, mathematical physics and computing theory. `texts` is $15, once, approved
 * the same day for full explanations of another 100 well-known problems. `settled` is $50,
 * once, approved the same day for settled problems that a list knows only by name. `arxiv`
 * is $42, once, approved on 2026-12-25 for 1,500 open problems from arXiv papers, and
 * `arxiv-rest` is $37, once, for all others from there: $32 approved the same day, and $5
 * more later that day for the last 185. `field-texts` is $23, once, approved the same day
 * for full explanations of about 150 well-known problems outside mathematics.
 *
 * `mathoverflow` and the rounds after it belong to a key of its own, on which the
 * owner approved $200 on 2026-12-26. Two of them can run at the same time without seeing each
 * other's costs, so together they must not come to more than `EXTRA_KEY_USD`. `mathoverflow`
 * is for plain questions, and `checkable` for finding problems that a computer could settle.
 * `more-texts` is for the explanations of about 1,000 more well-known problems, and `answers`
 * for a trial that looks for published answers to 100 open questions. On 2026-12-27 the owner
 * added $350 to that key and left the use of what was on it to our judgment. `more-texts` got
 * $250 of it, and `outcomes` $65, for texts that say what the answer to a settled question is.
 *
 * That work ended the same day with $256 left. Then the owner approved a run that goes on by
 * itself: `recent` explains notable new problems and newly settled ones, and says what the
 * answers are. It has what was left, at most `RECENT_MONTHLY_USD` of it in a calendar month,
 * and the finished rounds were cut to what they had used.
 */
const ROUNDS_USD = {
  lists: 12,
  texts: 15,
  settled: 50,
  arxiv: 42,
  'arxiv-rest': 37,
  'field-texts': 23,
  mathoverflow: 43.5,
  checkable: 13.5,
  'more-texts': 200,
  answers: 1,
  outcomes: 37,
  recent: 255,
} as const;
export type Round = keyof typeof ROUNDS_USD;

export const ROUNDS = Object.keys(ROUNDS_USD) as [Round, ...Round[]];

/** The environment variables that hold the keys. Every key is billed to its own account. */
export const KEYS = { usual: 'ANTHROPIC_API_KEY', extra: 'ANTHROPIC_API_KEY_DAN_ORG' } as const;
export type Key = keyof typeof KEYS;

const EXTRA_KEY_ROUNDS: ReadonlySet<Round | undefined> = new Set([
  'mathoverflow',
  'checkable',
  'more-texts',
  'answers',
  'outcomes',
  'recent',
] as const);

/** The most that `recent` may cost in a calendar month (UTC), on all kinds of work together. */
const RECENT_MONTHLY_USD = 20;

/** What `recent` may still cost this month. `charges` must hold those of every kind of work. */
export function leftForRecent(charges: readonly Charge[], now: Date): number {
  const ofRound = charges.filter((charge) => charge.round === 'recent');
  const ofMonth = ofRound.filter((charge) => charge.submitted_at.startsWith(monthOf(now)));
  return Math.min(leftInRound(ofRound, 'recent'), RECENT_MONTHLY_USD - totalOf(ofMonth));
}

function totalOf(charges: readonly Charge[]): number {
  return charges.reduce((sum, charge) => sum + (charge.settled?.usd ?? charge.reserved_usd), 0);
}

/** The key that pays for a round. Without a round it is the monthly money, on the usual key. */
export function keyOf(round: Round | undefined): Key {
  return EXTRA_KEY_ROUNDS.has(round) ? 'extra' : 'usual';
}

/** All that the extra key may ever cost. Nothing on it renews. */
const EXTRA_KEY_USD = 550;

/** What is left on the extra key. `charges` must hold those of every kind of work. */
export function leftOnExtraKey(charges: readonly Charge[]): number {
  return charges
    .filter((charge) => keyOf(charge.round) === 'extra')
    .reduce(
      (left, charge) => left - (charge.settled?.usd ?? charge.reserved_usd),
      EXTRA_KEY_USD as number,
    );
}

/** What is left of a round's money, counting what running batches can still cost. */
export function leftInRound(charges: readonly Charge[], round: Round): number {
  return charges
    .filter((charge) => charge.round === round)
    .reduce(
      (left, charge) => left - (charge.settled?.usd ?? charge.reserved_usd),
      ROUNDS_USD[round] as number,
    );
}

/**
 * On 2026-12-25 the owner set a ceiling of $120 for everything on the usual key until
 * January 17: every round, every monthly cap, and the reader of new papers. That reader keeps its own books
 * and can use up to $10 of it in the two months, so this is what is left for this package.
 */
const CEILING = {
  from: '2026-12-25T16:13:00Z',
  until: '2027-01-18T00:00:00Z',
  usd: 110,
} as const;

/** What the ceiling still allows. `charges` must hold those of explanations and questions. */
export function leftUnderCeiling(charges: readonly Charge[], now: Date): number {
  const from = Date.parse(CEILING.from);
  if (now.getTime() >= Date.parse(CEILING.until)) return Number.POSITIVE_INFINITY;
  return charges
    .filter((charge) => keyOf(charge.round) === 'usual' && Date.parse(charge.submitted_at) >= from)
    .reduce(
      (left, charge) => left - (charge.settled?.usd ?? charge.reserved_usd),
      CEILING.usd as number,
    );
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
  /** Set when a round of its own paid for it, and no monthly cap. */
  readonly round?: Round | undefined;
}

/**
 * Spent and promised under the cap of the month of `now`, so without the rounds that have
 * money of their own. A batch counts in the month it was sent.
 */
export function spentInMonth(charges: readonly Charge[], now: Date): number {
  const month = monthOf(now);
  return charges
    .filter((charge) => !charge.round && charge.submitted_at.startsWith(month))
    .reduce((sum, charge) => sum + (charge.settled?.usd ?? charge.reserved_usd), 0);
}
