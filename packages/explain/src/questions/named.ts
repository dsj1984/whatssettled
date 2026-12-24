import type { Dataset, Problem, StatementVersion } from '@whatssettled/core';
import { type ArticleReader, articleExcerpt } from '../article.ts';
import { wikipediaTitle } from '../references.ts';
import type { CurrentVersions } from '../versions.ts';
import { headOf, type ProblemNames } from './wording.ts';

/** Settled problems of which we hold a name and no wording. Wikipedia says what each one is. */

export const NAME_LISTS = [
  'thousand-theorems',
  'solved-conjectures',
  'solved-physics',
  'discarded-theories',
] as const;

export interface NamedProblem {
  readonly version: StatementVersion;
  /** The address of the article. */
  readonly article: string;
}

/** The article about an entry, or null when it has none of its own. */
function articleOf(
  version: StatementVersion,
  versions: CurrentVersions,
  listPage: string,
): string | null {
  const { article } =
    versions.recordVersions.get(version.source_record_version_id ?? '')?.fields_json ?? {};
  if (typeof article === 'string') {
    return `https://en.wikipedia.org/wiki/${encodeURIComponent(article.replaceAll(' ', '_'))}`;
  }
  const { url } = version.context_json;
  if (typeof url !== 'string' || url === listPage.split('#')[0]) return null;
  return wikipediaTitle(url) === null ? null : url;
}

export function namedByProblem(
  data: Pick<Dataset, 'statements' | 'positions'>,
  versions: CurrentVersions,
): Map<string, NamedProblem> {
  const statements = new Map(data.statements.map((row) => [row.id, row]));
  const found = new Map<string, NamedProblem>();
  for (const { source_id, statement_id, source_url } of data.positions) {
    const statement = statements.get(statement_id);
    if (statement?.lifecycle !== 'active' || !NAME_LISTS.some((id) => id === source_id)) continue;
    const version = versions.nameOnly(statement_id);
    const article = version && articleOf(version, versions, source_url);
    if (article) found.set(statement.problem_id, { version, article });
  }
  return found;
}

const ABOUT_ARTICLE = `We hold the name of this problem and no statement. Take the \
article below as the statement. The problem is what it gives under this name: a theorem \
or conjecture as it was stated, a theory as its supporters held it, or a puzzle. If the \
article is about something wider and does not say what the name stands for, the wording \
does not say enough. "Yes" must mean that the theorem, conjecture or theory holds, also \
where the article says that it turned out to be false. A puzzle may ask why or how. The \
article tells how things ended, and the question must not. Ask in your own words, not in \
those of the article.`;

/** What the model gets about such a problem. Null when its article does not exist. */
export async function describeNamed(
  problem: Problem,
  { article }: NamedProblem,
  names: ProblemNames,
  reader: ArticleReader,
): Promise<string | null> {
  const text = await reader.readArticle(article);
  if (text === null) return null;
  return [
    ...headOf(problem, names),
    ABOUT_ARTICLE,
    `<article>\n${articleExcerpt(text, problem.title)}\n</article>`,
  ].join('\n\n');
}
