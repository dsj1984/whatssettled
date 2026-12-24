import { expect, it } from 'vitest';
import { addresses, problemsIn } from './check-dist.ts';

const known = new Set(
  ['index.html', 'about.html', 'p/P7-é.html', '_astro/a.js'].flatMap(addresses),
);

it('accepts links to pages, files, anchors, queries and other sites', () => {
  const html = `<a href="/">x</a> <a href="/about?a=1&amp;b=2#c">x</a> <a href="/p/P7-%C3%A9">x</a>
    <a href="https://example.org/nowhere">x</a> <a href="//example.org/x">x</a>
    <script type="module" src="/_astro/a.js"></script>
    <script type="application/ld+json">{}</script>`;
  expect(problemsIn('index.html', html, known)).toEqual([]);
});

it('reports broken links and inline scripts', () => {
  const html = '<a href="/abuot">x</a><a href="/about.html">x</a><script>alert(1)</script>';
  expect(problemsIn('index.html', html, known)).toEqual([
    'index.html links to /abuot',
    'index.html links to /about.html',
    'index.html has an inline script: <script>',
  ]);
});
