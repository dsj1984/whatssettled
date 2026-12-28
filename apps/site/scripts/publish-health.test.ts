import { expect, it } from 'vitest';
import { emptyTally, type HealthDay } from '../src/admin/files.ts';
import { publishHealth } from './publish-health.ts';

const day = (date: string): HealthDay => ({
  date,
  tallies: { question: emptyTally(), finding: emptyTally(), entry: emptyTally() },
});

/** A bucket that answers a read with `status` and `stored`, and keeps what is written. */
function bucket(status: number, stored: HealthDay[] = []) {
  const written: HealthDay[][] = [];
  const request = (async (url: string, init: RequestInit = {}) => {
    expect(url).toContain('/whatssettled-downloads/objects/admin/page-health.json');
    if (init.method !== 'PUT') return new Response(JSON.stringify(stored), { status });
    written.push(JSON.parse(String(init.body)));
    return new Response('{}');
  }) as typeof fetch;
  return { written, account: { id: 'account', token: 'token', request, pause: 0 } };
}

it('starts the history, and then adds to it', async () => {
  const first = bucket(404);
  expect(await publishHealth(day('2026-12-28'), first.account)).toBe(1);
  const next = bucket(200, first.written[0]);
  expect(await publishHealth(day('2026-12-29'), next.account)).toBe(2);
  expect(next.written[0]?.map(({ date }) => date)).toEqual(['2026-12-28', '2026-12-29']);
});

it('never starts again because the history could not be read', async () => {
  const { written, account } = bucket(403);
  await expect(publishHealth(day('2026-12-29'), account)).rejects.toThrow('403');
  expect(written).toEqual([]);
});
