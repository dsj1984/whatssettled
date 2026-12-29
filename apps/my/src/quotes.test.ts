import { describe, expect, it } from 'vitest';
import { checkQuote, isPublic, textOf } from './quotes.ts';

const long = 'Some words on a page. '.repeat(40);
const answering = (pages: Record<string, Response>) =>
  (async (address: string) => pages[address] ?? new Response('', { status: 404 })) as typeof fetch;
const page = (text: string, type = 'text/html; charset=utf-8') =>
  new Response(text, { headers: { 'Content-Type': type } });

describe('isPublic', () => {
  it.each([
    ['https://arxiv.org/abs/1', true],
    ['http://127.0.0.1/', false],
    ['http://[::1]/', false],
    ['http://2130706433/', false],
    ['http://localhost/', false],
    ['http://printer.local/', false],
    ['https://a.example:8443/', false],
    ['https://user:pass@a.example/', false],
    ['ftp://a.example/', false],
  ])('%s: %s', (address, is) => {
    expect(isPublic(new URL(address))).toBe(is);
  });
});

describe('textOf', () => {
  it('reads the words that a person sees', () => {
    const html =
      '<style>p{}</style><p>It&#8217;s <b>pro</b>ved &amp; done</p><script>no()</script>';
    expect(textOf(html).replace(/\s+/g, ' ').trim()).toBe('It’s proved & done');
  });
});

it.each(['<script>', '<!--', '<a ', '<', '&#', '</svg'])(
  'is not held up by a page full of %s',
  (piece) => {
    const start = performance.now();
    textOf(piece.repeat(3_000_000 / piece.length));
    expect(performance.now() - start).toBeLessThan(2000);
  },
);

describe('checkQuote', () => {
  const at = 'https://a.example/x';
  it.each([
    [
      'found',
      'It was proved in 1999.',
      page(`<p>${long}</p><p>It was <i>proved</i>\n in 1999.</p>`),
    ],
    ['missing', 'It was refuted.', page(`<p>${long}</p>`)],
    ['not_checked', 'It was refuted.', page('<div id="app"></div>')],
    ['not_checked', 'for all $n$', page(`<p>${long}</p>`)],
    ['not_checked', 'It was proved.', page('%PDF', 'application/pdf')],
    ['not_checked', 'It was proved.', new Response('', { status: 403 })],
    ['no_page', 'It was proved.', new Response('', { status: 404 })],
  ])('%s', async (state, quote, response) => {
    expect(await checkQuote(answering({ [at]: response }), at, quote)).toBe(state);
  });

  it('follows a page that moved, but not to a private address', async () => {
    const moved = (to: string) => new Response(null, { status: 302, headers: { Location: to } });
    const there = { 'https://a.example/y': page(`${long} Here.`) };
    expect(await checkQuote(answering({ [at]: moved('/y'), ...there }), at, 'Here.')).toBe('found');
    const inside = { [at]: moved('http://10.0.0.1/'), 'http://10.0.0.1/': page(`${long} Here.`) };
    expect(await checkQuote(answering(inside), at, 'Here.')).toBe('not_checked');
  });

  it('takes a page that does not answer as not checked', async () => {
    const failing = (async () => {
      throw new TypeError('no');
    }) as unknown as typeof fetch;
    expect(await checkQuote(failing, at, 'Here.')).toBe('not_checked');
  });
});
