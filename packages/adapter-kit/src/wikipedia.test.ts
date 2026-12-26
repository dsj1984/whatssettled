import { expect, it } from 'vitest';
import { wikiRows } from './wikipedia.ts';

it('gives a cell to every row that it stands beside', () => {
  const page = `<table class="infobox"><tr><td>No</td></tr></table>
    <table class="wikitable sortable">
      <tr><th>Year</th><th>Film</th><th>By</th></tr>
      <tr><td rowspan="2">1919</td><td>A<sup class="mw-ref reference"><a>[1]</a></sup></td><td>X</td></tr>
      <tr><td>B</td><td rowspan="2">Y</td></tr>
      <tr><td>1920</td><td>C</td></tr>
    </table>`;
  expect(wikiRows(page)).toEqual([
    ['Year', 'Film', 'By'],
    ['1919', 'A', 'X'],
    ['1919', 'B', 'Y'],
    ['1920', 'C', 'Y'],
  ]);
});
