import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'page-00000.json',
  url: 'https://huggingface.co/api/datasets/Idavidrein/gpqa/leaderboard',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/gpqa.json'), 'utf8'),
  context: {},
};

// It has no status words.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

const ENTRY = {
  value: 86.2,
  modelId: 'zai-org/GLM-5.1',
  author: { name: 'zai-org', fullname: 'Z.ai' },
  source: { url: 'https://huggingface.co/zai-org/GLM-5.1' },
};
const read = (...entries: object[]) =>
  readItem(adapter, {
    ...item,
    body: JSON.stringify(entries.map((entry) => ({ ...ENTRY, ...entry }))),
  });

describe('hugging-face', () => {
  it('reads what the card of a model says as a claim by its makers', () => {
    const facts = read({}).map((record) => emitFacts(adapter, record));
    expect(facts).toMatchObject([
      {
        statements: [
          {
            body: 'GLM-5.1 answers 86.2% of the questions in GPQA Diamond correctly, as Z.ai reported.',
          },
        ],
        actors: [{ id: 'z-ai', kind: 'organization' }],
        claims: [{ source_url: 'https://huggingface.co/zai-org/GLM-5.1' }],
        assertions: [{ dimension: 'claimed', value: 'asserted' }],
      },
    ]);
  });

  it('leaves out a score from anywhere but the card of the model itself', () => {
    expect(
      read(
        { source: { url: 'https://arxiv.org/abs/2508.10925' } },
        { source: null },
        { modelId: 'someone/GLM-5.1' },
      ),
    ).toEqual([]);
  });

  it('leaves out a score from several tries or with help', () => {
    const setups = ['majority vote over 16 samples', 'maj@8', 'Reasoning: high, With tools'];
    expect(read(...setups.map((notes) => ({ notes })))).toEqual([]);
    expect(read({ notes: 'GPQA Diamond, without tools' })).toHaveLength(1);
  });

  it('takes the best score of a card, which comes first', () => {
    expect(read({}, { value: 70 }).map(({ fields }) => fields.score)).toEqual([0.862]);
  });
});
