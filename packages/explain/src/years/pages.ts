import { htmlToText } from '@whatssettled/adapter-kit';

const TIMEOUT_MS = 20_000;
/** This site forbids programs. */
const CLOSED = new Set(['erdosproblems.com', 'www.erdosproblems.com']);

/** The text of a page, or null. Read once, only to look for a quote in it, and never stored. */
export async function readPage(url: string): Promise<string | null> {
  const address = URL.parse(url);
  if (address?.protocol !== 'https:' || CLOSED.has(address.hostname)) return null;
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; reference-check)' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const isText = /html|text/.test(response.headers.get('content-type') ?? '');
    return response.ok && isText ? htmlToText(await response.text()) : null;
  } catch {
    return null;
  }
}
