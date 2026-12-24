import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter, verdict } from './index.ts';

const feed = (change = (body: string) => body) => ({
  name: 'feed/crypto-status.json',
  url: 'https://github.com/quacktheplanet/crypto-status/blob/abc/feed/crypto-status.json',
  body: change(readFileSync(path.join(import.meta.dirname, 'fixtures/crypto-status.json'), 'utf8')),
  context: { commit: 'abc' },
});

describeAdapterContract(adapter, {
  fixtures: [feed()],
  unknownStatus: feed((body) => body.replaceAll('"not-approved"', '"frowned-upon"')),
});

const says = (...positions: [status: string, start?: string][]) =>
  verdict(positions.map(([status, start = null]) => ({ status, start })));

describe('crypto-status', () => {
  it('keeps one record for each algorithm and agency', () => {
    const records = readItem(adapter, feed());
    const nsa = records.find(({ native_id }) => native_id === 'aes-128/nsa-united-states');
    expect(nsa && emitFacts(adapter, nsa)).toMatchObject({
      page: { key: 'scheme:aes-128', title: 'AES-128' },
      actors: [{ name: 'NSA (United States)' }],
      positions: [{ value: 'not_approved', said_by: 'nsa-united-states' }],
    });
  });

  it('adds up what an agency says in several documents and for several uses', () => {
    expect(says(['approved'], ['approved'])).toBe('approved');
    expect(says(['approved'], ['not-approved'])).toBe('approved_with_limits');
    expect(says(['restricted'])).toBe('approved_with_limits');
    expect(says(['not-approved'], ['disallowed'])).toBe('not_approved');
    expect(says(['deprecated'], ['disallowed'])).toBe('being_retired');
  });

  it('reads a date in the future as an end that is planned', () => {
    expect(says(['approved'], ['disallowed', '2035-01-01'])).toBe('being_retired');
    expect(says(['disallowed', '2035-01-01'])).toBe('being_retired');
    expect(says(['approved', '2027-01-01'])).toBe('approved_with_limits');
  });

  it('takes no verdict from a flag, which only asks to list where it is used', () => {
    expect(says(['flagged'])).toBeNull();
    expect(says(['flagged'], ['approved'])).toBe('approved');
  });
});
