import { expect, it } from 'vitest';
import { statementIn } from '../brief.ts';
import { ReferenceUnavailable } from '../references.ts';
import { createPosedReader } from './posed.ts';

const PAGE = `COMPUTER-SCIENCE PROBLEM mix
STATUS: Open.

STATEMENT
---------
Is MIX an indexed language?

**Task.** Prove it.

KNOWN TODAY
-----------
Nothing.
`;

it('takes the statement and nothing that is known about it', async () => {
  const asked: string[] = [];
  const get = async (url: string) => {
    asked.push(url);
    return { body: PAGE } as never;
  };
  const text = await createPosedReader({ get }).readPosed('https://lefttosolve.com/cs/p/mix');
  expect(text).toBe('Is MIX an indexed language?\n\n**Task.** Prove it.');
  expect(asked).toEqual(['https://lefttosolve.com/cs/p/mix/agent.txt']);
});

it('takes a statement at the end of the page, and none from a page without one', () => {
  expect(statementIn('STATEMENT\n---------\nIs it true?\n')).toBe('Is it true?');
  expect(statementIn('PHYSICS\n\nTHE PROBLEM\nIs it?\n\nWHY IT IS OPEN\nNobody knows.')).toBe(
    'Is it?',
  );
  expect(statementIn('Not found')).toBeNull();
});

it('waits when the site does not answer', async () => {
  const get = async () => {
    throw new Error('busy');
  };
  await expect(createPosedReader({ get }).readPosed('https://x.example')).rejects.toThrow(
    ReferenceUnavailable,
  );
});
