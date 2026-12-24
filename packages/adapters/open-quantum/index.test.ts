import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter, entriesOf } from './index.ts';

const read = (file: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', file), 'utf8');
const items = entriesOf(read('sitemap.xml')).map(({ id, url, edited }) => ({
  name: id,
  url,
  body: read(`${id}.html`),
  context: { edited },
}));
const itemOf = (name: string) => {
  const item = items.find((each) => each.name === name);
  if (!item) throw new Error(`${name} is missing`);
  return item;
};
const factsOf = (name: string) => {
  const [record] = readItem(adapter, itemOf(name));
  if (!record) throw new Error(`${name} has no record`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: {
    ...itemOf('M13'),
    body: itemOf('M13').body.replace(/(st-open"[^>]*>(?:<span[^>]*><\/span>)?)Open/, '$1Withdrawn'),
  },
});

it('writes each formula once, as TeX', () => {
  const [statement] = factsOf('N1').statements;
  expect(statement?.body).toBe(
    'Prove or disprove that for every $d\\ge2$ there exist $d^2$ unit vectors $\\{|\\psi_j\\rangle\\}\\subset\\mathbb{C}^d$ with $|\\langle\\psi_j|\\psi_k\\rangle|^2=\\tfrac{1}{d+1}$ for $j\\neq k$.',
  );
});

it('takes an announced solution as a claim', () => {
  expect(factsOf('N1').positions).toMatchObject([
    { value: 'claimed', original_word: 'Claimed solved' },
  ]);
  expect(factsOf('M13').positions).toMatchObject([{ value: 'open', original_word: 'Open' }]);
});

it('opens no page for a program of research', () => {
  for (const name of ['C1', 'C10', 'F3']) expect(factsOf(name).page).toBeNull();
});

it('goes to the page of the Zoo for the same question, and only then', () => {
  expect(factsOf('A14').page).toMatchObject({
    opens: 'alone',
    also: ['qiqcop:op_7249a79e1534f6ab'],
  });
  // Its page there is about CSS codes, and this one about stabilizer codes.
  expect(factsOf('A7').page).toMatchObject({ opens: true, also: [] });
});

it('reads the date of an entry from the sitemap, and its page up to the footer', async () => {
  const get = async (url: string) => ({
    url,
    body: url.endsWith('.xml')
      ? read('sitemap.xml')
      : `<head></head><body>${read('N1.html')}<footer></footer><script>again</script></body>`,
    etag: null,
  });
  const context = { http: { get } } as unknown as Parameters<typeof adapter.fetch>[0];
  const pages = [];
  for await (const page of adapter.fetch(context)) pages.push(page);
  const [first] = pages;
  expect(first?.context.edited).toMatch(/^2026-/);
  expect(first?.body).toBe(read('N1.html'));
  expect(await adapter.probe(context)).toMatch(/^25 entries, 2026-/);
});
