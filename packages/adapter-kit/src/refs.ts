import type { ExternalRef } from './facts.ts';

/** Turns a link into the most specific identifier it contains. */
export function refFromUrl(url: string, relation: ExternalRef['relation']): ExternalRef {
  const found = (scheme: ExternalRef['scheme'], value: string) => ({ scheme, value, relation });
  const palomar = /palomar-registry\.org\/.*?(PALOMAR-\d{4}-\d{2}-\d{2}-\d{6})/.exec(url)?.[1];
  if (palomar) return found('palomar', palomar);
  const doi = /doi\.org\/(10\.\d{4,9}\/[^\s?#]+)/.exec(url)?.[1];
  if (doi) return found('doi', decodeURIComponent(doi).toLowerCase());
  const arxiv = /arxiv\.org\/(?:abs|pdf|html)\/([a-z-]+(?:\.[A-Z]{2})?\/\d{7}|\d{4}\.\d{4,5})/.exec(
    url,
  )?.[1];
  if (arxiv) return found('arxiv', arxiv);
  const oeis = /oeis\.org\/(A\d{6})/.exec(url)?.[1];
  if (oeis) return found('oeis', oeis);
  const erdos = /erdosproblems\.com\/(\d+)/.exec(url)?.[1];
  if (erdos) return found('erdos', erdos);
  return found('url', url);
}
