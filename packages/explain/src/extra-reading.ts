import { readFile } from 'node:fs/promises';
import { type Dataset, normalizeAlias } from '@whatssettled/core';
import { parse } from 'yaml';
import { z } from 'zod';
import { isReadable } from './references.ts';

/** Problems by name, each with what to read about it. */
const fileSchema = z.array(
  z.strictObject({
    problem: z.string().min(1),
    read: z
      .array(z.url().refine(isReadable, { error: 'Only Wikipedia articles and arXiv papers' }))
      .min(1),
  }),
);
export type ExtraReadingFile = z.infer<typeof fileSchema>;

export async function readExtraReading(path: string): Promise<ExtraReadingFile> {
  return fileSchema.parse(parse(await readFile(path, 'utf8')));
}

export type NamedData = Pick<Dataset, 'problems' | 'aliases' | 'statements' | 'statement_versions'>;

/**
 * Finds a problem by its Lean name, title or alias. The files kept by hand use those,
 * because a problem's number is not known in advance.
 */
export class ProblemNames {
  readonly #ids = new Map<string, Set<string>>();

  constructor(data: NamedData) {
    const active = new Set(
      data.problems.filter((row) => row.lifecycle === 'active').map((row) => row.id),
    );
    const add = (norm: string, id: string) => {
      if (active.has(id)) this.#ids.set(norm, (this.#ids.get(norm) ?? new Set()).add(id));
    };
    for (const problem of data.problems) add(normalizeAlias(problem.title), problem.id);
    for (const alias of data.aliases) add(alias.norm, alias.problem_id);
    const problemOf = new Map(data.statements.map((row) => [row.id, row.problem_id]));
    for (const { lean_name, statement_id } of data.statement_versions) {
      const id = problemOf.get(statement_id);
      if (lean_name && id) add(normalizeAlias(lean_name), id);
    }
  }

  /** Null for a name that fits no problem, or more than one. */
  find(name: string): string | null {
    const [id, ...others] = this.#ids.get(normalizeAlias(name)) ?? [];
    return id === undefined || others.length > 0 ? null : id;
  }
}

/** Links chosen by hand. */
export class ExtraReading {
  readonly #byProblem = new Map<string, readonly string[]>();
  /** Names that fit no problem, or more than one. */
  readonly unmatched: readonly string[];

  constructor(
    file: ExtraReadingFile,
    data: NamedData,
    /** Links found by a rule. What was chosen by hand goes first. */
    found: readonly { readonly problem_id: string; readonly links: readonly string[] }[] = [],
  ) {
    for (const { problem_id, links } of found) this.#byProblem.set(problem_id, links);
    const names = new ProblemNames(data);
    const unmatched: string[] = [];
    for (const { problem, read } of file) {
      const id = names.find(problem);
      if (id === null) unmatched.push(problem);
      else this.#byProblem.set(id, read);
    }
    this.unmatched = unmatched;
  }

  linksFor(problemId: string): readonly string[] {
    return this.#byProblem.get(problemId) ?? [];
  }
}
