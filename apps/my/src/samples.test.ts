import { expect, it } from 'vitest';
import { memoryDesk, remote } from './desk/testing.ts';
import { readVerdicts, refreshSamples } from './samples.ts';

const row = (id: string, outcome: string, title = 'A "quoted" {title}') =>
  JSON.stringify({ problem_id: id, handle: 'x', title, step: false, outcome, variantOf: null });
const list = (...rows: string[]) => `{"count":9,"byOutcome":{"open":1},"solved":[${rows}]}`;
const rows = list(
  row('mo-1', 'open'),
  row('mo-2', 'misstated'),
  row('mo-2.R1', 'step'),
  row('mo-3', 'pending'),
  row('mo-4', 'open', 'Größe'),
  row('mo-4', 'misstated'),
);
/** In small pieces, which also cut letters of two bytes. */
const inPieces = (text: string, size: number) => {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let at = 0; at < bytes.length; at += size)
        controller.enqueue(bytes.slice(at, at + size));
      controller.close();
    },
  });
};

it.each([1, 7, 64, 10_000])('reads verdicts from pieces of %i bytes', async (size) => {
  expect([...(await readVerdicts(inPieces(rows, size)))]).toEqual([
    ['mo-1', 'full'],
    ['mo-2', 'no'],
  ]);
});

const shared = { title: 'A', question: null, fields: ['mathematics'], problem: 'P1' };
const samplesFile = {
  license: 'CC BY 4.0',
  years: [{ job: { ...shared, id: 'year-P1', kind: 'year' }, year: 1900 }],
  proofs: ['mo-1', 'mo-2', 'mo-3'].map((entry) => ({
    ...shared,
    id: `claim-${entry}`,
    kind: 'claim',
    entry,
  })),
};

it('picks test jobs once a month, and tries again the next day without the proofs', async () => {
  const desk = memoryDesk();
  let isDown = true;
  let asked = 0;
  const sources = {
    samplesUrl: 'https://site.test/samples',
    statements: 'https://left.test',
    fetch: (async (url: string) => {
      asked += 1;
      if (url.endsWith('/samples')) return Response.json(samplesFile);
      return isDown ? new Response('', { status: 503 }) : new Response(rows);
    }) as typeof fetch,
  };
  const at = (day: number) => refreshSamples(remote(desk), sources, day * 86_400_000);
  await at(100);
  expect(desk.job('year-P1')).not.toBeNull();
  expect(desk.job('claim-mo-1')).toBeNull();
  isDown = false;
  await at(100.5);
  expect(asked).toBe(2);
  await at(101);
  expect(desk.job('claim-mo-1')).not.toBeNull();
  expect(desk.job('claim-mo-2')).not.toBeNull();
  expect(desk.job('claim-mo-3')).toBeNull();
  await at(130);
  expect(asked).toBe(4);
});

it('brings new test jobs when somebody at work has few left, and keeps the used ones', async () => {
  const desk = memoryDesk({ random: () => 0 });
  const proofs = Array.from({ length: 400 }, (_, n) => ({
    ...shared,
    id: `claim-mo-${n}`,
    kind: 'claim',
    entry: `mo-${n}`,
  }));
  const verdicts = proofs.map(({ entry }, n) => row(entry, n % 2 ? 'open' : 'misstated'));
  let asked = 0;
  const sources = {
    samplesUrl: 'https://site.test/samples',
    statements: 'https://left.test',
    fetch: (async (url: string) => {
      asked += 1;
      return url.endsWith('/samples')
        ? Response.json({ ...samplesFile, years: [], proofs })
        : new Response(list(...verdicts));
    }) as typeof fetch,
  };
  const start = Date.UTC(2026, 11, 31);
  const at = (hours: number) => refreshSamples(remote(desk), sources, start + hours * 3_600_000);
  await at(0);
  const { user } = desk.signIn({
    provider: 'github',
    account: '1',
    current: null,
    token_hash: 'hash',
    expires_at: start * 2,
    now: start,
  });
  desk.sync(
    proofs.map((job) => ({ ...job, id: `${job.id}-real` })) as Parameters<typeof desk.sync>[0],
    start,
  );
  const doTests = (count: number, day = 0) => {
    for (let n = 0; n < count; n++) {
      const now = start + day * 86_400_000 + 3_600_000;
      const ask = {
        user,
        company: 'openai',
        kinds: ['claim'],
        count: 1,
        agent: null,
        now,
      } as const;
      const taken = desk.take({ ...ask, kinds: [...ask.kinds] });
      const job = taken.ok ? (taken.tasks[0]?.job.id as string) : '';
      expect(job).not.toContain('real');
      const verdict = Number(job.slice(9)) % 2 ? 'full' : 'no';
      const answer = { verdict, reason: 'So.' } as const;
      desk.answer({ user, job, model: null, answer, quote: 'none', now });
    }
  };
  doTests(20);
  await at(7);
  expect(asked).toBe(2);
  expect(desk.samplesLeft(start + 7 * 3_600_000)).toBe(280);
  for (let day = 1; day <= 7; day++) doTests(30, day);
  const used = desk.usedSamples();
  expect(used).toHaveLength(230);
  await at(7 * 24 + 2);
  expect(asked).toBe(4);
  // The 230 that were used, and all of the 170 others.
  expect(desk.samplesLeft(start + 7 * 24 * 3_600_000)).toBe(170);
  expect(desk.usedSamples()).toEqual(used);
});
