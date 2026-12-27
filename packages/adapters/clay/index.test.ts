import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'millennium-problems',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/millennium-problems.html'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('Active problems', 'Withdrawn problems') },
  complete: true,
});

describe('clay', () => {
  const facts = readItem(adapter, item).map((record) => [
    record.title,
    emitFacts(adapter, record).positions[0]?.value,
    emitFacts(adapter, record).refs[0]?.value ?? null,
  ]);

  it('reads all seven problems, and what Clay says about each', () => {
    expect(facts).toEqual([
      [
        'Birch and Swinnerton-Dyer Conjecture',
        'prize_undecided',
        'WeierstrassCurve.Affine.Rat.weakBSD',
      ],
      [
        'Navier-Stokes Equation',
        'prize_undecided',
        'NavierStokes.navier_stokes_existence_and_smoothness_R3',
      ],
      ['Riemann Hypothesis', 'prize_undecided', 'RiemannHypothesis.riemannHypothesis'],
      ['Hodge Conjecture', 'open', null],
      ['P vs NP', 'open', 'ComplexityTheory.P_ne_NP'],
      ['Yang-Mills & the Mass Gap', 'open', null],
      ['Poincaré Conjecture', 'proved', 'PoincareConjecture.poincare_conjecture'],
    ]);
  });

  it('opens a page only for the problem that has none elsewhere', () => {
    const pages = readItem(adapter, item).flatMap(
      (record) => emitFacts(adapter, record).page ?? [],
    );
    expect(pages).toMatchObject([
      {
        key: 'clay:hodge-conjecture',
        subfields: ['msc:14'],
        replaces: ['arxiv-problem:2105.04695'],
      },
    ]);
  });

  it('lists the prize with each one', () => {
    for (const record of readItem(adapter, item)) {
      expect(emitFacts(adapter, record).prizes).toMatchObject([
        { amount: 1_000_000, currency: 'USD' },
      ]);
    }
  });
});
