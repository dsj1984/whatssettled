import { defineAdapter, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/**
 * The headings of the page. "Active" is where Clay moved the problems with a claimed
 * proof in 2026: its rules ask for publication and two years before it decides.
 */
const SECTIONS = {
  'Active problems': 'prize_undecided',
  'Unsolved problems': 'open',
  'Solved problems': 'proved',
} as const;

/**
 * The formal statement nearest to what the prize asks, by the page's own address.
 * Null where Formal Conjectures has none. Any other address stops the run.
 */
const STATEMENTS: Readonly<Record<string, string | null>> = {
  'birch-and-swinnerton-dyer-conjecture': 'WeierstrassCurve.Affine.Rat.weakBSD',
  'hodge-conjecture': null,
  'navier-stokes-equation': 'NavierStokes.navier_stokes_existence_and_smoothness_R3',
  'p-vs-np': 'ComplexityTheory.P_ne_NP',
  'poincare-conjecture': 'PoincareConjecture.poincare_conjecture',
  'riemann-hypothesis': 'RiemannHypothesis.riemannHypothesis',
  'yang-mills-the-maths-gap': null,
};

const PRIZE = 1_000_000;

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', '#038': '&', '#8217': '’' };

function text(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&(#?\w+);/g, (whole, name: string) => ENTITIES[name] ?? whole)
    .trim();
}

function sectionsOf(html: string) {
  return html
    .split(/<h2[^>]*>/)
    .slice(1)
    .map((part) => ({
      heading: text(part.slice(0, part.indexOf('</h2>'))),
      tiles: [
        ...part.matchAll(
          /<a\b[^>]*href="(https:\/\/www\.claymath\.org\/millennium\/([a-z0-9-]+)\/)"[^>]*>.*?<h3[^>]*>(.*?)<\/h3>/gs,
        ),
      ].map(([, url = '', slug = '', title = '']) => ({ url, slug, title: text(title) })),
    }))
    .filter(({ tiles }) => tiles.length > 0);
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return sectionsOf(item.body).flatMap(({ heading, tiles }) =>
      tiles.map(({ url, slug, title }) => ({
        native_id: slug,
        url,
        title,
        fields: { section: heading },
      })),
    );
  },

  emit(record) {
    const section = z.string().parse(record.fields.section);
    const value = readStatus(SECTIONS, section);
    const key = record.native_id;
    const statement = readStatus(STATEMENTS, key);
    return {
      statements: [
        {
          key,
          role: 'main',
          label: record.title ?? key,
          kind: 'natural',
          language: 'en',
          body: null,
          identity_text: `clay:${key}`,
          lean_name: null,
          context_json: {},
          license_spdx: null,
        },
      ],
      positions: [
        {
          statement_key: key,
          tier: 'formal',
          value,
          original_word: section,
          source_url: manifest.homeUrl,
          // The page has no dates.
          asserted_at: null,
        },
      ],
      prizes: [
        {
          statement_key: key,
          name: 'Millennium Prize Problems',
          amount: PRIZE,
          currency: 'USD',
          source_url: manifest.homeUrl,
        },
      ],
      refs: statement ? [{ scheme: 'lean-decl', value: statement, relation: 'same' }] : [],
    };
  },

  shapeOf: (item) =>
    sectionsOf(item.body).flatMap(({ tiles }) => tiles.map(({ url, title }) => ({ url, title }))),

  // Seven problems were chosen in 2000, and the list is closed.
  guards: { minRecords: 7, maxChangePct: 20, maxGonePct: 20 },
});
