import { z } from 'zod';
import * as contract from './contract.ts';
import type { ListFiles, ProblemFile } from './stored.ts';

const lists = {
  problems: contract.problemItem,
  discrepancies: contract.discrepancyItem,
  changes: contract.changeItem,
  sources: contract.sourceItem,
} as const satisfies Record<keyof ListFiles, z.ZodType>;

function check(schema: z.ZodType, value: unknown, what: string): void {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(`${what} does not match the API schema:\n${z.prettifyError(result.error)}`);
  }
}

/** Stops the build when a stored answer is not what the OpenAPI document promises. */
export function checkApiFiles(files: ReadonlyMap<string, unknown>): void {
  for (const [name, schema] of Object.entries(lists)) {
    for (const item of files.get(`${name}.json`) as { id: string }[]) {
      check(schema, item, `${name} ${item.id}`);
    }
  }
  for (const [name, file] of files) {
    if (!name.startsWith('problems/')) continue;
    for (const [id, problem] of Object.entries(file as ProblemFile)) {
      check(contract.problemOut, problem, id);
    }
  }
}
