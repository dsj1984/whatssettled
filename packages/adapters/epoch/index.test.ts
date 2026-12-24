import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'benchmarks.csv',
  url: 'https://epoch.ai/data/benchmarks.csv',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/benchmarks.csv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll(',Success,', ',Halted,') },
});

const HEADER = 'id_runs,task,model,log viewer,started_at,Status,comments,best_score,stderr';
const read = (...rows: string[]) =>
  readItem(adapter, { ...item, body: [HEADER, ...rows].join('\n') });

describe('epoch', () => {
  it('puts all runs of a model together, whatever it was set to', () => {
    const [record, ...others] = read(
      'b,GPQA diamond,openai/gpt-5_high,https://logs.epoch.ai/b,2025-10-29T09:00:00Z,Success,,0.86,0.02',
      'a,GPQA diamond,gpt-5_32K,,,Success,,0.8,0.03',
    );
    expect(others).toEqual([]);
    expect(record).toMatchObject({
      native_id: 'gpqa-diamond/gpt5',
      title: 'openai/gpt-5 on GPQA Diamond',
      fields: {
        runs: [
          { id: 'a', setting: '32k', ran_at: null, link: 'https://epoch.ai/benchmarks' },
          { id: 'b', setting: 'high', ran_at: '2025-10-29', link: 'https://logs.epoch.ai/b' },
        ],
      },
    });
  });

  it('leaves out other tests, chains of models and runs without a margin', () => {
    expect(
      read(
        'a,FrontierMath,m,,,Success,,0.1,0.01',
        'b,GPQA diamond,m-fallback_max,,,Success,,0.9,0.01',
        'c,GPQA diamond,m,,,Success,GPQA Diamond fallback system (manual row),0.9,0.01',
        'd,GPQA diamond,m,,,Success,,0.9,',
      ),
    ).toEqual([]);
  });
});
