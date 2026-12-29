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

export const ANSWERS = { claim, year, news, review };
export type AnswerKind = keyof typeof ANSWERS;

export type ClaimAnswer = z.infer<typeof claim>;
export type YearAnswer = z.infer<typeof year>;
export type NewsAnswer = z.infer<typeof news>;
export type ReviewAnswer = z.infer<typeof review>;
export type Answer = ClaimAnswer | YearAnswer | NewsAnswer | ReviewAnswer;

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
