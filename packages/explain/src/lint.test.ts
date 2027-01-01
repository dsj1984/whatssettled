import { describe, expect, it } from 'vitest';
import { lintDraft, lintQuestion } from './lint.ts';
import type { Draft } from './schema.ts';
import { goodDraft } from './testing.ts';

const ENTRIES = [
  { id: 'formal', kind: 'formal' },
  { id: 'wikipedia', kind: 'reference' },
] as const;

const lint = (draft: Draft) => lintDraft(draft, ENTRIES, ['S11', 'S12']);

/** The approved text with a sentence added, so that only that sentence can be at fault. */
function withSentence(text: string): Draft {
  const draft = goodDraft();
  draft.why_it_matters.push({ text, cites: ['wikipedia'] });
  return draft;
}

describe('the exact statement', () => {
  const withExact = (text?: string) =>
    lintDraft(
      { ...goodDraft(), ...(text && { exact_statement: [{ text, cites: ['formal'] }] }) },
      ENTRIES,
      ['S11', 'S12'],
      true,
    );
  const terms =
    'Let $H$ be the nonrelativistic Hamiltonian of a two-electron ion with an infinitely heavy nucleus, acting on antisymmetrized square-integrable wavefunctions, and let its ionization threshold be the infimum of the one-electron spectrum in atomic units throughout';

  it('may use the terms of its field in long sentences', () => {
    expect(withExact(`${terms}.`)).toEqual([]);
  });

  it('must be there, with formulas that can be shown and nothing on status', () => {
    expect(withExact()).toEqual(['exact_statement has 0 words. It needs 15 to 260.']);
    expect(withExact(`${terms} $\\nonsense{x}$.`)[0]).toContain('KaTeX cannot read');
    expect(withExact(`${terms}. This is still open.`)[0]).toContain('about status');
    expect(
      withExact(`${terms}. Only its name is available, so no precise claim is given here.`)[0],
    ).toContain('Give the statement');
  });
});

describe('lintDraft', () => {
  it('accepts the text of the approved mockup', () => {
    expect(lint(goodDraft())).toEqual([]);
  });

  it.each([
    'It is simply a sum.',
    'It was solved long ago.',
    'This is a breakthrough.',
    'The case of zero is trivial.',
  ])('refuses banned words: %s', (text) => {
    expect(lint(withSentence(text)).join()).toContain('not allowed');
  });

  it('refuses our own word for the material the model was given', () => {
    const wrong = withSentence('The pack of early picture signs from Uruk is younger.');
    expect(lint(wrong).join()).toContain('Readers do not know');
    expect(lint(withSentence('The source for this page names no use.')).join()).toContain(
      'Readers do not know',
    );
    expect(lint(withSentence('A wolf may leave its pack.'))).toEqual([]);
    expect(lint(withSentence('A list of numbers that gives no square.'))).toEqual([]);
  });

  it.each([
    'The question remains open.',
    'It is still unknown.',
    'Nobody knows the answer.',
    'It is a famous open problem.',
    'A team claims a proof.',
  ])('refuses status in the text: %s', (text) => {
    expect(lint(withSentence(text)).join()).toContain('says something about status');
  });

  it.each([
    'Euler proved the case of cubes in 1770.',
    'An open set has no edge points.',
    'You can adjust the numbers.',
  ])('allows what only looks like it: %s', (text) => {
    expect(lint(withSentence(text))).toEqual([]);
  });

  it.each([
    ['a price', 'The prize is $5.', 'without a partner'],
    ['two prices', 'It was $5 and later it became $9 there.', 'words between dollar signs'],
    ['a wrong product', 'Here $442+1=2\\times13\\times17$.', 'a calculation that is wrong'],
    ['broken mathematics', 'Here $\\frac{1$ appears.', 'KaTeX cannot read'],
    ['a link', 'See https://example.com for more.', 'markup'],
    ['HTML', 'It is <b>big</b> here.', 'markup'],
  ])('refuses %s', (_name, text, message) => {
    expect(lint(withSentence(text)).join()).toContain(message);
  });

  it('allows words inside nested mathematics', () => {
    const text = 'Here $\\frac{\\text{sum of all}}{2}$ appears.';
    expect(lint(withSentence(text)).join()).not.toContain('words between dollar signs');
  });

  it('stays fast on mathematics with many open braces', () => {
    // Time that grew with the square of the length would run past the limit of this test.
    const text = `Here $${'\\a{{'.repeat(40_000)}$ appears.`;
    expect(lint(withSentence(text)).join()).toContain('KaTeX cannot read');
  }, 3_000);

  it('refuses facts without a source and sources that do not exist', () => {
    const draft = goodDraft();
    draft.one_line.cites = [];
    draft.parts[0]?.plain.cites.push('clay');
    expect(lint(draft)).toEqual([
      'one_line cites nothing.',
      'parts S11 cites "clay", which is not in the pack.',
    ]);
  });

  it('refuses a claimed use that no reference supports', () => {
    const draft = goodDraft();
    for (const each of draft.real_world.text) each.cites = ['formal'];
    expect(lint(draft).join()).toContain('cites no reference text');
    draft.real_world.kind = 'none_known';
    expect(lint(draft)).toEqual([]);
  });

  it('wants every part exactly once', () => {
    const draft = goodDraft();
    draft.parts.pop();
    expect(lint(draft).join()).toContain('S11, S12');
  });

  it('refuses text that is too long, too short or too hard', () => {
    const short = goodDraft();
    short.why_it_matters = [{ text: 'It links two things.', cites: ['wikipedia'] }];
    expect(lint(short).join()).toContain('why_it_matters has 4 words');

    const hard = goodDraft();
    const text =
      'Establishing cohomological compatibility necessitates sophisticated representational machinery, fundamentally generalizing arithmetical correspondences. ';
    hard.what_is_asked = [{ text: text.repeat(7), cites: ['wikipedia'] }];
    expect(lint(hard).join()).toContain('reads at school grade');
  });
});

describe('lintQuestion', () => {
  const ofLength = (words: number) => `${'can '.repeat(words - 1)}it?`;

  it('allows a few words over the 25 the prompt asks for', () => {
    expect(lintQuestion(ofLength(30))).toEqual([]);
  });

  it('says how long a question is that runs further over', () => {
    expect(lintQuestion(ofLength(31)).join()).toContain('question has 31 words');
  });
});

describe('the one_line of an explanation', () => {
  it('stays at 25 words', () => {
    const draft = goodDraft();
    const one_line = { ...draft.one_line, text: `${'can '.repeat(25)}it?` };
    expect(lint({ ...draft, one_line }).join()).toContain('one_line has more than 25 words');
  });
});
