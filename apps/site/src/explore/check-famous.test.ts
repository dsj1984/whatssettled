import { expect, it } from 'vitest';
import { catalogEntries, fieldCounts } from '../lib/lists.ts';
import { states } from '../lib/testing.ts';
import { buildCatalogFiles } from './build.ts';
import { Catalog } from './catalog.ts';
import { checkFamous } from './check-famous.ts';
import questions from './famous-questions.json' with { type: 'json' };

const fields = fieldCounts(states).map(({ count, ...field }) => field);
const files = buildCatalogFiles(catalogEntries(states, fields), fields);
const catalog = await Catalog.open(async (path) => {
  const file = files.get(path);
  return new Response(file as BodyInit | undefined, { status: file === undefined ? 404 : 200 });
});
const check = (pages: string[], ...searches: string[]) =>
  checkFamous(catalog, { famous: [{ question: 'Q?', pages, searches }], others: [] });

it('keeps all questions of the review, each with an everyday and a formal wording', () => {
  expect(questions.famous).toHaveLength(100);
  for (const { searches } of questions.famous) expect(searches.length).toBeGreaterThanOrEqual(2);
});

it('passes when both wordings lead to the page, named by its ID or its title', async () => {
  for (const page of ['P5', 'Navier–Stokes existence and smoothness']) {
    expect(await check([page], 'navier stokes', 'navier stokes existence')).toMatchObject({
      passes: true,
      missed: [],
      scores: { everyday: { found: 1, asked: 1 }, all: { found: 2, asked: 2 } },
    });
  }
});

it('fails when a page is not found, and names the search', async () => {
  const report = await check(['P5'], 'jacobian zzzz', 'navier stokes');
  expect(report.passes).toBe(false);
  expect(report.missed.map(({ search }) => search)).toEqual(['jacobian zzzz']);
});

it('lists a question without a page, and does not count it', async () => {
  for (const pages of [[], ['A page that is not there yet']]) {
    const report = await check(pages, 'zzzz', 'qqqq');
    expect(report).toMatchObject({ passes: true, withoutPage: ['Q?'] });
  }
});

it('counts a page by an ID that is gone as missed', async () => {
  expect(await check(['P99999'], 'zzzz', 'qqqq')).toMatchObject({ passes: false, withoutPage: [] });
});
