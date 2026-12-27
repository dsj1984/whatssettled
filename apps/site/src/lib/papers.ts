import type { Paper, PaperProblem } from '@whatssettled/core';
import type { SiteIndex } from './dataset.ts';
import { formatDate, joinList } from './text.ts';

export interface PaperLine {
  title: string;
  url: string;
  by: string;
  date: string;
  /** What an automatic reader took from it, in our words. */
  says: string;
  /** The authors' own words. */
  quote: string | null;
}

export interface FoundPaper {
  readonly paper: Paper;
  readonly link: PaperProblem;
}

const SAYS: Record<Paper['kind'], Record<NonNullable<PaperProblem['says']>, string>> = {
  paper: {
    settles: 'Says it settles',
    partial: 'Says it makes progress on this',
    about: 'Studies this question',
    mentions: 'Mentions this problem',
  },
  // A post often reports what somebody else has proved.
  post: {
    settles: 'Reports a proof or a disproof of',
    partial: 'Reports progress on this',
    about: 'Discusses this question',
    mentions: 'Mentions this problem',
  },
};
const ORDER = ['settles', 'partial', 'about', null, 'mentions'];
const MOST_AUTHORS = 4;

/** One paper has several addresses on arXiv, and one for each version. */
function addressOf(url: string): string {
  return /arxiv\.org\/(?:abs|pdf|html)\/(\d{4}\.\d{4,5})/.exec(url)?.[1] ?? url;
}

/** Papers and posts found for a problem, except those that a claim on the page already rests on. */
export function papersOf(index: SiteIndex, problemId: string): FoundPaper[] {
  const found = index.papersByProblem.get(problemId);
  if (!found) return [];
  const claims = (index.statementsByProblem.get(problemId) ?? []).flatMap((statement) =>
    (index.claimLinksByStatement.get(statement.id) ?? []).map((link) => link.claim_id),
  );
  const shown = new Set(
    claims.flatMap((id) => [
      addressOf(index.claims.get(id)?.source_url ?? ''),
      ...(index.evidenceByClaim.get(id) ?? []).map((row) => addressOf(row.url)),
    ]),
  );
  return found
    .filter(({ paper }) => !shown.has(addressOf(paper.url)))
    .toSorted(
      (a, b) =>
        Number(a.paper.withdrawn) - Number(b.paper.withdrawn) ||
        ORDER.indexOf(a.link.says) - ORDER.indexOf(b.link.says) ||
        b.paper.version_date.localeCompare(a.paper.version_date) ||
        a.paper.id.localeCompare(b.paper.id),
    );
}

function saysOf(index: SiteIndex, { paper, link }: FoundPaper): string {
  if (paper.withdrawn) return 'Withdrawn by its authors';
  if (link.says === null) {
    return `Gives the ${link.match_rule} of this problem. Not read yet`;
  }
  const labels = link.statement_ids_json.flatMap((id) => index.statements.get(id)?.label ?? []);
  const several = (index.statementsByProblem.get(link.problem_id) ?? []).length > 1;
  const what = several && labels.length > 0 ? joinList(labels.map((l) => `“${l}”`)) : 'this';
  const words = SAYS[paper.kind];
  const says = link.says === 'settles' ? `${words.settles} ${what}` : words[link.says];
  return link.conditional ? `${says}, if something else unproved is true` : says;
}

export function paperLine(index: SiteIndex, found: FoundPaper): PaperLine {
  const { title, url, authors_json: authors, version_date } = found.paper;
  return {
    title,
    url,
    by:
      authors.length > MOST_AUTHORS
        ? `${authors.slice(0, MOST_AUTHORS - 1).join(', ')} and others`
        : joinList(authors),
    date: formatDate(version_date),
    says: saysOf(index, found),
    quote: found.paper.withdrawn ? null : found.link.quote,
  };
}
