import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { z } from 'zod';
import { type NamedData, ProblemNames } from './extra-reading.ts';

const fileSchema = z.array(z.string().min(1));

/** Well-known problems chosen by hand, best known first, each under a name we may hold. */
export async function readWellKnown(path: string): Promise<string[]> {
  return fileSchema.parse(parse(await readFile(path, 'utf8')));
}

export interface WellKnown {
  /** Problem ids, best known first. */
  readonly ids: readonly string[];
  /** Names that fit no problem, or more than one. */
  readonly unmatched: readonly string[];
}

export function findWellKnown(names: readonly string[], data: NamedData): WellKnown {
  const known = new ProblemNames(data);
  const found = names.map((name) => ({ name, id: known.find(name) }));
  return {
    ids: [...new Set(found.flatMap(({ id }) => id ?? []))],
    unmatched: found.filter(({ id }) => id === null).map(({ name }) => name),
  };
}
