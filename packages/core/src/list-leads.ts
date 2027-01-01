import { z } from 'zod';

// Papers that may hold a list of questions, found by following the references of the papers that
// our sources rest on. `pnpm leads` writes state/list-leads.json in the data repository, and the
// site's build makes a job of each for volunteers' agents. Nothing here is on a page.

export const listLeadSchema = z.strictObject({
  /** The number of the paper in OpenAlex, such as `W2100000000`. */
  id: z.string().regex(/^W\d+$/),
  title: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  year: z.int().nullable(),
  /** SPDX. Only papers that may be copied are kept. */
  license: z.string().min(1),
  /** Whole fields of ours, such as `mathematics`. */
  fields: z.array(z.string()),
  /** `cited` by papers of ours, or newer and `citing` them. */
  found: z.enum(['cited', 'citing']),
});
export type ListLead = z.infer<typeof listLeadSchema>;

export const listLeadsSchema = z.strictObject({
  /** When the last round through all our papers ended. */
  searched_at: z.iso.datetime().nullable(),
  /** The paper that a round got to. Null between two rounds. */
  after: z.string().nullable(),
  /** The most promising first. */
  leads: z.array(listLeadSchema),
});
export type ListLeads = z.infer<typeof listLeadsSchema>;
