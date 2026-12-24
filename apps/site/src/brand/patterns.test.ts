import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { drawPatterns } from './patterns.ts';

it.each([...drawPatterns()])('has an up-to-date %s, from `pnpm run icons`', async (name, drawn) => {
  const file = await readFile(new URL(`../styles/patterns/${name}`, import.meta.url), 'utf8');
  expect(file).toBe(drawn);
});
