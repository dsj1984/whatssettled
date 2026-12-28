import { expect, it } from 'vitest';
import { daysOf, groupsOf } from '../scripts/ci/worker-requests.ts';

const now = Date.parse('2026-12-28T11:00:00Z');
const group = (date: string, scriptName: string, requests: number) => ({
  sum: { requests },
  dimensions: { date, scriptName },
});

it('adds up every Worker of the account for each day, and counts ours apart', () => {
  const days = daysOf(
    [
      group('2026-12-28', 'whatssettled', 10),
      group('2026-12-28', 'whatssettled-redirects', 1),
      group('2026-12-28', 'another-site', 5),
      group('2026-12-27', 'whatssettled', 7),
      group('2026-12-01', 'whatssettled', 99),
    ],
    now,
  );
  expect(days).toHaveLength(7);
  expect(days.at(-1)).toEqual({ date: '2026-12-28', all: 16, ours: 11 });
  expect(days.at(-2)).toEqual({ date: '2026-12-27', all: 7, ours: 7 });
  expect(days[0]).toEqual({ date: '2026-12-22', all: 0, ours: 0 });
});

it('does not take a refusal for a day without requests', () => {
  expect(() => groupsOf({ data: null, errors: [{ message: 'not authorized' }] })).toThrow(
    'not authorized',
  );
  expect(() => groupsOf({ data: { viewer: { accounts: [] } } })).toThrow('no account');
});
