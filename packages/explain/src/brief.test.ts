import { HttpError } from '@whatssettled/adapter-kit';
import { expect, it } from 'vitest';
import { briefIn, createBriefReader } from './brief.ts';
import { copiedFrom } from './copied.ts';
import { ReferenceUnavailable } from './references.ts';

const PAGE = `PHYSICS PROBLEM two-electrons
Status: Open.

THE PROBLEM
Determine $Z_c$.

QUANTITY TO COMPUTE
$Z_c$, dimensionless.

WHY IT IS OPEN
Lower bounds are hard.

VERIFICATION CONTRACT: certified
A program.

HOW TO WORK (the same as elsewhere)
Take a lease.
`;

it('keeps the question and its background, and no rules for sending in an answer', () => {
  expect(briefIn(PAGE)).toBe(
    'THE PROBLEM\nDetermine $Z_c$.\n\nQUANTITY TO COMPUTE\n$Z_c$, dimensionless.\n\nWHY IT IS OPEN\nLower bounds are hard.',
  );
  expect(briefIn('Not found')).toBeNull();
});

it('waits when a page does not say what it asks', async () => {
  const reader = createBriefReader({ get: async () => ({ body: 'Not found' }) as never });
  await expect(reader.readBrief('https://x.example')).rejects.toThrow(ReferenceUnavailable);
});

it('adds the statement in Lean when there is one', async () => {
  const reader = (lean: () => string) =>
    createBriefReader({
      get: async (url: string) => ({ body: url.endsWith('.lean') ? lean() : PAGE }) as never,
    }).readBrief('https://lefttosolve.com/physics/p/two-electrons');
  expect(await reader(() => 'theorem main : True')).toMatch(/IN LEAN\ntheorem main : True$/);
  const missing = () => {
    throw new HttpError(404, 'https://x.example');
  };
  expect(await reader(missing)).toMatch(/Lower bounds are hard\.$/);
});

it('finds a long run of the same words, whatever the formulas between them', () => {
  const source =
    'A graph is regular when every vertex has the same number $k$ of neighbors, and its girth is the length of a shortest cycle.';
  const copy =
    'Here every vertex has the same number $d$ of neighbors, and its girth is the length of a cycle.';
  expect(copiedFrom(source, copy)).toContain('every vertex has the same number of neighbors');
  expect(copiedFrom(source, 'The girth is the length of a shortest cycle.')).toBeNull();
});
