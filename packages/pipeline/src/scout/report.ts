import type { GitHubIssues } from '@whatssettled/adapter-kit';
import { isWorthAdding, scoreOf } from './judge.ts';
import type { JudgedCandidate } from './state.ts';

const LABEL = 'new-source';
const MAX_PROPOSED = 5;

/** The text comes from a stranger by way of a model, so it must not become a link or a mention. */
function plain(text: string): string {
  return text
    .replace(/[^\p{L}\p{N} .,;:()'’%+–-]/gu, ' ')
    .replace(/\.(?=\p{L})/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 250);
}

/** The best candidates, best first. */
export function proposals(judged: readonly JudgedCandidate[]): JudgedCandidate[] {
  const score = ({ judgement }: JudgedCandidate) => (judgement ? scoreOf(judgement) : 0);
  return judged
    .filter(({ judgement }) => judgement && isWorthAdding(judgement))
    .sort((a, b) => score(b) - score(a) || b.links - a.links || b.stars - a.stars)
    .slice(0, MAX_PROPOSED);
}

export function proposalText(candidates: readonly JudgedCandidate[], seen: number): string {
  const rows = candidates.map(({ repository, judgement, license, changed_on, links }) => {
    if (!judgement) return '';
    const missing = [
      judgement.stable_ids ? '' : 'stable IDs',
      judgement.status_words ? '' : 'status words',
      judgement.machine_format ? '' : 'a machine format',
      judgement.independent ? '' : 'independence from our sources',
    ].filter(Boolean);
    return `| [${repository}](https://github.com/${repository}) | ${plain(judgement.summary)} | ${scoreOf(judgement)} of 10${missing.length > 0 ? `. Lacks ${missing.join(', ')}` : ''} | ${license ?? 'None stated'} | ${changed_on} | ${links} |`;
  });
  return [
    `The monthly search looked at ${seen} repositories it had not seen before. These could become sources. Nothing has been added, and nobody has been contacted.`,
    [
      '| Repository | What it holds | Score | License | Last change | Links from our records |',
      '| --- | --- | --- | --- | --- | --- |',
      ...rows,
    ].join('\n'),
    'A model filled in the scores from the README and the file names, so check them, the terms and the license before adding one. The steps are in [Add a source](https://github.com/dsj1984/whatssettled/blob/main/docs/runbooks/add-a-source.md). This needs no answer: next month’s list replaces it.',
  ].join('\n\n');
}

/** Puts what is new into one issue, and closes the one of last time. */
export async function propose(
  judged: JudgedCandidate[],
  now: Date,
  issues: Pick<GitHubIssues, 'open' | 'create' | 'close'>,
): Promise<number> {
  const fresh = judged.filter((each) => !each.reported);
  const best = proposals(fresh);
  if (best.length > 0) {
    const month = now.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const earlier = await issues.open(LABEL);
    await issues.create(`Sources worth adding, ${month}`, LABEL, proposalText(best, fresh.length));
    for (const { number } of earlier) await issues.close(number);
  }
  for (const each of fresh) each.reported = true;
  return best.length;
}
