import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { openProblemIn, piecesOf, tidyTex } from './says.ts';

const item = {
  name: 'papers-00000.json',
  url: 'https://api.datacite.org/dois',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/papers.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('quotes the problem from the abstract, and credits the paper', () => {
  const record = records.find((each) => each.native_id === '1911.08742');
  if (!record) throw new Error('The paper is missing');
  const { page, statements, positions } = emitFacts(adapter, record);
  expect(page).toMatchObject({
    key: 'arxiv-problem:1911.08742',
    title: 'Problem in “On Galois extensions with prescribed decomposition groups”',
    subfields: ['msc:11'],
  });
  expect(statements[0]?.body).toMatch(/^In particular, we ask whether every finite group occurs/);
  expect(statements[0]?.license_spdx).toBe('CC0-1.0');
  // The paper says what it asks. It can not say whether that is still open today.
  expect(positions).toEqual([]);
});

it('leaves out a paper that has been withdrawn', () => {
  const answer = JSON.parse(item.body);
  const paper = answer.data.find((each: { id: string }) => each.id.endsWith('1911.08742'));
  const description = 'This paper has been withdrawn by the author';
  paper.attributes.descriptions.push({ description, descriptionType: 'Other' });
  const body = JSON.stringify(answer);
  expect(readItem(adapter, { ...item, body })).toHaveLength(records.length - 1);
});

it.each([
  ['We conjecture that this holds for all $n$.', true],
  ['It remains open whether the bound is sharp.', true],
  ['The conjecture of Reed says that $\\chi$ is small.', true],
  ['We prove the conjecture of Reed.', false],
  ['This solves completely the cases left open by Piau.', false],
  ['We study open sets of graphs.', false],
])('reads "%s" as an open problem: %s', (sentence, expected) => {
  expect(openProblemIn(`We study graphs. ${sentence}`)).toBe(expected ? sentence : null);
});

it('does not end a sentence at a shortened name', () => {
  const sentence = 'Following Kang et al. [Math. Soc. 18 (2016)] we conjecture that they agree.';
  expect(openProblemIn(`First. ${sentence} Last.`)).toBe(sentence);
});

it('keeps whole sentences up to a length, and at least one', () => {
  const long = `We conjecture that ${'very '.repeat(150)}long sentences exist.`;
  expect(openProblemIn(`${long} We conjecture more.`)).toBe(long);
});

it('writes every formula between dollar signs, and drops commands for style', () => {
  expect(tidyTex('Is \\(x\\) \\emph{small}~\\cite{A}, as {\\em Li} asked?')).toBe(
    'Is $x$ small, as Li asked?',
  );
});

it('writes quotation marks and dashes as such, but not inside a formula', () => {
  expect(tidyTex("Atiyah--Singer, ``small'' $f''(x)$")).toBe("Atiyah–Singer, “small” $f''(x)$");
});

it('asks for the papers that other sources list, a hundred at a time', async () => {
  const urls: URL[] = [];
  const http = {
    get: async (url: string) => {
      urls.push(new URL(url));
      return { status: 200, body: item.body, etag: null };
    },
  };
  const asked = (scheme: string) =>
    scheme === 'arxiv-problem' ? Array.from({ length: 101 }, (_, i) => `2601.${10_000 + i}`) : [];
  for await (const _ of adapter.fetch({ http, repoRoot: '', known: () => [], asked }));
  const sizes = urls.map((url) => url.searchParams.get('ids')?.split(',').length);
  expect(sizes).toEqual([100, 1]);
});

it('marks the sentences of the abstract that ask, and keeps formulas whole', () => {
  const asks = 'We conjecture that this holds.';
  expect(piecesOf(`Let $f. G$ be a map. It is fine. ${asks} Then we stop.`)).toEqual([
    { text: 'Let $f. G$ be a map. It is fine.', asks: false },
    { text: asks, asks: true },
    { text: 'Then we stop.', asks: false },
  ]);
  for (const record of records) {
    const abstract = String(record.fields.abstract);
    const pieces = piecesOf(abstract);
    expect(pieces.map(({ text }) => text).join(' ')).toBe(abstract);
    expect(pieces.flatMap(({ text, asks }) => (asks ? [text] : [])).join(' ')).toBe(
      record.fields.says,
    );
  }
});
