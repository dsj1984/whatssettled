import { HttpError } from '@whatssettled/adapter-kit';
import { describe, expect, it } from 'vitest';
import { articleExcerpt, createArticleReader } from './article.ts';
import { articleText } from './article-text.ts';
import { ReferenceUnavailable } from './references.ts';

const math = (tex: string) =>
  `<math class="x" data-mw='${JSON.stringify({ name: 'math', body: { extsrc: tex } }).replaceAll('<', '&lt;')}'><mi>?</mi></math>`;

const PAGE = `
<ul><li>Part of a series</li></ul>
<table data-mw='{"parts":["<p>A box</p>"]}'><tr><td>Box</td></tr></table>
<p id="a">The <style data-x="1">.a > b{color:red}</style><b>theorem</b> says that ${math('a < b^2')} holds for x<sup>2</sup> &amp; y<sub>i</sub>.<sup class="mw-ref reference"><a>[1]</a></sup></p>
<h2 id="Statement">Statement</h2>
<ul><li>First case</li></ul>
<h2 id="References">References</h2><ul><li>A book</li></ul>`;

describe('articleText', () => {
  it('keeps prose and formulas, and leaves out boxes, notes and references', () => {
    expect(articleText(PAGE)).toBe(
      'The theorem says that $a < b^2$ holds for x^{2} & y_{i}.\n# Statement\nFirst case',
    );
  });

  it('gives nothing for a page that lists what a name can mean', () => {
    expect(articleText(`<p>May refer to:</p><table class="dmbox-disambig"></table>`)).toBeNull();
    expect(articleText('<div>Nothing here</div>')).toBeNull();
  });
});

it('adds the passage that names a theorem when the opening does not', () => {
  const text = `${'a'.repeat(6000)} Smith's lemma says so. ${'b'.repeat(6000)}`;
  expect(articleExcerpt(text, "Smith's lemma (algebra)")).toContain("Smith's lemma says so.");
  expect(articleExcerpt(text, 'Another lemma')).toHaveLength(5000);
});

describe('createArticleReader', () => {
  const failing = (status: number) =>
    createArticleReader({
      get: async (url) => {
        throw new HttpError(status, url);
      },
    });

  it('reads the page and not the API', async () => {
    const asked: string[] = [];
    const reader = createArticleReader({
      get: async (url) => {
        asked.push(url);
        return { body: PAGE } as never;
      },
    });
    const url = "https://en.wikipedia.org/wiki/Hurwitz's_theorem_(complex_analysis)#Proof";
    expect(await reader.readArticle(url)).toContain('First case');
    expect(asked).toEqual(["https://en.wikipedia.org/wiki/Hurwitz's_theorem_(complex_analysis)"]);
  });

  it('tells a page that is gone from one that did not answer', async () => {
    const url = 'https://en.wikipedia.org/wiki/Gone';
    expect(await failing(404).readArticle(url)).toBeNull();
    await expect(failing(503).readArticle(url)).rejects.toThrow(ReferenceUnavailable);
  });
});
