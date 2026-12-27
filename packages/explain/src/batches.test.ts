import { describe, expect, it } from 'vitest';
import { Batches, type BatchesOptions } from './batches.ts';
import { announce } from './limits.ts';
import { type BatchModel, BatchRejected } from './model.ts';
import { type Charge, KEY_CAP_USD, type Key, READING_CAP_USD, WRITING_CAP_USD } from './money.ts';

const NOW = new Date('2027-01-20T09:00:00Z');
const WRITERS_CAP = KEY_CAP_USD - READING_CAP_USD;

function charge(usd: number, key: Key, more: Partial<Charge> = {}): Charge {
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
  const asked: Key[] = [];
  const refused = new Set<Key>();
  const model: BatchModel<string> = {
    submit: async (_requests, key) => {
      asked.push(key);
      if (refused.has(key)) throw new BatchRejected('no credit');
      return `batch-${asked.length}`;
    },
    collect: async (_id, key) => {
      asked.push(key);
      return new Map();
    },
  };
  const batches = new Batches<string>({
    batches: [],
    otherCharges: () => spent,
    model,
    save: async () => {},
    now: () => NOW,
    ...more,
  });
  return { asked, refused, batches, send: () => batches.send(['a'], 1, () => {}) };
}

describe('the pool of two keys', () => {
  it('uses the first key until its limit is reached, then the second, and says so', async () => {
    const first = setup([charge(WRITERS_CAP - 1, 'extra')]);
    await first.send();
    expect(first.asked).toEqual(['extra']);
    expect(first.batches.notices).toEqual([]);

    const second = setup([charge(WRITERS_CAP - 0.5, 'extra')]);
    await second.send();
    // The key that sent a batch is the one that reads it.
    await second.batches.collect(() => {});
    expect(second.asked).toEqual(['usual', 'usual']);
    expect(second.batches.notices.map((each) => each.title)).toEqual([
      'Spending limit reached: ANTHROPIC_API_KEY_DAN_ORG, January 2027',
    ]);
  });

  it('stops when both limits are reached, and starts again the next month', () => {
    const spent = [charge(WRITERS_CAP, 'extra'), charge(WRITERS_CAP, 'usual')];
    const { batches } = setup(spent);
    expect(batches.hasRoomFor(1)).toBe(false);
    batches.hold(3, 0.1);
    expect(batches.notices).toMatchObject([
      { title: 'Spending limit reached: both keys, January 2027', waiting: 3 },
    ]);
    const later = setup(spent, { now: () => new Date('2027-02-01T00:00:00Z') });
    expect(later.batches.hasRoomFor(1)).toBe(true);
  });

  it('leaves out what was spent before the pool began', () => {
    const now = () => new Date('2026-12-28T00:00:00Z');
    const before = (key: Key) => charge(230, key, { submitted_at: '2026-12-26T00:00:00Z' });
    expect(setup([before('extra'), before('usual')], { now }).batches.hasRoomFor(1)).toBe(true);
  });

  it('keeps room on each key for the jobs that read, which count everything', () => {
    const writing = () => [charge(WRITERS_CAP, 'extra'), charge(WRITERS_CAP, 'usual')];
    const reader = setup([], { writing, capUsd: READING_CAP_USD });
    expect(reader.batches.hasRoomFor(READING_CAP_USD)).toBe(true);
    expect(reader.batches.hasRoomFor(READING_CAP_USD + 0.01)).toBe(false);
  });

  it('goes on with the other key when one is refused, and fails when both are', async () => {
    const { asked, refused, batches, send } = setup([]);
    refused.add('extra');
    await send();
    await send();
    expect(asked).toEqual(['extra', 'usual', 'usual']);
    expect(batches.notices.map((each) => each.title)).toEqual([
      'Key refused: ANTHROPIC_API_KEY_DAN_ORG, January 2027',
    ]);
    refused.add('usual');
    await expect(send()).rejects.toThrow('no credit');
  });

  it('waits without a notice when there is no key', () => {
    const { batches } = setup([]);
    const without = setup([], {
      model: { submit: async () => '', collect: async () => null, has: () => false },
    });
    expect(batches.hasRoomFor(1)).toBe(true);
    expect(without.batches.hasRoomFor(1)).toBe(false);
    without.batches.hold(1, 1);
    expect(without.batches.notices).toEqual([]);
  });
});

describe('notices', () => {
  const full = [charge(WRITING_CAP_USD - 0.5, 'extra', { round: undefined })];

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
