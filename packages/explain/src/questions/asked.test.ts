import { expect, it } from 'vitest';
import { ReferenceUnavailable } from '../references.ts';
import { createAskedReader } from './asked.ts';

it('reads a hundred questions at a time, as plain text', async () => {
  const ids = Array.from({ length: 150 }, (_, index) => String(index + 1));
  const asked: string[] = [];
  const reader = createAskedReader(
    {
      get: async (url) => {
        asked.push(url);
        const items = [{ question_id: 120, body: '<p>Is $a &lt; b$?</p>\n' }];
        return { body: JSON.stringify({ items }) } as never;
      },
    },
    ids,
  );
  expect(await reader.readAsked('120')).toBe('Is $a < b$?');
  // On the same page, but the site no longer has it.
  expect(await reader.readAsked('121')).toBeNull();
  expect(await reader.readAsked('999')).toBeNull();
  expect(asked).toHaveLength(1);
  expect(asked[0]).toContain('/questions/101;102;');
});

it('waits when the site does not answer', async () => {
  const get = async () => {
    throw new Error('busy');
  };
  await expect(createAskedReader({ get }, ['1']).readAsked('1')).rejects.toThrow(
    ReferenceUnavailable,
  );
});
