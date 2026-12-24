import type { EvidenceInput, ExternalRef } from './facts.ts';

/** Registries whose links carry an identifier, and how to find it in the path and query. */
const IDENTIFIERS: readonly {
  readonly scheme: ExternalRef['scheme'];
  readonly host: string;
  readonly find: (url: URL) => string | undefined;
}[] = [
  {
    scheme: 'palomar',
    host: 'palomar-registry.org',
    find: (url) => /PALOMAR-\d{4}-\d{2}-\d{2}-\d{6}/.exec(url.pathname + url.search)?.[0],
  },
  {
    scheme: 'doi',
    host: 'doi.org',
    find: (url) => /^\/(10\.\d{4,9}\/.+)$/.exec(decode(url.pathname))?.[1]?.toLowerCase(),
  },
  {
    scheme: 'arxiv',
    host: 'arxiv.org',
    find: (url) =>
      /^\/(?:abs|pdf|html)\/([a-z-]+(?:\.[A-Z]{2})?\/\d{7}|\d{4}\.\d{4,5})/.exec(url.pathname)?.[1],
  },
  { scheme: 'oeis', host: 'oeis.org', find: (url) => /^\/(A\d{6})/.exec(url.pathname)?.[1] },
  {
    scheme: 'erdos',
    host: 'erdosproblems.com',
    find: (url) => /^\/(\d+)/.exec(url.pathname)?.[1],
  },
];

function decode(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** Turns a link into the most specific identifier it contains. */
export function refFromUrl(link: string, relation: ExternalRef['relation']): ExternalRef {
  const url = URL.parse(link);
  for (const { scheme, host, find } of IDENTIFIERS) {
    if (url?.hostname !== host && !url?.hostname.endsWith(`.${host}`)) continue;
    const value = find(url);
    if (value) return { scheme, value, relation };
  }
  return { scheme: 'url', value: link, relation };
}

/** The DOI of the paper that a piece of evidence is, or that reports it. */
export function doiOfEvidence({ url, details_json }: Pick<EvidenceInput, 'url' | 'details_json'>) {
  if (typeof details_json.doi === 'string') return details_json.doi;
  const { scheme, value } = refFromUrl(url, 'same');
  return scheme === 'doi' ? value : null;
}
