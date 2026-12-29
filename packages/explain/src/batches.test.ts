import { describe, expect, it } from 'vitest';
import { Batches, type BatchesOptions } from './batches.ts';
import { announce } from './limits.ts';
import { type BatchModel, BatchRejected } from './model.ts';
import { type Charge, monthCapUsd, READING_CAP_USD, WRITING_CAP_USD } from './money.ts';
import type { BatchRecord } from './state.ts';

const NOW = new Date('2027-01-20T09:00:00Z');
const WRITERS_CAP = monthCapUsd(NOW) - READING_CAP_USD;

function charge(usd: number, key: 'usual' | 'extra', more: Partial<Charge> = {}): Charge {
  return {
    submitted_at: '2027-01-05T00:00:00Z',
    reserved_usd: usd,
    settled: { usd },
    key,
    round: 'more-texts',
    ...more,
  };
}

function setup(spent: readonly Charge[], more: Partial<BatchesOptions<string>> = {}) {
  let sent = 0;
  const model: BatchModel<string> = {
    submit: async () => `batch-${++sent}`,
    collect: async () => new Map(),
  };
  const batches = new Batches<string>({
    batches: [],
    otherCharges: () => spent,
    model,
    save: async () => {},
    now: () => NOW,
    ...more,
  });
  return { batches, send: () => batches.send(['a'], 1, () => {}) };
}

describe('the monthly limit on everything', () => {
  it('stops the work when it is reached, and lets it start again the next month', () => {
    const spent = [charge(WRITERS_CAP - 0.5, 'usual')];
    const { batches } = setup(spent);
    expect(batches.hasRoomFor(0.5)).toBe(true);
    expect(batches.hasRoomFor(1)).toBe(false);
    batches.hold(3, 0.1);
    expect(batches.notices).toMatchObject([
      { title: 'Spending limit reached: everything, January 2027', waiting: 3 },
    ]);
    const later = setup(spent, { now: () => new Date('2027-02-01T00:00:00Z') });
    expect(later.batches.hasRoomFor(1)).toBe(true);
  });

  it('leaves out what the second key paid, and what was spent before the limits began', () => {
    const now = () => new Date('2026-12-30T00:00:00Z');
    const spent = [
      charge(230, 'usual', { submitted_at: '2026-12-26T00:00:00Z' }),
      charge(230, 'extra', { submitted_at: '2026-12-28T00:00:00Z' }),
    ];
    expect(setup(spent, { now }).batches.hasRoomFor(1)).toBe(true);
  });

  it('neither holds back nor counts a sum with credit of its own, which ends at its own limit', () => {
    const round = 'full-details';
    const full = [charge(WRITERS_CAP, 'usual')];
    expect(setup(full).batches.hasRoomFor(1, round)).toBe(true);
    expect(setup(full).batches.hasRoomFor(1, 'posed-texts')).toBe(false);
    const paid = [charge(174, 'usual', { round })];
    expect(setup(paid).batches.hasRoomFor(WRITERS_CAP, 'more-texts')).toBe(true);
    expect(setup(paid).batches.hasRoomFor(1, round)).toBe(true);
    expect(setup(paid).batches.hasRoomFor(1.01, round)).toBe(false);
  });

  it('keeps room for the jobs that read, which count everything', () => {
    const writing = () => [charge(WRITERS_CAP, 'usual')];
    const reader = setup([], { writing, capUsd: READING_CAP_USD });
    expect(reader.batches.hasRoomFor(READING_CAP_USD)).toBe(true);
    expect(setup([], { writing, capUsd: 100 }).batches.hasRoomFor(READING_CAP_USD + 1)).toBe(false);
  });
});

describe('the key', () => {
  it('fails when it is refused, and counts nothing', async () => {
    const records: BatchRecord[] = [];
    const { send } = setup([], {
      batches: records,
      model: {
        submit: () => Promise.reject(new BatchRejected('no credit')),
        collect: async () => null,
      },
    });
    await expect(send()).rejects.toThrow('no credit');
    expect(records).toEqual([]);
  });

  it('is waited for without a notice when it is missing', () => {
    const { batches } = setup([], {
      model: { submit: async () => '', collect: async () => null, hasKey: false },
    });
    expect(batches.hasRoomFor(1)).toBe(false);
    batches.hold(1, 1);
    expect(batches.notices).toEqual([]);
  });
});

describe('notices', () => {
  const full = [charge(WRITING_CAP_USD - 0.5, 'usual', { round: undefined })];

  it('counts what waits only when no batch is running, whose price could still fall', async () => {
    const { batches, send } = setup(full);
    batches.hasRoomFor(1);
    batches.hold(2, 0.1);
    batches.hold(3, 0.1);
    expect(batches.notices).toMatchObject([
      { title: 'Spending limit reached: daily writing, January 2027', waiting: 5, usd: 0.5 },
    ]);
    await send();
    expect(batches.notices).toEqual([]);
    await batches.collect(() => {});
    expect(batches.notices).toEqual([]);
  });

  it('become one issue for each limit and period', async () => {
    const { batches } = setup(full);
    batches.hasRoomFor(1);
    batches.hold(85, 0.025);
    const made: string[][] = [];
    const issues = {
      exists: async (title: string) => made.some(([each]) => each === title),
      create: async (title: string, label: string, body: string) => {
        made.push([title, label, body]);
      },
    };
    await announce(batches.notices, issues);
    await announce(batches.notices, issues);
    expect(made).toHaveLength(1);
    expect(made[0]?.[1]).toBe('spending-limit');
    expect(made[0]?.[2]).toContain('Waiting: 85 items, which would cost about $2.13.');
  });
});

it('allows more in December 2026 only', () => {
  expect(monthCapUsd(new Date('2026-12-31T23:59:59Z'))).toBe(300);
  expect(monthCapUsd(new Date('2027-01-01T00:00:00Z'))).toBe(200);
});
