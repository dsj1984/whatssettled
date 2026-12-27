import { GitHubIssues } from '@whatssettled/adapter-kit';
import { KEY_CAP_USD, KEYS, type Key, RECENT_CAP_USD, type Round, weekStart } from './money.ts';

/** Someone looks for open issues with this label every day and asks the owner about them. */
const LABEL = 'spending-limit';

/** A limit in one period. The title is the same all through the period, so it is told once. */
export interface Limit {
  readonly title: string;
  readonly about: string;
}

export interface Notice extends Limit {
  readonly waiting: number;
  /** About what the waiting work would cost. */
  readonly usd: number;
}

function monthOf(now: Date): string {
  return now.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function limitOf(
  what: Round | Key | 'writing' | 'reading' | 'keys',
  now: Date,
  capUsd = 0,
): Limit {
  const reached = (name: string, about: string) => ({
    title: `Spending limit reached: ${name}`,
    about,
  });
  switch (what) {
    case 'writing':
      return reached(
        `daily writing, ${monthOf(now)}`,
        `Explanations and one-line questions may cost $${capUsd} a month. The limit is \`WRITING_CAP_USD\`.`,
      );
    case 'reading':
      return reached(
        `reading new papers, ${monthOf(now)}`,
        `Reading papers and judging new sources may cost $${capUsd} a month. The limit is \`READING_CAP_USD\`.`,
      );
    case 'recent':
      return reached(
        `new and newly settled problems, week of ${weekStart(now).toISOString().slice(0, 10)}`,
        `The weekly run may cost $${RECENT_CAP_USD} a week. The limit is \`RECENT_CAP_USD\`.`,
      );
    case 'keys':
      return reached(
        `both keys, ${monthOf(now)}`,
        `Each key may cost $${KEY_CAP_USD} a month. The limit is \`KEY_CAP_USD\`.`,
      );
    case 'extra':
    case 'usual':
      return reached(
        `${KEYS[what]}, ${monthOf(now)}`,
        `This key may cost $${KEY_CAP_USD} a month. The other key pays now. The limit is \`KEY_CAP_USD\`.`,
      );
    default:
      return reached(
        `one-time money for "${what}"`,
        'This sum was approved once. It is in `ROUNDS_USD`.',
      );
  }
}

export function refusalOf(key: Key, now: Date): Notice {
  return {
    title: `Key refused: ${KEYS[key]}, ${monthOf(now)}`,
    about:
      'The provider turned this key down, so the other key pays. Its credits may be used up, or the key may have expired.',
    waiting: 0,
    usd: 0,
  };
}

/** Opens one issue for each limit and period, even if the first one was closed since. */
export async function announce(
  notices: readonly Notice[],
  issues: Pick<GitHubIssues, 'exists' | 'create'>,
): Promise<void> {
  for (const { title, about, waiting, usd } of notices) {
    if (await issues.exists(title, LABEL)) continue;
    const work = `Waiting: ${waiting} ${waiting === 1 ? 'item' : 'items'}, which would cost about $${usd.toFixed(2)}.`;
    await issues.create(
      title,
      LABEL,
      [
        about,
        ...(waiting > 0 ? [work] : []),
        'The owner decides whether to raise it once or for good. The limits are in `packages/explain/src/money.ts` of the code repository, and `docs/scheduled-jobs.md` explains them.',
      ].join('\n\n'),
    );
  }
}

/** Does so from a scheduled job. Anywhere else, it only prints what an issue would say. */
export async function tellOwner(notices: readonly Notice[]): Promise<void> {
  for (const { title, waiting } of notices) console.log(`${title}. Waiting: ${waiting}.`);
  const { ALERTS_TOKEN: token, GITHUB_REPOSITORY: repository } = process.env;
  if (!token || !repository) return;
  await orWarn(
    'The owner was not told',
    announce(notices, new GitHubIssues({ repository, token })),
  );
}

/**
 * For messages to GitHub at the end of a job. What was read and paid for by then is worth more
 * than the message, and the next run sends it again.
 */
export async function orWarn(what: string, work: Promise<void>): Promise<void> {
  try {
    await work;
  } catch (error) {
    console.log(`::warning::${what}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
