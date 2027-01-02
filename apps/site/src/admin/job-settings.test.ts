import { CHECKED_KINDS, type JobSettings } from '@whatssettled/core/volunteers';
import { expect, it } from 'vitest';
import { getsOf, nowOf, readyOf, withOrder, withPart, withSwitch } from './job-settings.ts';

const none: JobSettings = { off: [], order: {}, withheld: {} };

it('says what an AI does not get', () => {
  expect(getsOf(none, 'openai')).toBe('Everything');
  const checks = [...CHECKED_KINDS];
  expect(getsOf({ ...none, withheld: { meta: { answers: [], checks } } }, 'meta')).toBe(
    'No checks',
  );
  const google = { answers: ['explain' as const], checks: ['source' as const] };
  expect(getsOf({ ...none, withheld: { google } }, 'google')).toBe(
    'No explanations; no checks of sources',
  );
});

it('changes one setting and leaves the rest', () => {
  const off = withSwitch({ ...none, off: ['news'] }, 'year', false);
  expect(off.off).toEqual(['news', 'year']);
  expect(withSwitch(off, 'year', true).off).toEqual(['news']);
  const first = withOrder(none, 'claim', 'first');
  expect(first.order).toEqual({ claim: 'first' });
  expect(withOrder(first, 'claim', '').order).toEqual({});
  const held = withPart(none, 'xai', 'checks', 'source', false);
  expect(held.withheld).toEqual({ xai: { answers: [], checks: ['source'] } });
  expect(withPart(held, 'xai', 'checks', 'source', true).withheld.xai?.checks).toEqual([]);
});

it('says what an AI does now, and what waits for it', () => {
  const work = {
    company: 'anthropic',
    now: [
      { kind: 'source' as const, is_check: true, n: 6 },
      { kind: 'explain' as const, is_check: true, n: 1 },
      { kind: 'news' as const, is_check: false, n: 1 },
    ],
    answers: 0,
    last_at: null,
    ready: { first: 1, checks: 1200 },
  };
  expect(nowOf(work)).toBe('Checking 6 sources and 1 explanation. Answering 1 news');
  expect(readyOf(work)).toBe('1,200 checks, 1 first answer');
});
