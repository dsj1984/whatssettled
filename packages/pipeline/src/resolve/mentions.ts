import { normalizeAlias, type Row } from '@whatssettled/core';
import { Matcher } from '../discover/match.ts';
import type { Entry } from './entries.ts';

/** Lean files are named after what they formalize, such as `Arxiv.2605.02731.dean_conjecture`. */
const FORMALIZED = /^(arxiv\.|mathoverflow\.?)(\d+(?:\.\d+)?)\./i;

/** The names of a problem that has a page. */
export interface Named {
  readonly id: string;
  readonly title: string;
  readonly aliases: readonly Pick<Row<'aliases'>, 'alias' | 'kind'>[];
}

/**
 * Tells whether a question that few people know is about a problem that has a page: a Lean
 * file formalizes it, or its title or wording has the name of the problem. A name can also
 * be there for another reason. Then a small page is missing, which does less harm than a
 * second page for a famous problem.
 */
export function mentionsAny(problems: readonly Named[]): (entry: Entry) => boolean {
  const names = new Set<string>();
  const formalized = new Set<string>();
  for (const { title, aliases } of problems) {
    names.add(normalizeAlias(title));
    for (const { alias, kind } of aliases) {
      if (kind === 'name') names.add(normalizeAlias(alias));
      const [, from = '', number] = kind === 'lean_name' ? (FORMALIZED.exec(alias) ?? []) : [];
      if (number)
        formalized.add(`${/^a/i.test(from) ? 'arxiv-problem' : 'mathoverflow'}:${number}`);
    }
  }
  const matcher = new Matcher({
    problems: problems.map(({ id, title }) => ({ id, title, lifecycle: 'active' })),
    aliases: problems.flatMap(({ id, aliases }) =>
      aliases.map(({ alias, kind }) => ({
        problem_id: id,
        alias,
        norm: normalizeAlias(alias),
        kind,
      })),
    ),
    fields: [],
    problem_fields: [],
  });
  return ({ facts: { page, statements } }) => {
    if (!page) return false;
    const wording = statements[0]?.body ?? '';
    return (
      formalized.has(page.key) ||
      names.has(normalizeAlias(page.title)) ||
      matcher.match({ title: page.title, abstract: wording, comments: '' }).length > 0
    );
  };
}
