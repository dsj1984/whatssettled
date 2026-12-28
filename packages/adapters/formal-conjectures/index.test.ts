import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, type RawItem, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const ROOT = path.join(import.meta.dirname, 'fixtures');
const load = (name: string) => readFileSync(path.join(ROOT, name), 'utf8');
const context = {
  commit: '62916908758a8a28cb3cd28fb04376243a05757a',
  'lean-toolchain': load('lean-toolchain'),
  'lake-manifest.json': load('lake-manifest.json'),
};
const fixtures: RawItem[] = readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
  .filter((name) => name.endsWith('.lean'))
  .sort()
  .map((name) => ({ name, url: adapter.manifest.homeUrl, body: load(name), context }));

const bsd = fixtures.find((item) => item.name.endsWith('/BSD.lean')) as RawItem;

describeAdapterContract(adapter, {
  fixtures,
  unknownStatus: { ...bsd, body: bsd.body.replace('research open', 'research disputed') },
});

const records = new Map(
  fixtures.flatMap((item) => readItem(adapter, item)).map((record) => [record.native_id, record]),
);
const factsOf = (name: string) => {
  const record = records.get(name);
  if (!record) throw new Error(`no record ${name}`);
  return emitFacts(adapter, record);
};
const positionOf = (name: string) => factsOf(name).positions[0]?.value;

describe('formal-conjectures', () => {
  it('keeps the parts of BSD apart, all open', () => {
    const names = [...records.keys()].filter((name) => name.startsWith('WeierstrassCurve'));
    expect(names.sort()).toEqual([
      'WeierstrassCurve.Affine.NumberField.strongBSD',
      'WeierstrassCurve.Affine.NumberField.weakBSD',
      'WeierstrassCurve.Affine.Rat.strongBSD',
      'WeierstrassCurve.Affine.Rat.weakBSD',
    ]);
    expect(names.map(positionOf)).toEqual(['open', 'open', 'open', 'open']);
  });

  it('records the commit, line and versions a statement was read at', () => {
    const [statement] = factsOf('WeierstrassCurve.Affine.Rat.weakBSD').statements;
    expect(statement?.context_json).toMatchObject({
      commit: context.commit,
      line: 180,
      lean_toolchain: 'leanprover/lean4:v4.36.0',
      mathlib_commit: 'fc4f59e577feb1a4956671bc04ac18aaaf8cd842',
      variables: ['(E : Affine ℚ) [E.IsElliptic]'],
    });
  });

  it('reads the answer to a yes-or-no question from the statement', () => {
    expect(positionOf('Erdos3.erdos_3')).toBe('proved');
    expect(positionOf('Erdos1022.erdos_1022')).toBe('disproved');
  });

  it('reads a solved question as independent when its docstring says so', () => {
    expect(positionOf('Erdos919.erdos_919')).toBe('independent');
    expect(positionOf('Erdos1119.erdos_1119')).toBe('independent');
  });

  it('keeps the words beside a statement, unless they come from under another license', () => {
    const wordsOf = (name: string) => factsOf(name).statements[0]?.context_json.in_words;
    expect(wordsOf('Erdos919.erdos_919')).toMatchObject({
      text: expect.stringMatching(/^Is there a graph \$G\$ with vertex set/),
      license_spdx: 'CC-BY-4.0',
    });
    const others = [...records.values()].filter(({ fields }) =>
      ['Wikipedia', 'OEIS', 'Arxiv', 'Mathoverflow', 'Kourovka'].includes(
        String(fields.collection),
      ),
    );
    expect(others.length).toBeGreaterThan(0);
    expect(others.every(({ native_id }) => wordsOf(native_id) === undefined)).toBe(true);
    expect(wordsOf('WeierstrassCurve.Affine.Rat.weakBSD')).toBeDefined();
    // A file that links to Wikipedia can have its words from there.
    const link = '/-!\nhttps://en.wikipedia.org/wiki/Conjecture\n-/\n';
    const linked = readItem(adapter, { ...bsd, body: link + bsd.body });
    expect(linked.some(({ fields }) => fields.words !== undefined)).toBe(false);
  });

  it('does not take a remark about independence for the answer', () => {
    // Stated under the continuum hypothesis, where it holds.
    expect(positionOf('Erdos597.erdos_597.variants.baumgartner')).toBe('solved_unspecified');
    // The theorem says exactly when the answer is yes, and that is proved.
    expect(positionOf('Erdos1127.erdos_1127')).toBe('solved_unspecified');
    expect(positionOf('Erdos919.erdos_919.variants.aleph_1')).toBe('open');
  });

  it('calls a claim refuted only when a universal statement is negated', () => {
    expect(positionOf('OeisA67857.conjecture')).toBe('disproved');
    // `¬ ∃` can be the conjecture itself, so the direction is left open.
    expect(positionOf('Erdos1.erdos_1')).toBe('solved_unspecified');
    expect(positionOf('Erdos3.erdos_3.variants.gowers')).toBe('solved_unspecified');
  });

  it('does not call a value question proved or disproved', () => {
    expect(positionOf('Erdos1024.erdos_1024')).toBe('solved_unspecified');
  });

  it('links proofs, the Erdős number and references', () => {
    expect(factsOf('Erdos1.erdos_1.variants.lb').refs).toEqual(
      expect.arrayContaining([
        { scheme: 'erdos', value: '1', relation: 'same' },
        { scheme: 'palomar', value: 'PALOMAR-2026-11-29-000061', relation: 'formal_proof' },
      ]),
    );
    expect(factsOf('WeierstrassCurve.Affine.Rat.weakBSD').refs).toContainEqual({
      scheme: 'doi',
      value: '10.1515/crll.1965.218.79',
      relation: 'cites',
    });
  });

  it('keeps the condition a proof depends on', () => {
    expect(records.get('Erdos3.erdos_3.variants.three')?.fields.proofs).toEqual([
      expect.objectContaining({
        conditional: true,
        assumes: ['erdos_3.variants.kelley_meka'],
      }),
    ]);
  });

  it('drops the quotes Lean puts around parts of a name', () => {
    const record = [...records.values()].find((each) => each.native_id.startsWith('Arxiv.'));
    expect(record?.native_id).toMatch(/^Arxiv\.2406\.03497\./);
    expect(record?.fields.lean_name).toMatch(/^Arxiv\.«2406\.03497»\./);
  });

  it('leaves out definitions, even when they carry a category', () => {
    expect(records.has('SimpleGraph.F')).toBe(false);
    expect(records.has('SimpleGraph.theorem2')).toBe(true);
  });

  it('finds a declaration whose attribute follows a comment on the same line', () => {
    expect(records.has('Erdos509.erdos_509.variants.Pommerenke_bound')).toBe(true);
  });
});
