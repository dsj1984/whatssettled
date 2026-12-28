import { describe, expect, it } from 'vitest';
import {
  abstractToHtml,
  exactToHtml,
  formatDateTime,
  formatSaid,
  inlineToHtml,
  inlineToText,
  joinList,
  paperTextToHtml,
  statementToHtml,
  wordsToHtml,
} from './text.ts';

describe('text from papers', () => {
  it('shows math, and escapes everything else', () => {
    expect(paperTextToHtml('For $n > 3$ -- a <b>bound</b>')).toMatch(
      /^For <math.*<\/math> – a &lt;b&gt;bound&lt;\/b&gt;$/,
    );
  });

  it('reads every way to mark a formula in TeX', () => {
    for (const formula of ['\\(n > 3\\)', '\\[n > 3\\]', '$$n > 3$$']) {
      expect(paperTextToHtml(`For ${formula}, yes`)).toMatch(/^For <math[^$\\]*<\/math>, yes$/);
    }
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

  it.each([
    ['5, 11, 17, \\ldots', '5, 11, 17, …'],
    ['1\\times2\\times\\cdots\\times n', '1×2×…× n'],
    ['n\\sqrt{n} \\ge \\sqrt{2n+1}', 'n√n ≥ √(2n+1)'],
    ['\\sqrt[3]{N}', '³√N'],
    ['\\left(\\frac{1+\\sqrt{5}}{2}\\right)^L', '((1+√5)/2)^L'],
    ['1+\\frac12+\\dots+\\frac1{n-2}', '1+1/2+…+1/(n−2)'],
    ['22\\frac12 + \\frac{1}n', '22 1/2 + 1/n'],
    ['n^{2/3} + x^{2n-1}', 'n^(2/3) + x²ⁿ⁻¹'],
    ['a_0 + a_{n-1}', 'a₀ + a_(n−1)'],
    ['30^\\circ', '30°'],
    ['n\\log\\log n + (\\sin^2 n)', 'n log log n + (sin² n)'],
    ['\\nosuch{x}', '\\nosuch{x}'],
  ])('writes the formula %s without TeX', (formula, text) => {
    expect(inlineToText(`$${formula}$`)).toBe(text);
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

describe('wordsToHtml', () => {
  it('draws the marks that people use beside a statement in code', () => {
    const text =
      '**A name.** See `f$x` and [a page](https://example.org/a) \\cite{Ab12}.\n\nIt is worth \\$5:\n- one\n- two';
    expect(wordsToHtml(text)).toBe(
      '<p><b>A name.</b> See <code>f$x</code> and a page [Ab12].</p><p>It is worth $5:</p><ul><li>one</li><li>two</li></ul>',
    );
  });

  it('lets no HTML through', () => {
    const html = wordsToHtml('<script> **<b>** `<i>`');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<i>');
  });
});

it('makes the sentences of an abstract that ask stand out', () => {
  const pieces = [
    { text: 'We count.', asks: false },
    { text: 'Is it $1$?', asks: true },
  ];
  expect(abstractToHtml(pieces)).toMatch(/^<p>We count\. <b>Is it <math.*<\/math>\?<\/b><\/p>$/);
});

describe('statementToHtml', () => {
  it('gives a formula a line and its number, and keeps the paragraph around it', () => {
    const html = statementToHtml(
      'Let $x$ be\n\n \\begin{equation}\n x=1.\n\\tag{2}\n\\end{equation} \nas in Eq. (2).\n\nNext <b>one</b>.',
    );
    expect(html).toMatch(/^<p>Let <math.*<p><span class="formula".*<span>\(2\)<\/span><\/span>/s);
    expect(html).toContain('display="block"');
    expect(html).toMatch(/as in Eq\. \(2\)\.<\/p><p>Next &lt;b&gt;one&lt;\/b&gt;\.<\/p>$/);
  });

  it('draws the letters that browsers would show without their style', () => {
    const html = statementToHtml(
      '$\\mathbb{R}, \\mathbb{E}, \\mathcal{N}, \\mathcal{L}, \\mathbf{v}$',
    );
    for (const letter of ['ℝ', '𝔼', '𝒩', 'ℒ', '𝐯']) expect(html).toContain(`>${letter}</mi>`);
  });

  it('reads every way to write a formula, and shows what it can not read', () => {
    expect(statementToHtml('\\(a\\) and \\[b\\] and $$c$$').match(/<math/g)).toHaveLength(3);
    expect(statementToHtml('$T &gt; 0$ &lt;b&gt;')).toMatch(/<mo>&gt;<\/mo>.*&lt;b&gt;<\/p>$/s);
    expect(statementToHtml('$\\nosuch{<x>}$')).toBe('<p><code>$\\nosuch{&lt;x&gt;}$</code></p>');
  });
});

describe('exactToHtml', () => {
  it('gives a long formula a line of its own, with the mark that follows it', () => {
    const long = '2I(C{:}D)\\le I(A{:}B)+I(A{:}CD)+3I(C{:}D|A)+I(C{:}D|B)';
    const html = exactToHtml(`Is $${long}$? Let $n \\ge 3$.`);
    expect(html.match(/class="formula"/g)).toHaveLength(1);
    expect(html).toMatch(/\?<\/mo><\/mrow>.*<\/math><\/span> Let <math/);
  });
});
