import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDatabase, loadDataset } from '@whatssettled/db';
import { expect, it } from 'vitest';
import { indexDataset } from '../lib/dataset.ts';
import { listDisagreements } from '../lib/disagreements.ts';
import { buildSample } from './sample.ts';
import { buildStates } from './states.ts';

it.each([
  ['sample', buildSample],
  ['states', buildStates],
])(
  'the %s dataset passes every check a real one does, and reads back the same',
  async (_, build) => {
    const folder = await mkdtemp(join(tmpdir(), 'fixtures-'));
    try {
      const path = join(folder, 'site.sqlite');
      const dataset = build();
      await buildDatabase(dataset, path);
      const info = { asOf: '2026-12-23T20:30:00Z', sample: true };
      const loaded = indexDataset(await loadDataset(path), info);
      expect(listDisagreements(loaded)).toEqual(listDisagreements(indexDataset(dataset, info)));
    } finally {
      await rm(folder, { recursive: true });
    }
  },
);

it('publishes no invented problem', () => {
  expect(JSON.stringify(buildSample())).not.toMatch(/example\.org|Example:/);
});
