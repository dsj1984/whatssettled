import { describe, expect, it } from 'vitest';
import { bibtex, embedCode } from './cite.ts';

describe('bibtex', () => {
  it('names the entry, the state of the data and the address that never changes', () => {
    expect(
      bibtex({ id: 'P7', title: 'Birch and Swinnerton-Dyer' }, '2026-12-25T15:57:00Z'),
    ).toBe(`@misc{whatssettled-P7,
  author = {{What's Settled}},
  title = {{Birch and Swinnerton-Dyer}},
  year = {2026},
  note = {Entry P7, data of 2026-12-25},
  url = {https://whatssettled.com/p/P7}
}`);
  });

  it('keeps TeX from reading a title as commands', () => {
    const entry = bibtex(
      { id: 'P1', title: String.raw`100% of {x_1} & \in ~ $S_3$^` },
      '2026-12-25',
    );
    expect(entry).toContain(
      String.raw`100\% of \{x\_1\} \& \textbackslash{}in \textasciitilde{} \$S\_3\$\textasciicircum{}`,
    );
  });
});

describe('embedCode', () => {
  it('links the badge to the page, and a title cannot break out of it', () => {
    const code = embedCode({ id: 'P7', title: '"><script>' });
    expect(code).toContain('<a href="https://whatssettled.com/p/P7">');
    expect(code).toContain('src="https://whatssettled.com/api/v1/problems/P7/badge.svg"');
    expect(code).not.toContain('<script>');
  });
});
