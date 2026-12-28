import { defineAdapter, defineManifest, type FactsInput } from '@whatssettled/adapter-kit';
import {
  type Dataset,
  deriveChanges,
  deriveStatuses,
  sha256Hex,
  sourceRecordVersionId,
} from '@whatssettled/core';
import { World } from '@whatssettled/core/testing';
import { NO_USAGE } from '@whatssettled/explain';
import { beforeEach, describe, expect, it } from 'vitest';
import { discover } from './index.ts';
import { PaperReader } from './reader.ts';
import type { Reading } from './reading.ts';
import type { DiscoverState } from './state.ts';

const AT = '2026-12-27T12:00:00.000Z';
const LAB = { id: 'the-lab', name: 'The Lab', kind: 'organization' as const };

const lab = defineAdapter({
  manifest: defineManifest({
    id: 'lab-papers',
    name: 'Papers of the lab',
    homeUrl: 'https://a.example',
    role: 'claimant',
    kind: 'file',
    file: { url: 'https://a.example/x' },
    state: 'live',
    cadence: 'every-run',
    minIntervalMs: 0,
    staleAfterHours: 48,
    upstream: null,
    tiers: ['formal'],
    license: { spdx: null, note: null, checkedAt: '2026-12-24' },
    access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-24' },
    attribution: 'lab',
    stores: ['facts'],
  }),
  parserVersion: '1',
  parse: () => [],
  emit: (record) => record.fields.facts as FactsInput,
  shapeOf: () => [],
  guards: { minRecords: 1, maxChangePct: 5, maxGonePct: 5 },
});

type Paper = NonNullable<FactsInput['papers']>[number];
const paper = (more: Partial<Paper> = {}): Paper => ({
  key: 'halves',
  title: 'A proof of the Halving conjecture',
  abstract: 'We prove the Halving conjecture for every plane.',
  part_of: null,
  url: 'https://a.example/halves.pdf',
  authors: ['The Lab'],
  dated: '2026-12-25',
  ...more,
});

let data: Dataset;
let state: DiscoverState;
beforeEach(() => {
  data = new World().data;
  Object.assign(data.problems[0] ?? {}, { title: 'The Halving conjecture' });
  Object.assign(data.statement_versions[0] ?? {}, { body: 'Every plane has halves' });
  state = { cursors: {}, leads: [], visited: {}, seen: {}, batches: [] };
});

/** What the lab lists from now on, all in one record. */
function release(facts: FactsInput): void {
  const id = 'lab-papers:1';
  const fields_json = { facts: JSON.parse(JSON.stringify(facts)) };
  const content_hash = sha256Hex(JSON.stringify(facts));
  data.source_records = [
    {
      id,
      source_id: 'lab-papers',
      native_id: '1',
      url: 'https://a.example/1',
      first_seen: AT,
      last_seen: AT,
      gone_at: null,
    },
  ];
  data.source_record_versions = [
    {
      id: sourceRecordVersionId(id, content_hash),
      source_record_id: id,
      content_hash,
      snapshot_sha256: null,
      run_id: '01MAJP8JS5WPYMTCFKC3G40VYY',
      title: '1',
      fields_json,
      derived_from: null,
      derived_version: null,
      observed_at: AT,
    },
  ];
}
const look = () => discover({ data, state, feeds: [], adapters: [lab], now: () => new Date(AT) });
const headline = () => deriveStatuses(data)[0]?.headline_rule;

/** Sends what waits and takes in the answer, for both stages. */
async function read(answer: Partial<Reading> | null): Promise<void> {
  const sent: string[][] = [];
  const reader = new PaperReader({
    data,
    state,
    model: {
      submit: async (requests) => `b${sent.push(requests.map((each) => each.id))}`,
      collect: async (batch) =>
        new Map(
          (sent[Number(batch.slice(1)) - 1] ?? []).map((id) => [
            id,
            {
              json: answer && {
                verdict: 'settles',
                statement_ids: ['S1'],
                conditional: false,
                quote: 'We prove the Halving conjecture',
                ...answer,
              },
              reason: null,
              usage: NO_USAGE,
              usd: 0.01,
            },
          ]),
        ),
    } as ConstructorParameters<typeof PaperReader>[0]['model'],
    files: { readSourceFile: async () => '' },
    save: async () => {},
    now: () => new Date(AT),
  });
  for (let round = 0; round < 3; round += 1) {
    await reader.send();
    await reader.collect();
  }
}

