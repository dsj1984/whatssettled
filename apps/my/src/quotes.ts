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

export function textOf(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->|<(script|style|noscript|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/?(?:a|b|i|em|strong|span|sup|sub|cite|abbr|mark|small|u|wbr)\b[^>]*>/gi, '')
    .replace(/<[^>]*>/g, ' ')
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

/** `missing` when we could read the page and the words are not there, `no_page` when it is gone. */
export async function checkQuote(
  fetcher: typeof fetch,
  address: string,
  quote: string,
): Promise<Exclude<QuoteState, 'none'> | 'no_page'> {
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
      const text = /plain/i.test(type) ? raw : textOf(raw);
      if (stands(quote, text)) return 'found';
      // Formulas are written in many ways, so words around one cannot be compared.
      const hasFormula = /[$\\^_{}=]|[^\p{Script=Latin}\p{P}\p{N}\s]/u.test(quote);
      return text.trim().length < LEAST_TEXT || hasFormula ? 'not_checked' : 'missing';
    }
    return 'not_checked';
  } catch {
    // Unreachable for us says nothing about the quote.
    return 'not_checked';
  }
}
