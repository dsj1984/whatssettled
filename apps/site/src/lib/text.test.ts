import { describe, expect, it } from 'vitest';
import {
  formatDateTime,
  formatSaid,
  inlineToHtml,
  inlineToText,
  joinList,
  paperTextToHtml,
} from './text.ts';

describe('text from papers', () => {
  it('shows math, and escapes everything else', () => {
    expect(paperTextToHtml('For $n > 3$ -- a <b>bound</b>')).toMatch(
      /^For <math.*<\/math> – a &lt;b&gt;bound&lt;\/b&gt;$/,
    );
  });

  it('shows what it cannot set as it was typed', () => {
    expect(paperTextToHtml('$\\nosuch{<x>}$')).toBe('$\\nosuch{&lt;x&gt;}$');
    expect(paperTextToHtml('costs $5')).toBe('costs $5');
  });
});

describe('inline markup', () => {
  it('escapes HTML, because the text is drafted by a model', () => {
    const html = inlineToHtml('<img src=x onerror=alert(1)> **<b>** `<i>`');
    expect(html).not.toMatch(/<img|<b><b>|<i>/);
    expect(html).toContain('&lt;img');
  });

  it('renders mathematics as MathML, with no wrapper that needs a stylesheet', () => {
    const html = inlineToHtml('Take $y^2 = x$ now');
    expect(html).toMatch(/^Take <math.*<\/math> now$/s);
    expect(html).not.toContain('class="katex"');
  });

  it('refuses links and other commands inside mathematics', () => {
    expect(inlineToHtml('$\\href{javascript:alert(1)}{x}$')).not.toContain('href=');
  });

  it('stops the build on broken mathematics', () => {
    expect(() => inlineToHtml('$\\frac{1$')).toThrow();
  });

  it('has a plain form for search results', () => {
    expect(inlineToText('**Is** $y^2 = x^{10} - 1$ `ok`?')).toBe('Is y² = x¹⁰ − 1 ok?');
    expect(inlineToText('$A^x + B^{2n}$')).toBe('Aˣ + B²ⁿ');
  });
});

describe('dates', () => {
  it('says when we saw something, if the source gives no date', () => {
    expect(formatSaid(null, '2026-12-23T05:00:00Z')).toBe('seen on Dec 23, 2026');
    expect(formatSaid('2026-12-20', '2026-12-23T05:00:00Z')).toBe('Dec 20, 2026');
  });

  it('does not depend on the time zone of the machine', () => {
    expect(formatDateTime('2026-12-23T00:05:00Z')).toBe('Dec 23, 2026, 00:05 UTC');
  });
});

it('joins names without a serial comma', () => {
  expect(joinList(['A'])).toBe('A');
  expect(joinList(['A', 'B', 'C'])).toBe('A, B and C');
});
