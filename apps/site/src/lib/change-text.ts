import type { Assertion, Change, Position } from '@whatssettled/core';
import { must, type SiteIndex } from './dataset.ts';
import { POSITION_WORDS } from './disagreements.ts';
import { newsBehind } from './movement.ts';
import type { FoundPaper } from './papers.ts';
import { resultWord } from './sentences.ts';
import { actorName, partyOf } from './status.ts';
import { joinList } from './text.ts';

/** A paper that came out longer before we found it is not called new. */
const NEW_FOR = 60 * 24 * 60 * 60 * 1000;
const MOST_AUTHORS = 2;

/** What somebody did about a claimed proof. `%` stands for "proof" or "disproof". */
const DEEDS: Record<string, string> = {
  'claimed:withdrawn': 'withdrew a claimed %',
  'formalized:full_proof': 'published a % that a computer can check',
  'machine_checked:passed': 'reported that a claimed % passed a computer check',
  'machine_checked:partial': 'reported that part of a claimed % passed a computer check',
  'machine_checked:failed': 'reported that a claimed % failed a computer check',
  'replicated:passed': 're-ran the check of a claimed %, and it passed',
  'replicated:partial': 're-ran the check of a claimed %, and it passed in part',
  'replicated:failed': 're-ran the check of a claimed %, and it failed',
  'human_reviewed:no_issue_found': 'read a claimed % and found no issue',
  'human_reviewed:issue_found': 'read a claimed % and found an issue',
  'community_accepted:accepted': 'accepted a claimed %',
  'community_accepted:contested': 'contested a claimed %',
  'refuted:disputed': 'disputed a claimed %',
  'refuted:refuted': 'reported that a claimed % is wrong',
};

/** The kind of answer, only where the title itself names it. Nobody has checked it. */
export function answerIn(title: string): string {
  if (/\b(no|without)\b/i.test(title)) return 'an answer';
  if (/\bcounter-?examples?\b/i.test(title)) return 'a counterexample';
  if (/\b(disproof|disproving|disproves?)\b/i.test(title)) return 'a disproof';
  if (/\bproofs?\b/i.test(title)) return 'a proof';
  return 'an answer';
}

function byPaper(index: SiteIndex, { paper }: FoundPaper, at: string): string {
  const fresh = Date.parse(at) - Date.parse(paper.version_date) <= NEW_FOR;
  const source = must(index.sources, paper.source_id).name;
  // A post often reports what somebody else has proved, and its title covers more than that.
  if (paper.kind === 'post') return `${source} reported an answer in a ${fresh ? 'new ' : ''}post.`;
  const { authors_json: authors, title } = paper;
  const who =
    authors.length > MOST_AUTHORS
      ? `${authors[0]} and ${authors.length - 1} others`
      : joinList(authors);
  const where = `${fresh ? 'a new' : 'an'} ${source} paper`;
  return `${who || 'Somebody'} claimed ${answerIn(title)} in ${where}.`;
}

function byAnswer(index: SiteIndex, old: Position, now: Position): string {
  const source = must(index.sources, now.source_id).name;
  if (now.value === 'claimed') return `${source} now notes a claimed answer.`;
  const word = ({ value }: Position) => POSITION_WORDS[value] ?? value.replaceAll('_', ' ');
  return `${source} changed its answer from “${word(old)}” to “${word(now)}”.`;
}

function byEvent(index: SiteIndex, event: Assertion, statementId: string): string | null {
  const noun = event.claim_id ? resultWord(index, event.claim_id, statementId) : 'proof';
  if (event.dimension === 'claimed' && event.value === 'asserted') {
    const who = event.claim_id && partyOf(index, event.claim_id)?.names;
    return who ? `${who} claimed a ${noun}.` : `A ${noun} was claimed.`;
  }
  const deed = DEEDS[`${event.dimension}:${event.value}`];
  return deed ? `${actorName(index, event.actor_id)} ${deed.replaceAll('%', noun)}.` : null;
}

/** What happened, for the lists of changes: who did what, and never whether they are right. */
export function whatHappened(index: SiteIndex, change: Change): string {
  if (change.kind !== 'headline') return change.after_text;
  const news = newsBehind(index, change);
  const text =
    (news?.kind === 'paper' && news.found && byPaper(index, news.found, change.at)) ||
    (news?.kind === 'answer' && byAnswer(index, news.old, news.now)) ||
    (news?.kind === 'event' && byEvent(index, news.event, change.statement_id));
  return text || change.after_text;
}
