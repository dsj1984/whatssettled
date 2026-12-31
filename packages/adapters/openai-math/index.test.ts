import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { parseContents, parseHistory, parseStatements, workOf } from './contents.ts';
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

  it('gives the wording of a formal result, which can attach it to a listed statement', () => {
    const theorems = factsOf('386').claims.find((each) => each.key === 'lean:BSD')?.theorems;
    expect(theorems).toEqual([
      { name: 'WeierstrassCurve.Affine.Rat.weakBSD', statement: ': NumberField.WeakBSD E' },
    ]);
  });

  it('lists each manuscript with its abstract, under a key that a new edition keeps', () => {
    const { papers } = factsOf('386');
    expect(papers).toHaveLength(4);
    expect(papers[0]).toMatchObject({
      key: 'On-the-Birch-and-Swinnerton-Dyer-Conjecture-for-elliptic-curves-over-Q',
      abstract:
        'For every elliptic curve E over ℚ, the order of $L(E,s)$ at 1 is the rank of $E(\\mathbb{Q})$.',
      dated: '2026-12-19',
    });
  });

  it('gives an abstract without tags and codes, so that a reader can quote it', () => {
    const abstracts = [...records.keys()].flatMap((id) =>
      factsOf(id).papers.map((p) => p.abstract),
    );
    expect(abstracts.join()).toContain('The constant c > 0 is absolute');
    expect(abstracts.join()).not.toMatch(/&(?:gt|lt|amp);|<\/?i>/);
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

describe('parseStatements', () => {
  const lean = `/-- theorem fake : False := sorry -/
theorem helper (n : ℕ) : n = n := by rfl
theorem abc
    (e : ℝ) : -- a remark
    0 < e := by
  sorry
theorem Sub.two : True := sorry`;

  it('reads the text between the name and the proof, without comments', () => {
    expect(parseStatements(lean, ['Lab.abc', 'Lab.Sub.two'])).toEqual([
      { name: 'Lab.abc', statement: '(e : ℝ) : 0 < e' },
      { name: 'Lab.Sub.two', statement: ': True' },
    ]);
  });

  it('leaves out what it can not find or tell apart', () => {
    expect(parseStatements(lean, ['Lab.fake', 'Lab.helper'])).toEqual([]);
    expect(parseStatements(`${lean}\ntheorem abc : True := sorry`, ['Lab.abc'])).toEqual([]);
  });
});

describe('a series that keeps each paper in a folder of its own', () => {
  const path = 'preprints/A-curve-December-30-2026/VII.A/paper.pdf';

  it('tells its papers apart, and knows when they were dated and announced', () => {
    const [family] = parseContents(
      `<td>\n\n**389. A curve.** Text.\n\n</td><td>\n\n&emsp;[VII.A. Maps](${path})\n\nWe map it.\n\n</td>`,
    );
    const [paper] = family?.manuscripts ?? [];
    expect(paper).toMatchObject({
      folder: 'A-curve-December-30-2026/VII.A',
      file: 'paper.pdf',
      dated: '2026-12-30',
      abstract: 'We map it.',
    });
    expect(workOf(paper?.folder ?? '')).toBe('A-curve/VII.A');
    const { announced } = parseHistory(
      `## December 31, 2026\n\n**New Results Added**\n\n- [VII.A. Maps](${path})\n`,
    );
    expect(announced.get('A-curve-December-30-2026/VII.A')).toBe('2026-12-31');
  });
});