describe('papers that a claimant lists itself', () => {
  it('stops the page from saying that no proof is claimed, before anyone has read it', async () => {
    expect(headline()).toBe('H13');
    release({ papers: [paper()] });
    await look();
    expect(data.papers).toMatchObject([{ source_id: 'lab-papers', authors_json: ['The Lab'] }]);
    expect(data.paper_problems).toMatchObject([{ match_rule: 'name', says: null }]);
    expect(headline()).toBe('H19');
  });

  it('says what the paper says once two readers agree', async () => {
    release({ papers: [paper()] });
    await look();
    await read({});
    expect(data.paper_problems).toMatchObject([{ says: 'settles', statement_ids_json: ['S1'] }]);
    expect(headline()).toBe('H15');
  });

  it('can settle a statement that only we have put into words', async () => {
    const [version] = data.statement_versions;
    Object.assign(version ?? {}, {
      kind: 'natural',
      language: 'en',
      context_json: { our_words: true },
    });
    release({ papers: [paper()] });
    await look();
    await read({});
    expect(data.paper_problems).toMatchObject([{ says: 'settles', statement_ids_json: ['S1'] }]);
  });

  it('drops a paper that turns out to be about something else', async () => {
    release({ papers: [paper()] });
    await look();
    await read({ verdict: 'mentions' });
    expect(data.paper_problems).toEqual([]);
    expect(headline()).toBe('H13');
  });

  it('goes on saying that it was not read when the reader can not tell', async () => {
    release({ papers: [paper()] });
    await look();
    await read(null);
    expect(state.leads).toEqual([]);
    expect(headline()).toBe('H19');
  });

  it('handles a paper once, and again when a new edition says something else', async () => {
    release({ papers: [paper()] });
    await look();
    await read({ verdict: 'partial' });
    await look();
    expect(state.leads).toEqual([]);
    const url = 'https://a.example/halves-2.pdf';
    release({ papers: [paper({ abstract: 'We prove the Halving conjecture at last.', url })] });
    await look();
    expect(state.leads).toHaveLength(1);
    expect(data.papers).toMatchObject([{ url }]);
    // What was read before stands until then.
    expect(data.paper_problems).toMatchObject([{ says: 'partial' }]);
  });

  it('only asks the reader when the titles share their words, and says nothing yet', async () => {
    Object.assign(data.problems[0] ?? {}, { title: 'Halving quadrilaterals in projective planes' });
    // Words weigh more the fewer of our titles have them.
    for (let n = 2; n < 400; n += 1) {
      const row = data.problems[0];
      if (row) data.problems.push({ ...row, id: `P${n}`, title: `Thing number ${n}` });
      data.problem_fields.push({ problem_id: `P${n}`, field_id: 'mathematics' });
    }
    release({ papers: [paper({ title: 'Projective planes: halving quadrilaterals' })] });
    await look();
    expect(state.leads).toMatchObject([{ rule: 'title', problem_id: 'P1' }]);
    expect(data.paper_problems).toEqual([]);
    expect(headline()).toBe('H13');
  });

  it('marks a paper that was withdrawn, and forgets one that is no longer listed', async () => {
    release({ papers: [paper(), paper({ key: 'more', title: 'More on the Halving conjecture' })] });
    await look();
    const other = paper({ key: 'other', title: 'Other things', abstract: '' });
    const claim = { key: 'paper', kind: 'result' as const, claimed_at: null, not_shown: null };
    release({
      papers: [other],
      actors: [LAB],
      claims: [{ ...claim, title: paper().title, source_url: paper().url, actor_ids: [LAB.id] }],
      assertions: [
        {
          claim_key: 'paper',
          dimension: 'claimed',
          value: 'withdrawn',
          actor_id: LAB.id,
          method: 'reported',
          method_detail: null,
          evidence_key: null,
          source_url: paper().url,
          asserted_at: '2026-12-26',
        },
      ],
    });
    await look();
    expect(data.papers).toMatchObject([{ title: paper().title, withdrawn: true }]);
    expect(data.paper_problems).toHaveLength(1);
    expect(state.leads).toEqual([]);
    expect(headline()).toBe('H13');
  });

  it('leaves a statement to the claim that rests on the same paper', async () => {
    release({ papers: [paper()] });
    await look();
    await read({});
    const world = new World();
    world.claim('C1', { effect: 'partial' });
    const { claims, claim_actors, claim_statements, evidence, actors } = world.data;
    Object.assign(data, { claims, claim_actors, claim_statements, actors });
    data.evidence = evidence.map((row) => ({ ...row, url: paper().url }));
    expect(headline()).toBe('H12');
  });

  it('is no news as long as nobody has read it', async () => {
    data.statement_status = deriveStatuses(data);
    release({ papers: [paper()] });
    await look();
    expect(deriveChanges(data, deriveStatuses(data), AT)).toEqual([]);
  });
});
