import { z } from 'zod';
import * as contract from './contract.ts';
import type { LongLists, ShortLists } from './stored.ts';

const rows = {
  problems: contract.problemItem,
  discrepancies: contract.discrepancyItem,
  changes: contract.changeItem,
  sources: contract.sourceItem,
  domains: contract.domainItem,
  fields: contract.fieldItem,
} as const satisfies Record<keyof (LongLists & ShortLists), z.ZodType>;

function check(schema: z.ZodType, value: { id: string }, what: string): void {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(
      `${what} ${value.id} does not match the API schema:\n${z.prettifyError(result.error)}`,
    );
  }
}

// These stop the build when a stored answer is not what the OpenAPI document promises.

export function checkRow(list: keyof typeof rows, row: { id: string }): void {
  check(rows[list], row, list);
}

export function checkProblem(problem: { id: string }): void {
  check(contract.problemOut, problem, 'problem');
}
