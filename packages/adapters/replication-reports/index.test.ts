import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'reports.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'results/reports.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (doi: string) => {
  const record = records.find(({ native_id }) => native_id === doi);
  if (!record) throw new Error(`${doi} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('the results held"', 'nobody knows"') },
});

it('says what became of a paper that others calculated again', () => {
  // Holman et al. (2021), on how the public reacted to terror attacks under Theresa May.
  expect(factsOf('10.1017/s0003055421000861')).toMatchObject({
    refs: [
      { scheme: 'doi', value: '10.1017/s0003055421000861', relation: 'same' },
      { scheme: 'openalex', relation: 'same' },
    ],
    assertions: [
      { dimension: 'claimed', value: 'asserted' },
      { dimension: 'reproduced', value: 'failed' },
    ],
  });
});

it('names each paper once, and each report once', () => {
  // One table speaks of many papers. Every other report is about a single paper.
  const table = '10.5281/zenodo.22713268';
  const reports = records
    .flatMap(({ fields }) => fields.repeats as { doi: string }[])
    .map(({ doi }) => doi)
    .filter((doi) => doi !== table);
  for (const ids of [records.map((r) => r.native_id), reports])
    expect(new Set(ids).size).toBe(ids.length);
});
