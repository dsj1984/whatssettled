import { refFromUrl } from '@whatssettled/adapter-kit/refs';
import { sha256Hex } from '@whatssettled/core/hash';
import { normalizeAlias } from '@whatssettled/core/text';

// How an identifier is written down before it is looked up. The build and the
// Worker both use this file, so they always agree on where an answer is.

/** Short prefixes people use for a source, and the source's ID here. */
const PREFIXES: Readonly<Record<string, string>> = {
  erdos: 'erdos-db',
  lts: 'left-to-solve',
  fc: 'formal-conjectures',
};

const OUR_ID = /^([PSC][1-9]\d*)(?:\.v[1-9]\d*)?$/i;
const OUR_HOSTS = new Set(['whatssettled.com', 'www.whatssettled.com']);

/** `P7` for `p7`, `S21` for `S21.v2`, and null for anything that is not one of our IDs. */
export function ownId(text: string): string | null {
  return OUR_ID.exec(text)?.[1]?.toUpperCase() ?? null;
}

function fromOwnUrl(url: URL): string | null {
  const anchor = ownId(url.hash.slice(1));
  const page = /^\/p\/(P[1-9]\d*)(?=-|\/?$)/i.exec(url.pathname)?.[1];
  const resource = /^\/api\/v1\/(?:problems|statements|claims)\/([^/]+)\/?$/.exec(
    url.pathname,
  )?.[1];
  return anchor ?? ownId(page ?? resource ?? '');
}

function fromUrl(link: string): string {
  const url = URL.parse(link);
  if (!url) return link;
  if (OUR_HOSTS.has(url.hostname)) return fromOwnUrl(url) ?? link;
  const { scheme, value } = refFromUrl(link, 'same');
  if (scheme !== 'url') return `${PREFIXES[scheme] ?? scheme}:${value}`;
  // On GitHub the part after # is a line number. Elsewhere it can name the entry.
  const hash = url.hostname === 'github.com' ? '' : url.hash;
  const path = url.pathname.replace(/\/+$/, '');
  return `//${url.hostname.replace(/^www\./, '')}${path}${url.search}${hash}`;
}

/** The one spelling under which an identifier is stored. */
export function canonicalRef(input: string): string {
  const text = input.normalize('NFC').trim();
  const own = ownId(text);
  if (own) return own;
  if (/^https?:\/\//i.test(text)) return fromUrl(text);
  if (/^PALOMAR-[\d-]+$/i.test(text)) return `palomar:${text.toUpperCase()}`;
  const [, prefix = '', value = ''] = /^([a-z][a-z0-9-]*):\s*(\S.*)$/i.exec(text) ?? [];
  if (prefix === '') return text;
  const scheme = prefix.toLowerCase();
  if (scheme === 'lean') return value;
  if (scheme === 'oeis') {
    const digits = /^A?(\d{1,6})$/i.exec(value)?.[1];
    return digits ? `oeis:A${digits.padStart(6, '0')}` : text;
  }
  return `${PREFIXES[scheme] ?? scheme}:${value}`;
}

/** What entries are grouped by. Looser than an identifier, so a match is checked again. */
export function refKey(canonical: string): string {
  return normalizeAlias(canonical) || canonical.toLowerCase();
}

/** 256 files, by the first byte of the key's SHA-256. */
export function refShard(key: string): string {
  return sha256Hex(key).slice(0, 2);
}

const PROBLEMS_PER_FILE = 20;

export function problemFile(problemId: string): number {
  return Math.floor((Number(problemId.slice(1)) - 1) / PROBLEMS_PER_FILE);
}
