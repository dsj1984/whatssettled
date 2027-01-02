import { expect, it } from 'vitest';
import { reportAbout } from './frame.ts';

it('names the page in a report', () => {
  const page = 'https://my.whatssettled.com/jobs';
  expect(new URL(reportAbout(page)).searchParams.get('page')).toBe(page);
});
