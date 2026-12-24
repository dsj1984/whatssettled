import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'models.json',
  url: 'https://github.com/JonathanChavezTamales/llm-leaderboard.git',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/models.json'), 'utf8'),
  context: { commit: 'abc' },
};

// It has no status words.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

const PAGE = 'https://openai.com/index/gpt-5/';
const model = (id: string, release_date: string, score: object = {}) => ({
  folder: `data/organizations/openai/models/${id}`,
  organization: { name: 'OpenAI' },
  model: { name: id.toUpperCase(), release_date },
  scores: [
    {
      benchmark_id: 'gpqa',
      model_id: id,
      score: 0.857,
      is_self_reported: true,
      self_reported_source_link: PAGE,
      analysis_method: 'Diamond, no tools',
      ...score,
    },
  ],
});
const read = (...models: object[]) => readItem(adapter, { ...item, body: JSON.stringify(models) });

describe('llm-stats', () => {
  it('reads a score that a company reported about its own model', () => {
    expect(read(model('gpt-5-2025-08-07', '2025-08-07'))).toMatchObject([
      {
        native_id: 'gpqa-diamond/gpt-5-2025-08-07',
        fields: {
          model_key: 'gpt520250807',
          organization: 'OpenAI',
          score: 0.857,
          link: PAGE,
          reported_at: '2025-08-07',
        },
      },
    ]);
  });

  it('leaves out a score by others, of another set of questions, or from several tries', () => {
    const others = [
      { is_self_reported: false },
      { analysis_method: 'Accuracy' },
      { analysis_method: null },
      { analysis_method: 'Diamond, with parallel test-time compute' },
      { self_reported_source_link: null },
    ];
    expect(read(...others.map((score, at) => model(`m-${at}`, '2025-08-07', score)))).toEqual([]);
  });

  it('leaves out an older model that a page repeats for comparison', () => {
    const names = read(
      model('gpt-5', '2025-08-07'),
      model('gpt-5-mini', '2025-07-01'),
      model('gpt-4o', '2024-08-06'),
    ).map(({ title }) => title);
    expect(names).toEqual(['GPT-5', 'GPT-5-MINI']);
  });
});
