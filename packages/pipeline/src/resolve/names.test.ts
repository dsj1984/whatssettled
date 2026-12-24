import { describe, expect, it } from 'vitest';
import { cleanTitle, distinctLabels, labelOf } from './names.ts';
import { plainMath } from './plain-math.ts';
import { titleSimilarity } from './queue.ts';

describe('cleanTitle', () => {
  it.each([
    ["Hajós' conjecture (1961) — disproved", "Hajós' conjecture (1961)"],
    ['List colouring (2002; proved by Noel, Reed and Wu 2015)', 'List colouring (2002)'],
    ['Kepler conjecture (proved 2014)', 'Kepler conjecture'],
    ['*abc* conjecture', 'abc conjecture'],
    ['Ways to write $n = a * b * c$', 'Ways to write $n = a * b * c$'],
    ['Is it solved — or open?', 'Is it solved — or open?'],
  ])('reads %s as %s', (title, expected) => expect(cleanTitle(title)).toBe(expected));
});

describe('labelOf', () => {
  it.each([
    ['Erdos7.erdos_7', 'main', true, 'Main statement'],
    ['Demo.weak_form', 'main', false, 'Weak form'],
    ['Demo.weakForm', 'main', false, 'Weak Form'],
    ['Erdos7.stronger_bound', 'variant', true, 'Stronger bound'],
    ['Erdos7.erdos_7.parts.ii', 'part', true, 'Part ii'],
    ['Erdos7.erdos_7.variants.small_c1', 'variant', true, 'Variant: small c1'],
    ['Erdos7.erdos_7.variants.all.parts.ii', 'variant', true, 'Variant: all, ii'],
  ])('labels %s as a %s', (name, role, onlyMain, expected) => {
    expect(labelOf(name, role, onlyMain)).toBe(expected);
  });
});

it('compares titles by shared letters', () => {
  expect(titleSimilarity('woodall s conjecture', 'woodall s conjecture')).toBe(1);
  expect(titleSimilarity('', '')).toBe(0);
  expect(titleSimilarity('durer s conjecture', 'dubner s conjecture')).toBeLessThan(1);
});

it('tells equal labels apart by their namespace', () => {
  const items = [
    { name: 'Curve.Rat.weak', label: 'Weak' },
    { name: 'Curve.NumberField.weak', label: 'Weak' },
    { name: 'Curve.Rat.strong', label: 'Strong' },
    { name: 'Artin.roots.parts.i', label: 'Part i' },
    { name: 'Artin.conditional_roots.parts.i', label: 'Part i' },
  ];
  expect(distinctLabels(items)).toEqual([
    'Weak (Rat)',
    'Weak (Number Field)',
    'Strong',
    'Part i (roots)',
    'Part i (conditional roots)',
  ]);
});

describe('plainMath', () => {
  it.each([
    ['Convex Hull in $\\R^d$', 'Convex Hull in ℝᵈ'],
    ['Digit $2$ in base $3$ representation of $2^n$', 'Digit 2 in base 3 representation of 2ⁿ'],
    [
      '$p + 2^x + 11 \\cdot 2^y$ with $p \\equiv 1 \\pmod 6$',
      'p + 2ˣ + 11 · 2ʸ with p ≡ 1 (mod 6)',
    ],
    ['$a(n) = \\left(\\frac{1 + x}{1 - x}\\right)^n$', 'a(n) = ((1 + x)/(1 - x))ⁿ'],
    ['Series for $\\binom{n}{k}^{n+k+1}$', 'Series for C(n, k)ⁿ⁺ᵏ⁺¹'],
    ['$\\sum_{k=0}^{2^n} a_{p_m}$ in $\\mathbb{Z}$', '∑ₖ₌₀^(2ⁿ) a_(pₘ) in ℤ'],
    ['$|\\operatorname{li}(x)| \\le \\sqrt{x} \\log x$', '|li(x)| ≤ √x log x'],
    ['Costs $5 or more', 'Costs $5 or more'],
  ])('reads %s', (title, expected) => expect(plainMath(title)).toBe(expected));
});
