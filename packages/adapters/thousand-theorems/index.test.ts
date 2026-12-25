import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'fixtures');
const itemOf = (id: string) => ({
  name: `_thm/${id}.md`,
  url: 'https://github.com/1000-plus/1000-plus.github.io.git',
  body: readFileSync(path.join(folder, `${id}.md`), 'utf8'),
  context: { commit: 'abc' },
});
const factsOf = (item: ReturnType<typeof itemOf>) => {
  const [record] = readItem(adapter, item);
  if (!record) throw new Error(`${item.name} gave no record`);
  return emitFacts(adapter, record);
};

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, {
  fixtures: readdirSync(folder).map((file) => itemOf(path.basename(file, '.md'))),
  unknownStatus: null,
});

it('reads a proved theorem, and who has a formal proof', () => {
  expect(factsOf(itemOf('Q26708'))).toMatchObject({
    page: { key: 'theorem:Q26708', title: 'Binomial theorem', subfields: [expect.any(String)] },
    positions: [
      { value: 'proved', original_word: expect.stringMatching(/^theorem, formalized in .*Lean/) },
    ],
  });
});

it('does not take a formal statement for a formal proof', () => {
  expect(factsOf(itemOf('Q132469')).positions).toMatchObject([
    { value: 'proved', original_word: 'theorem' },
  ]);
});

it('tells theorems with the same name apart by their article', () => {
  expect(factsOf(itemOf('Q1136043')).page).toMatchObject({
    title: "Hurwitz's theorem (complex analysis)",
    names: ["Hurwitz's theorem"],
  });
});

it('keeps two theorems of one Wikidata entry apart', () => {
  expect(factsOf(itemOf('Q4724004A')).page?.key).toBe('theorem:Q4724004A');
});

it('says what a proof covers when the theorem is about the world, unless it is a formal one', () => {
  const item = itemOf('Q184410');
  const as = (subject: string, body = item.body) =>
    factsOf({
      ...item,
      body: body.replace(/msc_classification: .*/, `msc_classification: ${subject}`),
    });
  const bare = item.body.replace(/^rocq:[\s\S]*?(?=^---|(?![\s\S]))/m, '');
  const contextOf = (facts: ReturnType<typeof factsOf>) => facts.statements[0]?.context_json;
  expect(contextOf(as('"81"', bare))).toMatchObject({
    facts: [{ value: expect.stringContaining('model') }],
  });
  expect(contextOf(as('"81"'))).toEqual({});
  expect(contextOf(as("'05'", bare))).toEqual({});
  expect(as('"00"', bare).page?.subfields).toEqual(['2610']);
  // The Coase theorem.
  const argued = bare.replace('Q184410', 'Q1050037');
  expect(as('"91"', argued).page).toBeNull();
});
