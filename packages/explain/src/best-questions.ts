import { readFile } from 'node:fs/promises';
import type { Dataset } from '@whatssettled/core';
import { parse } from 'yaml';
import { z } from 'zod';
import { isReadable } from './references.ts';
import { type BestQuestions, isExactVersion } from './select.ts';
import type { ExplainState } from './state.ts';

/** Most wanted first. By number, because the titles of many of these fit more than one problem. */
const fileSchema = z.array(
  z.strictObject({
    id: z.string().regex(/^P\d+$/),
    /** Its page only names the question or has it as code, so the text states it in full. */
    exact: z.boolean().default(false),
    /** Besides what its source names. */
    read: z
      .array(z.url().refine(isReadable, { error: 'Only Wikipedia articles and arXiv papers' }))
      .default([]),
  }),
);
export type BestQuestionsFile = z.infer<typeof fileSchema>;

export async function readBestQuestions(path: string): Promise<BestQuestionsFile> {
  return fileSchema.parse(parse(await readFile(path, 'utf8')));
}

/** `wanted` is how many to start on, or their ids with commas between. */
export function pickBest(
  file: BestQuestionsFile,
  wanted: string,
  data: Pick<Dataset, 'explanations'>,
  state: Pick<ExplainState, 'items' | 'dropped'>,
): BestQuestions {
  const all = new Set(file.map(({ id }) => id));
  const exact = new Set(file.filter((each) => each.exact).map(({ id }) => id));
  if (/^\d+$/.test(wanted)) {
    // One that failed before these prompts existed gets another chance with them.
    const failed = state.dropped.filter(
      ({ problem_id, prompt_version }) => !exact.has(problem_id) || isExactVersion(prompt_version),
    );
    const done = new Set(
      [...data.explanations, ...state.items, ...failed].map((row) => row.problem_id),
    );
    const next = [...all].filter((id) => !done.has(id)).slice(0, Number(wanted));
    return { all, exact, start: new Set(next) };
  }
  const start = wanted.split(',').map((id) => id.trim());
  const unknown = start.filter((id) => !all.has(id));
  if (unknown.length > 0) throw new Error(`Not on the list: ${unknown.join(', ')}`);
  return { all, exact, start: new Set(start) };
}
