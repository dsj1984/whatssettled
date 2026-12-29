import { z } from 'zod';

// The texts of a proof belong to their authors, so we never publish them or keep them for long.
// Each is read from Left to Solve when somebody takes the job, and dropped when it is done.

const entrySchema = z.object({
  title: z.string(),
  /** Empty where the text may not be copied. Then `ref` leads to it. */
  statement: z.string(),
  lean: z.string().min(1),
  ref: z.string().nullish(),
  license: z.string().nullish(),
  solution: z.object({ polarity: z.enum(['proof', 'disproof']) }).nullish(),
});

/** Longer ones do not fit in a chat beside other jobs. */
const MOST = 24_000;

/** `closed`: nobody needs to check it any more, or nobody can. `later`: we could not read it. */
export type Statement = { text: string } | 'closed' | 'later';

export async function readStatement(
  fetcher: typeof fetch,
  origin: string,
  entry: string,
): Promise<Statement> {
  try {
    const response = await fetcher(`${origin}/api/problems/${encodeURIComponent(entry)}`, {
      signal: AbortSignal.timeout(10_000),
      headers: {
        'User-Agent': 'WhatsSettled/1.0 (+https://whatssettled.com/about)',
        Accept: 'application/json',
      },
    });
    if (response.status === 404 || response.status === 410) {
      await response.body?.cancel();
      return 'closed';
    }
    if (!response.ok) {
      await response.body?.cancel();
      return 'later';
    }
    const { statement, lean, ref, license, solution } = entrySchema.parse(await response.json());
    const address = ref && /^https?:/.test(ref) ? ref : null;
    const words = statement.trim() || (address && `Read it at ${address}`);
    // Settled there, and the credit is not written down yet.
    if (!solution) return 'later';
    if (!words || statement.length + lean.length > MOST) return 'closed';
    const proved =
      solution.polarity === 'proof'
        ? 'The proof shows that the Lean statement is TRUE.'
        : 'The proof shows that the Lean statement is FALSE.';
    return {
      text: [
        `The question, in words:\n${words}`,
        `The Lean statement:\n${lean.trim()}`,
        `What was proved: ${proved}`,
        `Texts from ${origin}/problem/${entry}${ref ? `, after ${ref}` : ''}${license ? ` (${license})` : ''}`,
      ].join('\n\n'),
    };
  } catch (error) {
    console.error(`Left to Solve: ${error instanceof Error ? error.name : 'unknown'}`);
    return 'later';
  }
}
