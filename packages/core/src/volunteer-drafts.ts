import { z } from 'zod';
import { ID_PATTERNS } from './ids.ts';
import { citation, type Explanation, explanationBody } from './records.ts';

// Explanations that one volunteer's agent wrote and another agent passed. apps/my publishes them
// at /drafts.json, and `pnpm explain volunteers` takes them into the record. See ADR 0018.

export const volunteerDraftSchema = z.object({
  job: z.string().min(1),
  problem: z.string().regex(ID_PATTERNS.problem),
  based_on: z.array(z.string().regex(ID_PATTERNS.statementVersion)).min(1),
  /** Who made the AI that wrote it, such as `openai`. Never who the volunteer is. */
  company: z.string().regex(ID_PATTERNS.slug),
  decided_at: z.iso.datetime(),
  body: explanationBody,
  citations: z.array(citation).min(1),
});
export type VolunteerDraft = z.infer<typeof volunteerDraftSchema>;

export const volunteerDraftsFileSchema = z.object({
  license: z.string(),
  drafts: z.array(volunteerDraftSchema),
  /** The page to ask for next, or null after the last one. */
  next: z.int().nullable(),
});
export type VolunteerDraftsFile = z.infer<typeof volunteerDraftsFileSchema>;

/** Stored with each text. Raise the number when the instructions in apps/my change. */
export const VOLUNTEER_PROMPT_VERSION = 'volunteers-1';
/** Written under the added rules for health, so that these can be found again. */
export const VOLUNTEER_HEALTH_VERSION = 'volunteers-health-1';

/** Such a text cost us nothing, and no paid job continues or replaces it. */
export const isByVolunteer = ({ prompt_version }: Pick<Explanation, 'prompt_version'>): boolean =>
  prompt_version?.startsWith('volunteers-') ?? false;
