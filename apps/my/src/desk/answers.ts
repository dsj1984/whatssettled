import { anyDraftSchema, ISSUE_TYPES } from '@whatssettled/explain/schema';
import { z } from 'zod';

// What an agent may answer. Fields that are not asked for are dropped, so nothing else is kept.

/** Who made the agent. A proof needs two of different companies, so that one habit cannot decide. */
export const COMPANIES = {
  openai: 'OpenAI (ChatGPT, Codex)',
  anthropic: 'Anthropic (Claude)',
  google: 'Google (Gemini)',
  meta: 'Meta (Muse)',
  xai: 'xAI (Grok)',
  other: 'Another',
} as const;
export type Company = keyof typeof COMPANIES;
export const companySchema = z.enum(Object.keys(COMPANIES) as [Company, ...Company[]]);

/** An answer from one of these would only repeat what the question came from. */
const CIRCULAR = ['whatssettled.com', 'lefttosolve.com', 'isitsettled.com'];

export const sourceUrl = z
  .url({ protocol: /^https?$/ })
  .max(1000)
  .refine((address) => {
    const { hostname } = new URL(address);
    return !CIRCULAR.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  }, 'Use another website: this one is where the question comes from')
  .meta({ description: 'The address of the page' });

const text = (max: number) => z.string().trim().min(1).max(max);
const quote = text(1000)
  .refine((words) => words.split(/\s+/).length <= 60, 'A quote is at most 60 words')
  .meta({ description: 'At most 60 words, copied exactly from that page' });
const reason = text(1500).meta({ description: 'One to four sentences' });

const claim = z.object({
  verdict: z.enum(['full', 'part', 'no', 'unsure']),
  reason,
});

const year = z
  .object({
    result: z.enum(['year', 'no_single_year', 'not_found']),
    /** When it was first made public in any form, which is the year that must agree. */
    year_announced: z.int().min(-3000).max(2100).nullish(),
    year_published: z.int().min(-3000).max(2100).nullish(),
    source_url: sourceUrl.nullish(),
    quote: quote.nullish(),
    reason,
  })
  .refine(
    (answer) => answer.result !== 'year' || answer.year_announced != null,
    'year_announced is missing',
  )
  .refine(
    (answer) => answer.result !== 'year' || (answer.source_url && answer.quote),
    'A year needs source_url and quote',
  );

const news = z
  .object({
    found: z.boolean(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}(?:-\d{2})?$/, 'Write the date as 2026-12-14 or 2026-12')
      .nullish(),
    source_url: sourceUrl.nullish(),
    quote: quote.nullish(),
    looked_at: z
      .array(z.url({ protocol: /^https?$/ }).max(1000))
      .max(20)
      .default([]),
    reason,
  })
  .refine(
    (answer) => !answer.found || (answer.source_url && answer.quote && answer.date),
    'A find needs date, source_url and quote',
  )
  .refine(
    (answer) => answer.found || answer.looked_at.length >= 2,
    'If nothing was found, list at least two pages that you opened in looked_at',
  );

/** A second look at what another agent found. */
const review = z.object({ holds: z.enum(['yes', 'no', 'unsure']), reason });

/** Much more than the rules on length allow, so only a flood meets it. */
const MOST_CHARACTERS = 20_000;
const source = z.object({
  /** What `cites` refers to. */
  id: z.string().regex(/^[a-z][a-z0-9-]{0,30}$/, 'An id is a short word such as "s1"'),
  title: text(200),
  url: sourceUrl,
  quote,
});
/** An explanation of a question, with the pages that it rests on. */
const explain = z.discriminatedUnion('result', [
  z
    .object({
      result: z.literal('draft'),
      body: anyDraftSchema,
      sources: z.array(source).min(1).max(6),
    })
    .refine(
      (answer) => JSON.stringify(answer).length <= MOST_CHARACTERS,
      'The answer is far too long',
    ),
  z.object({ result: z.literal('cannot'), reason }),
]);

/** Somebody else's try to prove an explanation wrong. */
const check = z
  .object({
    holds: z.enum(['yes', 'no', 'unsure']),
    issues: z
      .array(
        z.object({
          type: z.enum([
            ...ISSUE_TYPES.filter((type) => type !== 'reading_level'),
            'copied',
            'advice',
          ]),
          quote: text(1000),
          reason: text(600),
        }),
      )
      .max(10)
      .default([]),
    looked_at: z
      .array(z.url({ protocol: /^https?$/ }).max(1000))
      .max(20)
      .default([]),
    /** Sources of the text that the agent could not open. */
    not_opened: z
      .array(z.url({ protocol: /^https?$/ }).max(1000))
      .max(20)
      .default([]),
    reason,
  })
  .refine(
    (answer) => answer.holds !== 'no' || answer.issues.length > 0,
    'If it does not hold, issues says what is wrong',
  )
  .refine(
    (answer) => answer.holds !== 'yes' || answer.looked_at.length > 0,
    'If it holds, list the pages that you compared it with in looked_at',
  );

