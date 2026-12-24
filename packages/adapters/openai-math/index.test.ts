import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const FIXTURES = path.join(import.meta.dirname, 'fixtures');
const read = (name: string) => readFileSync(path.join(FIXTURES, name), 'utf8');
const folder = (name: string) => readdirSync(path.join(FIXTURES, name)).map((f) => `${name}/${f}`);

const COMMIT = '25d68c071b4859f800ddbe07a3d51f37830104d2';
const files = ['history.md', ...folder('lean/docs'), ...folder('lean/ComparatorChallenges')];
const item = {
  name: 'CONTENTS.md',
  url: adapter.manifest.homeUrl,
  body: read('CONTENTS.md'),
  context: { commit: COMMIT, ...Object.fromEntries(files.map((name) => [name, read(name)])) },
};
const withHistory = (change: (history: string) => string) => ({
  ...item,
  context: { ...item.context, 'history.md': change(read('history.md')) },
});

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: withHistory((text) => text.replace('**Withdrawals**', '**Retractions**')),
});

const records = new Map(readItem(adapter, item).map((record) => [record.native_id, record]));
const factsOf = (id: string) => {
  const record = records.get(id);
  if (!record) throw new Error(`No fixture has ${id}`);
  return emitFacts(adapter, record);
};

describe('openai-math', () => {
  it('makes a claim for each formal result, with its date, proof and limits', () => {
    const facts = factsOf('386');
    const claim = facts.claims.find((each) => each.key === 'lean:BSD');
    expect(claim).toMatchObject({
      title: 'Birch and Swinnerton-Dyer rank conjecture for elliptic curves over ℚ',
      claimed_at: '2026-12-19',
      actor_ids: ['openai'],
    });
    expect(claim?.not_shown).toContain('higher symmetric powers is not part of');
    expect(facts.evidence.filter((each) => each.claim_key === 'lean:BSD')).toMatchObject([
      {
        kind: 'lean_proof',
        url: 'https://github.com/openai/math/blob/main/lean/OAI/NumberTheory/BSD/WeakBSD.lean',
        version_ref: COMMIT,
        details_json: { theorem_names: ['WeierstrassCurve.Affine.Rat.weakBSD'] },
      },
    ]);
  });

  it('never says that the lab checked its own proofs, because the repository does not', () => {
    const dimensions = [...records.keys()].flatMap((id) =>
      factsOf(id).assertions.map((each) => each.dimension),
    );
    expect(new Set(dimensions)).toEqual(new Set(['claimed', 'formalized']));
  });

  it('gives a manuscript without a formal proof a claim of its own', () => {
    const { claims, assertions } = factsOf('002');
    expect(claims[0]).toMatchObject({ claimed_at: '2026-10-07' });
    expect(claims.every((claim) => claim.key.startsWith('paper:'))).toBe(true);
    expect(assertions.every((each) => each.dimension === 'claimed')).toBe(true);
  });

  it('keeps withdrawn manuscripts, which the contents no longer list', () => {
    const facts = factsOf('withdrawn:The rational Hodge conjecture for products of K3 surfaces');
    expect(facts.assertions).toMatchObject([
      { dimension: 'claimed', value: 'withdrawn', asserted_at: '2026-10-07' },
    ]);
    expect(facts.evidence).toEqual([]);
  });

  it('stops when a scope note names a challenge that is not there', () => {
    const { 'lean/ComparatorChallenges/BSD.json': _, ...context } = item.context as Record<
      string,
      string
    >;
    expect(() => readItem(adapter, { ...item, context })).toThrow('no comparator challenge BSD');
  });

  it('stops at an entry it can not read', () => {
    const body = item.body.replaceAll('&emsp;[', '&emsp;');
    expect(() => readItem(adapter, { ...item, body })).toThrow('a new format');
  });
});
