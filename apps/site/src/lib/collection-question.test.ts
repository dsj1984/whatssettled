import { expect, it } from 'vitest';
import { collectionQuestion } from './collection-text.ts';

it('asks about an entry whose title only names a thing', () => {
  expect(collectionQuestion('crime-programs', 'Effect of “Drug Courts” on crime')).toBe(
    'What effect does “Drug Courts” have on crime?',
  );
  expect(collectionQuestion('proof-topics', 'Noetherian space')).toContain('“Noetherian space”');
});

it('asks nothing where the title is a question already or has another form', () => {
  expect(collectionQuestion('planets', 'Is Kepler-22 b a planet?')).toBeNull();
  expect(collectionQuestion('crime-programs', 'Drug Courts')).toBeNull();
  expect(collectionQuestion(null, 'Effect of “Drug Courts” on crime')).toBeNull();
});
