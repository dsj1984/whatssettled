import { expect, it } from 'vitest';
import { rank } from './searching.ts';

it('reads a few words of a very long search, because each takes memory in the Worker', async () => {
  const read = new Set<string>();
  const reader = {
    total: 2,
    titles: async () => new Uint8Array(2),
    withWord: async (word: string) => {
      read.add(word);
      return Float32Array.of(1, 0);
    },
  };
  const query = Array.from({ length: 200 }, (_, i) => `zz${i}`).join(' ');
  const { rows } = await rank(query, reader);
  expect([...rows]).toEqual([0]);
  expect(read).toContain('zz0');
  expect(read.size).toBeLessThan(40);
});
