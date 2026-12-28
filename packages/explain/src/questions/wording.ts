import {
  compareText,
  type Dataset,
  isOurWording,
  type Problem,
  type Statement,
  type StatementVersion,
} from '@whatssettled/core';
import { ABOUT_NOT, type MeaningOfNot, meaningOfNot, refutedIn } from '../negation.ts';
import { shorten } from '../pack.ts';
import { arxivId, type ReferenceReader } from '../references.ts';
import type { CurrentVersions } from '../versions.ts';

/** One line cannot cover more. The main statements come first. */
const MAX_STATEMENTS = 4;
const FILE_CHARS = 9_000;

export interface Wording {
  readonly statement: Statement;
  readonly version: StatementVersion;
  readonly not: MeaningOfNot | null;
}

/**
 * The main statements of every problem, and their parts, as far as we hold a text for them.
 * Those that we worded ourselves are left out unless `withOurs` is set.
 */
export function wordingsByProblem(
  data: Pick<Dataset, 'statements' | 'positions'>,
  versions: CurrentVersions,
  { withOurs = false } = {},
): Map<string, Wording[]> {
  const refuted = refutedIn(data);
  const found = new Map<string, Wording[]>();
  for (const statement of data.statements) {
    if (statement.lifecycle !== 'active') continue;
    if (statement.role !== 'main' && statement.role !== 'part') continue;
    const version = versions.of(statement.id) ?? versions.inWords(statement.id);
    // The title of a paper does not say what was tested, and we do not guess.
    if (!version || version.context_json.basis === 'title') continue;
    // Such a sentence is plain already, and thousands of them would use up the budget.
    if (!withOurs && isOurWording(version.context_json)) continue;
    const not = meaningOfNot(statement, version, refuted);
    const list = found.get(statement.problem_id);
    if (list) list.push({ statement, version, not });
    else found.set(statement.problem_id, [{ statement, version, not }]);
  }
  const place = ({ statement }: Wording) => (statement.role === 'main' ? 0 : 1);
  for (const [id, list] of found) {
    list.sort(
      (a, b) =>
        place(a) - place(b) ||
        a.statement.sort - b.statement.sort ||
        compareText(a.statement.id, b.statement.id),
    );
    found.set(id, list.slice(0, MAX_STATEMENTS));
  }
  return found;
}

export function textOf({ statement, version, not }: Wording): string {
  const { variables } = version.context_json;
  return [
    `${statement.label} (${statement.role})`,
    ...(Array.isArray(variables) ? variables.map((line) => `variable ${line}`) : []),
    `${version.lean_name ?? ''} ${version.body ?? ''}`.trim(),
    ...(not ? [ABOUT_NOT[not]] : []),
  ].join('\n');
}

/** A long file is cut to what surrounds the statement. The license on top says nothing. */
export function excerpt(file: string, line: number, limit = FILE_CHARS): string {
  const start = /^\s*\/-\s*Copyright[\s\S]*?-\/\s*/.exec(file)?.[0].length ?? 0;
  if (file.length - start <= limit) return file.slice(start);
  const statementAt = file.split('\n').slice(0, line).join('\n').length;
  const from = Math.max(start, statementAt - Math.floor(limit * 0.7));
  const cut = from > start ? '[The beginning is left out.]\n' : '';
  return cut + shorten(file.slice(from), limit);
}

export interface ProblemNames {
  readonly aliases: readonly string[];
  readonly fields: readonly string[];
}

export function headOf(problem: Problem, names: ProblemNames): string[] {
  return [
    `Problem: ${problem.title}`,
    ...(names.aliases.length > 0 ? [`Also called: ${names.aliases.join('; ')}`] : []),
    `Field: ${names.fields.join(', ') || 'not known'}`,
  ];
}

const ABOUT_ABSTRACT = `The statement is what the abstract below says is open. It can be one \
sentence that makes no sense alone, so the abstract tells you what it is about. Ask about \
that open problem, and not about what the paper proves. If the abstract only names a \
conjecture or an open question and never says what it is, the wording does not say enough.`;

/** Everything the model gets about one problem. Read once, and never stored. */
export async function describeProblem(
  problem: Problem,
  wordings: readonly Wording[],
  names: ProblemNames,
  reader: Pick<ReferenceReader, 'readSourceFile'> & Partial<Pick<ReferenceReader, 'read'>>,
): Promise<string> {
  const main = wordings[0]?.version;
  const { url, commit, line } = main?.context_json ?? ({} as StatementVersion['context_json']);
  // The file holds the definitions, without which a line of Lean says little.
  const file =
    main?.kind === 'formal' && typeof url === 'string'
      ? await reader.readSourceFile(url, typeof commit === 'string' ? commit : null)
      : null;
  const paper =
    main?.kind === 'natural' && typeof url === 'string' && arxivId(url) !== null
      ? await reader.read?.(url)
      : null;
  return [
    ...headOf(problem, names),
    `<statements>\n${wordings.map(textOf).join('\n\n')}\n</statements>`,
    ...(file ? [`<file>\n${excerpt(file, typeof line === 'number' ? line : 0)}\n</file>`] : []),
    ...(paper ? [ABOUT_ABSTRACT, `<abstract>\n${paper.text}\n</abstract>`] : []),
  ].join('\n\n');
}
