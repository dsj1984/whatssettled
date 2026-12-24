import { describe, expect, it } from 'vitest';
import { firstTable, htmlToText } from './html.ts';

describe('text from a web page', () => {
  it('is one line without tags, footnotes and codes for characters', () => {
    const cell =
      '<p>For adults<sup>1</sup> with</p>\n<ul><li>one&nbsp;kind &amp;</li><li>an&#8217;other</li></ul>';
    expect(htmlToText(cell)).toBe('For adults with one kind & an’other');
  });

  it('reads each code once', () => {
    expect(htmlToText('a &amp;lt; b')).toBe('a &lt; b');
  });
});

describe('the first table of a page', () => {
  it('has its head as the first row', () => {
    const page =
      '<table class="x"><thead><tr><th>Name</th><th scope="col">Day</th></tr></thead><tbody><tr><td><b>A</b></td><td></td></tr></tbody></table><table><tr><td>No</td></tr></table>';
    expect(firstTable(page)).toEqual([
      ['Name', 'Day'],
      ['<b>A</b>', ''],
    ]);
  });

  it('is empty where there is none, and refuses merged cells', () => {
    expect(firstTable('<p>Nothing</p>')).toEqual([]);
    expect(firstTable('<table><tr><td colspan="1">A</td></tr></table>')).toEqual([['A']]);
    expect(() => firstTable('<table><tr><td colspan="2">A</td></tr></table>')).toThrow(
      'merged cells',
    );
  });
});
