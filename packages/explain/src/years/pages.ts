import { setTimeout as sleep } from 'node:timers/promises';
import { htmlToText } from '@whatssettled/adapter-kit';
import { extractText, getDocumentProxy } from 'unpdf';

const TIMEOUT_MS = 20_000;
/** Before the only other try, when a site says that we ask too often. */
const PAUSE_MS = 15_000;
/** This site forbids programs. */
const CLOSED = new Set(['erdosproblems.com', 'www.erdosproblems.com']);

/** The text of a page, or null. Read once, only to look for a quote in it, and never stored. */
export async function readPage(url: string): Promise<string | null> {
  const address = URL.parse(url);
  if (address?.protocol !== 'https:' || CLOSED.has(address.hostname)) return null;
  try {
    let response = await get(url);
    if (response.status === 429) {
      await sleep(PAUSE_MS);
      response = await get(url);
    }
    if (!response.ok) return null;
    const type = response.headers.get('content-type') ?? '';
    if (type.includes('pdf')) return await textOfPdf(new Uint8Array(await response.arrayBuffer()));
    return /html|text/.test(type) ? htmlToText(await response.text()) : null;
  } catch {
    return null;
  }
}

function get(url: string): Promise<Response> {
  return fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; reference-check)' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

export async function textOfPdf(bytes: Uint8Array): Promise<string> {
  const { text } = await extractText(await getDocumentProxy(bytes, { verbosity: 0 }), {
    mergePages: true,
  });
  return text;
}
