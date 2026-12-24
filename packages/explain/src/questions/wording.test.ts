import { expect, it } from 'vitest';
import { excerpt } from './wording.ts';

const LICENSE = '/-\nCopyright 2025 The Authors.\n-/\n';

it('leaves out the license', () => {
  expect(excerpt(`${LICENSE}module`, 0)).toBe('module');
});

it('cuts a long file to what surrounds the statement', () => {
  const lines = Array.from({ length: 500 }, (_, i) => `line ${i + 1}.`);
  const text = excerpt(LICENSE + lines.join('\n'), 303, 1_000);
  expect(text).toContain('line 300.');
  expect(text).not.toContain('line 100.');
  expect(text.length).toBeLessThan(1_100);
});
