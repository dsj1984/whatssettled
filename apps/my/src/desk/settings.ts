import { JOB_KINDS, type JobKind } from '@whatssettled/core/jobs';
import { CHECKED_KINDS, type JobSettings } from '@whatssettled/core/volunteers';
import { z } from 'zod';
import { companySchema } from './answers.ts';

// What the owner sets on /admin. What guards against cheating is not here but in the code: whose
// answers count, hidden tests, who may confirm their own, and the limits.

const kinds = z.array(z.enum(JOB_KINDS)).max(JOB_KINDS.length);

/** Kinds and companies are held back rather than let through, so that a new kind goes to all. */
export const settingsSchema = z.strictObject({
  off: kinds,
  order: z.partialRecord(z.enum(JOB_KINDS), z.enum(['first', 'last'])),
  withheld: z.partialRecord(companySchema, z.strictObject({ answers: kinds, checks: kinds })),
}) satisfies z.ZodType<JobSettings>;

/** Until the owner changes something. */
export const DEFAULTS: JobSettings = {
  off: [],
  order: {},
  withheld: {
    // Passed 10 of the first 11 explanations that it was to prove wrong, where the others passed
    // about half, and none of its own first 4 passed. What it passed until then stays.
    google: { answers: ['explain'], checks: [...CHECKED_KINDS] },
    // Muse passed all of 42 drafts of which Codex refused 15.
    meta: { answers: [], checks: [...CHECKED_KINDS] },
    // New here, and may check once we have seen how strict it is.
    xai: { answers: [], checks: [...CHECKED_KINDS] },
  },
};

/** What an AI of this company may get: new work, and the finds of others to check. */
export function letThrough({ off, withheld }: JobSettings, company: string) {
  const { answers = [], checks = [] } = withheld[company] ?? {};
  const isOn = (kind: JobKind) => !off.includes(kind);
  return {
    answers: JOB_KINDS.filter((kind) => isOn(kind) && !answers.includes(kind)),
    checks: CHECKED_KINDS.filter((kind) => isOn(kind) && !checks.includes(kind)),
  };
}
