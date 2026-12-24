import { describe, expect, it } from 'vitest';
import { LeanSyntaxError, parseLeanFile } from './lean.ts';

const one = (source: string) => {
  const { declarations } = parseLeanFile(source);
  expect(declarations).toHaveLength(1);
  return declarations[0];
};

describe('parseLeanFile', () => {
  it('ignores declarations inside comments and strings', () => {
    const source = `/- /- nested -/
@[category research open]
theorem fake : True := by sorry
-/
def s := "@[category research open]"
def quote := '"'
@[category test] -- @[category API]
theorem real : True := by trivial`;
    expect(one(source)).toMatchObject({ name: 'real', category: 'test' });
  });

  it('qualifies names through namespaces, sections and joint ends', () => {
    const source = `namespace A.B
section S
namespace C
@[category test] theorem x : True := trivial
end C
end S
end A.B
namespace D
namespace E
end D.E
@[category test] theorem _root_.y : True := trivial
@[category test] theorem z : True := trivial`;
    expect(parseLeanFile(source).declarations.map((each) => each.name)).toEqual([
      'A.B.C.x',
      'y',
      'z',
    ]);
  });

  it('keeps variables of the open scopes only', () => {
    const source = `variable (n : ℕ)
section
variable (gone : ℕ)
end
variable (m : ℕ) in
@[category test] theorem a : True := trivial
@[category test] theorem b : True := trivial`;
    expect(parseLeanFile(source).declarations.map((each) => each.variables)).toEqual([
      ['(n : ℕ)', '(m : ℕ)'],
      ['(n : ℕ)'],
    ]);
  });

  it('does not take the `:=` of a `let` or a default argument for the proof', () => {
    const source = `@[category test]
theorem a (h : ℕ := 3) :
    let f := fun x : ℕ => x
    have g := 2
    f g = 2 := by
  let z := 3
  rfl`;
    expect(one(source)?.statement).toBe(
      '(h : ℕ := 3) :\nlet f := fun x : ℕ => x\nhave g := 2\nf g = 2',
    );
  });

  it.each([
    [': ¬ ∀ n, P n', true],
    [': ¬ (∃ n, P n ∧ Q n)', true],
    [': (¬ P)', true],
    [': ¬ P → Q', false],
    [': ¬ P ∧ Q', false],
    ['(h : ¬ P) : Q', false],
    [': ∀ n, ¬ P n', false],
  ])('reads whether %s is a negation', (signature, negated) => {
    expect(one(`@[category test]\ntheorem a ${signature} := by sorry`)?.negated).toBe(negated);
  });

  it('gives the title and links of the module docstring', () => {
    const file = parseLeanFile(`/-!
# A problem
See [here](https://example.org/a), and https://example.org/b.
And [again](https://example.org/a).
-/`);
    expect(file.title).toBe('A problem');
    expect(file.references).toEqual(['https://example.org/a', 'https://example.org/b']);
  });

  it.each([['/- open'], ['end Nowhere'], ['@[category test]\ntheorem a : True']])(
    'reports %j instead of guessing',
    (source) => {
      expect(() => parseLeanFile(source)).toThrow(LeanSyntaxError);
    },
  );
});
