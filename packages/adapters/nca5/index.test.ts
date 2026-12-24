import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter, positionOf } from './index.ts';
import { CHAPTERS } from './selection.ts';

const chapter = (name: string) => ({
  name,
  url: `https://nca5.climate.us/chapter/${name}`,
  body: readFileSync(path.join(import.meta.dirname, `fixtures/${name}.txt`), 'utf8'),
  context: {},
});
const fixtures = ['2', '3', '4', '8', '9', '25', '28'].map(chapter);
const unknownStatus = {
  ...chapter('4'),
  body: chapter('4').body.replaceAll('high confidence', 'great confidence'),
};

describeAdapterContract(adapter, { fixtures, unknownStatus });

const records = new Map(
  fixtures.flatMap((item) => readItem(adapter, item)).map((record) => [record.native_id, record]),
);
function factsOf(id: string) {
  const record = records.get(id);
  if (!record) throw new Error(`No record ${id}`);
  return emitFacts(adapter, record);
}

describe('nca5', () => {
  it('takes the rating out of a sentence and keeps its words', () => {
    const facts = factsOf('9.1.2');
    const { positions, statements } = facts;
    expect(statements[0]?.body).toBe(
      'Over the next 30 years (2020–2050), coastal sea levels along the contiguous US coasts are expected to rise about 11 inches (28 cm), or as much as the observed rise over the last 100 years.',
    );
    expect(positions).toMatchObject([
      {
        value: 'assessed_high',
        original_word: 'likely, high confidence',
        source_url: 'https://nca5.climate.us/chapter/9#key-message-1',
        asserted_at: '2023-11-14',
      },
    ]);
    expect(facts).toMatchObject({ page: { subfields: ['1910', '2306'] } });
  });

  it('keeps a likelihood that is part of the sentence', () => {
    expect(factsOf('2.3.3').statements[0]?.body).toBe(
      'Rapidly reducing emissions would very likely limit future warming and the associated increases in many risks.',
    );
  });

  it('counts a sentence with several ratings as its least sure part', () => {
    expect(factsOf('4.1.3').positions[0]).toMatchObject({
      value: 'assessed_medium',
      original_word: 'very likely, very high confidence; medium confidence',
    });
  });

  it('reads "unequivocal" where the report gives no rating', () => {
    expect(factsOf('3.1.1').positions[0]).toMatchObject({
      value: 'assessed_high',
      original_word: 'unequivocal',
    });
  });

  it('names the region in the title when the sentence does not', () => {
    expect(records.get('28.5.2')?.title).toBe(
      'Southwest: Fires in the region have become larger and more severe.',
    );
    expect(records.get('28.5.1')?.title).toMatch(/^In recent years, the Southwest /);
  });

  it('stops when a sentence is not where it was', () => {
    const item = chapter('9');
    const body = item.body.replace(/<section id=key-message-2 .*/s, '');
    expect(() => readItem(adapter, { ...item, body })).toThrow('no sentence 2.2');
  });

  it('does not read a word it has not seen', () => {
    expect(() => positionOf(['some confidence'])).toThrow('Unknown status word');
    expect(() => positionOf([])).toThrow('no rating');
  });

  it('lists each statement once', () => {
    const ids = CHAPTERS.flatMap(({ number, statements }) =>
      statements.map((place) => `${number}.${place}`),
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(adapter.guards.minRecords);
  });
});
