import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'data/problems.yaml',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/problems.yaml'), 'utf8'),
  context: { commit: '8ab563c18716080451da6900f0b2dc22d0f805b0' },
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('state: "falsifiable"', 'state: "doubtful"') },
});

const facts = new Map(
  readItem(adapter, item).map((record) => [record.native_id, emitFacts(adapter, record)]),
);

describe('erdos-db', () => {
  it('reads a disproved problem with its date, prize and sequence', () => {
    expect(facts.get('1')).toMatchObject({
      positions: [
        { value: 'disproved', original_word: 'disproved (Lean)', asserted_at: '2025-08-31' },
      ],
      prizes: [{ amount: 500, currency: 'USD' }],
      refs: [
        { scheme: 'erdos', value: '1', relation: 'same' },
        { scheme: 'oeis', value: 'A276661', relation: 'cites' },
      ],
    });
  });

  it('links facts to the page that shows the status, and the record to its home page', () => {
    // The third problem of the fixture is number 4.
    const url = 'https://teorth.github.io/erdosproblems/?page=3&pageSize=1';
    expect(facts.get('4')?.positions[0]?.source_url).toBe(url);
    expect(facts.get('4')?.prizes[0]?.source_url).toBe(url);
    expect(readItem(adapter, item)[2]?.url).toBe('https://www.erdosproblems.com/4');
  });

  it('reads "open (Lean)" as a proof that waits for a reader, and links the proof', () => {
    const third = facts.get('3');
    expect(third?.positions[0]).toMatchObject({
      value: 'claimed',
      original_word: 'open (Lean)',
      asserted_at: '2026-10-16',
    });
    expect(third?.refs.filter((ref) => ref.relation === 'formal_proof')).toHaveLength(1);
  });

  it.each(['not provable', 'not disprovable'])('reads "%s" as open', (word) => {
    const body = item.body.replaceAll('"falsifiable"', `"${word}"`);
    const [record] = readItem(adapter, { ...item, body }).filter((each) => each.native_id === '23');
    expect(record && emitFacts(adapter, record).positions[0]?.value).toBe('open');
  });

  it('knows the other currencies', () => {
    const currencies = [...facts.values()].flatMap((each) => each.prizes.map((p) => p.currency));
    expect(new Set(currencies)).toEqual(new Set(['USD', 'GBP', 'INR']));
  });

  it('stores no wording, because the database has none to give', () => {
    for (const { statements } of facts.values()) expect(statements[0]?.body).toBeNull();
  });
});
