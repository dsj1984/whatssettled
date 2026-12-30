import { stands } from '@whatssettled/core/quotes';
import type { QuoteState } from './desk/rules.ts';

// Opens the page that an answer names and looks for the quoted words. An agent can invent a
// quote, and this is the cheapest way to notice.

const MOST_BYTES = 3_000_000;
const MOST_STEPS = 4;
/** Less text than this is a page that a browser fills, or a wall. */
const LEAST_TEXT = 500;

/** Only public websites by name. The address comes from a stranger. */
export function isPublic({ protocol, hostname, port, username, password }: URL): boolean {
  return (
    /^https?:$/.test(protocol) &&
    !port &&
    !username &&
    !password &&
    /\.[a-z][a-z0-9-]+$/i.test(hostname) &&
    !/\.(?:local|internal|localhost|test|home|lan)$/i.test(hostname)
  );
}

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
};

/** Parts that nobody sees. */
const UNSEEN = new Set(['script', 'style', 'noscript', 'svg', 'template']);
/** Tags inside a word or sentence, which leave no gap. */
const INLINE = new Set('a b i em strong span sup sub cite abbr mark small u wbr'.split(' '));

/**
 * The words of a page, only to compare a quote with. Never shown to anybody. Goes over the page
 * once: a pattern that looks for an end that never comes could be kept busy for minutes.
 */
export function textOf(html: string): string {
  const lower = html.toLowerCase();
  const parts: string[] = [];
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    if (open < 0) break;
    parts.push(html.slice(at, open));
    const isComment = html.startsWith('<!--', open);
    const end = html.indexOf(isComment ? '-->' : '>', open);
    // What never ends hides the rest, as in a browser.
    if (end < 0) {
      at = html.length;
      break;
    }
    at = end + (isComment ? 3 : 1);
    const name = /^<\/?([a-z][a-z0-9]*)/.exec(lower.slice(open, open + 20))?.[1] ?? '';
    if (UNSEEN.has(name) && lower[open + 1] !== '/' && html[end - 1] !== '/') {
      const close = lower.indexOf(`</${name}`, at);
      at = close < 0 ? html.length : close;
    }
    if (!INLINE.has(name)) parts.push(' ');
  }
  parts.push(html.slice(at));
  return parts
    .join('')
    .replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (whole, decimal, hex, name) => {
      if (name) return NAMED[String(name).toLowerCase()] ?? whole;
      const code = decimal ? Number(decimal) : Number.parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
    });
}

async function readSome(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const charset = /charset=["']?([\w-]+)/i.exec(response.headers.get('Content-Type') ?? '')?.[1];
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(charset ?? 'utf-8');
  } catch {
    decoder = new TextDecoder();
  }
  let text = '';
  for (let size = 0; size < MOST_BYTES; ) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.length;
    text += decoder.decode(value, { stream: true });
  }
  await reader.cancel();
  return text;
}

/** The words of a page, or why we have none. */
export type Page = { text: string } | 'no_page' | 'not_checked';

export async function readPage(fetcher: typeof fetch, address: string): Promise<Page> {
  try {
    const signal = AbortSignal.timeout(10_000);
    let url = new URL(address);
    for (let step = 0; step < MOST_STEPS; step++) {
      if (!isPublic(url)) return 'not_checked';
      const response = await fetcher(url.href, {
        redirect: 'manual',
        signal,
        headers: {
          'User-Agent': 'WhatsSettled/1.0 (+https://whatssettled.com/about)',
          Accept: 'text/html, text/plain',
        },
      });
      const next = response.headers.get('Location');
      if (response.status >= 300 && response.status < 400 && next) {
        await response.body?.cancel();
        url = new URL(next, url);
        continue;
      }
      const type = response.headers.get('Content-Type') ?? '';
      if (!response.ok || !/^(?:text\/(?:html|plain)|application\/xhtml)/i.test(type)) {
        await response.body?.cancel();
        return response.status === 404 || response.status === 410 ? 'no_page' : 'not_checked';
      }
      const raw = await readSome(response);
      return { text: /plain/i.test(type) ? raw : textOf(raw) };
    }
    return 'not_checked';
  } catch {
    // Unreachable for us says nothing about the quote.
    return 'not_checked';
  }
}

/** `missing` when we could read the page and the words are not there, `no_page` when it is gone. */
export function compareQuote(page: Page, quote: string): Exclude<QuoteState, 'none'> | 'no_page' {
  if (typeof page === 'string') return page;
  if (stands(quote, page.text)) return 'found';
  // Formulas are written in many ways, so words around one cannot be compared.
  const hasFormula = /[$\\^_{}=]|[^\p{Script=Latin}\p{P}\p{N}\s]/u.test(quote);
  return page.text.trim().length < LEAST_TEXT || hasFormula ? 'not_checked' : 'missing';
}

export const checkQuote = async (fetcher: typeof fetch, address: string, quote: string) =>
  compareQuote(await readPage(fetcher, address), quote);