const pages = z
  .array(z.url({ protocol: /^https?$/ }).max(1000))
  .max(20)
  .default([]);
/** A list of questions that could become a source, or the honest word that there is none. */
const list = z.discriminatedUnion('result', [
  z.object({
    result: z.literal('list'),
    name: text(200),
    source_url: sourceUrl,
    /** Words on the page which show that it lists questions. */
    quote,
    publisher: text(200),
    holds: z.enum(['open', 'settled', 'both']),
    entries: z.int().min(5, 'A list has at least 5 questions').max(10_000_000),
    examples: z.array(text(400)).min(2).max(3),
    /** What the page says about copying, or that it says nothing. */
    license: text(300),
    license_url: z
      .url({ protocol: /^https?$/ })
      .max(1000)
      .nullish(),
    updated: z
      .string()
      .regex(/^\d{4}(?:-\d{2}){0,2}$/, 'Write the date as 2026-12-14, 2026-12 or 2026')
      .nullish(),
    reason,
  }),
  z
    .object({ result: z.literal('none'), looked_at: pages, reason })
    .refine(({ looked_at }) => looked_at.length > 0, 'List the pages that you opened in looked_at'),
]);

/** Somebody else's look at such a list. */
const vet = z.object({
  holds: z.enum(['yes', 'no', 'unsure']),
  looked_at: pages.refine((all) => all.length > 0, 'List the pages that you opened'),
  reason,
});

/** One open question that a review names, in plain words, or the word that it has none for us. */
const passage = z.discriminatedUnion('result', [
  z.object({
    result: z.literal('question'),
    question: text(200)
      .endsWith('?', 'The question ends with a question mark')
      .refine((words) => words.split(/\s+/).length <= 25, 'The question has at most 25 words'),
    /** From the passages in the job, not from a page. */
    quote,
    topic: text(60),
    looked_at: pages.refine((all) => all.length > 0, 'List the pages that you opened'),
    reason,
  }),
  z.object({ result: z.literal('none'), reason }),
]);

export const ANSWERS = {
  claim,
  year,
  news,
  review,
  explain,
  check,
  source: list,
  vet,
  passage,
  weigh: vet,
};
export type AnswerKind = keyof typeof ANSWERS;

export type ClaimAnswer = z.infer<typeof claim>;
export type YearAnswer = z.infer<typeof year>;
export type NewsAnswer = z.infer<typeof news>;
export type ReviewAnswer = z.infer<typeof review>;
export type ExplainAnswer = z.infer<typeof explain>;
export type Draft = Extract<ExplainAnswer, { result: 'draft' }>;
export type DraftReview = z.infer<typeof check>;
export type ListAnswer = z.infer<typeof list>;
export type FoundList = Extract<ListAnswer, { result: 'list' }>;
export type ListReview = z.infer<typeof vet>;
export type PassageAnswer = z.infer<typeof passage>;
export type AskedQuestion = Extract<PassageAnswer, { result: 'question' }>;
export type Answer =
  | ClaimAnswer
  | YearAnswer
  | NewsAnswer
  | ReviewAnswer
  | ExplainAnswer
  | DraftReview
  | ListAnswer
  | ListReview
  | PassageAnswer;

/** The fields that go around every answer. */
export const envelopeSchema = z.object({
  job: z.string().max(200),
  model: z.string().trim().max(80).nullish(),
});

export type Read = { ok: true; answer: Answer } | { ok: false; problem: string };

export function readAnswer(kind: AnswerKind, value: unknown): Read {
  const read = ANSWERS[kind].safeParse(value);
  if (read.success) return { ok: true, answer: read.data };
  const [issue] = read.error.issues;
  const where = issue?.path.join('.');
  return { ok: false, problem: `${where ? `${where}: ` : ''}${issue?.message ?? 'Not readable'}` };
}

/** The page and words that a program can compare, if the answer has them. */
export function quoteOf(answer: Answer): { url: string; quote: string } | null {
  if (!('source_url' in answer) || !answer.source_url || !answer.quote) return null;
  return { url: answer.source_url, quote: answer.quote };
}
