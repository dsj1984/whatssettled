import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { plainQuestion, standsAlone, subfieldOf } from './questions.ts';

const item = {
  name: 'page-00000.json',
  url: 'https://ari.org.uk/api/questions',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/page.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('keeps the questions that a stranger understands, in the words of the asker', () => {
  expect(records.slice(0, 4).map(({ title }) => title)).toEqual([
    'What are the risk factors for the development of food allergies?',
    "What is the impact of sensationalism and clickbait on audiences' perceived trust of the news and the wider media?",
    'How do offshore renewables impact protected species, habitats or the wider environment?',
    'Is there a relationship between young people’s levels of access to vocational education while in custody and their reoffending rates?',
  ]);
});

it('says who asked, and when', () => {
  const [allergies] = records;
  if (!allergies) throw new Error('There are no records');
  expect(emitFacts(adapter, allergies)).toMatchObject({
    page: { key: 'uk-question:953734', subfields: ['2723'] },
    actors: [{ id: 'uk-food-standards-agency', name: 'Food Standards Agency' }],
    positions: [
      {
        value: 'stated_open',
        original_word: 'Areas of Research Interest',
        said_by: 'uk-food-standards-agency',
      },
    ],
  });
});

it.each([
  ['2.6i How does tourism change a town?', 'How does tourism change a town?'],
  ['37. How does tourism change a town?', 'How does tourism change a town?'],
  ['•\t How does tourism\nchange a town?', 'How does tourism change a town?'],
])('takes the number off %j', (text, plain) => expect(plainQuestion(text)).toBe(plain));

it.each([
  'How can we make better use of the sea around our coasts?',
  'What are the opportunities to influence global digital standards?',
  'How can HMRC reduce the time that it takes to answer a call?',
  'How does this differ between the largest and the smallest towns?',
  'What causes floods in the smallest towns? What can prevent them?',
])('leaves out %j', (question) => expect(standsAlone(question)).toBe(false));

it('files a question by its words, and then by who asks', () => {
  expect(subfieldOf('What makes seabirds leave a colony?', 'Cabinet Office')).toBe('1104');
  expect(subfieldOf('What makes someone change their mind?', 'Ofsted')).toBe('3304');
  expect(subfieldOf('What makes someone change their mind?', 'Cabinet Office')).toBeNull();
});
