import { compareText } from '@whatssettled/core';

/**
 * A title names the problem and leaves its status to the data. Some files add a
 * remark such as "— disproved" or "(2002; proved by Noel, Reed and Wu 2015)".
 */
export function cleanTitle(title: string): string {
  const verdict = '(?:dis)?(?:proved|proven)|solved|refuted|settled|resolved';
  return title
    .replace(new RegExp(String.raw`\s+[—–-]\s+(?:${verdict})\b.*$`, 'iu'), '')
    .replace(new RegExp(String.raw`\s*;\s*(?:${verdict})\b[^)]*(?=\))`, 'giu'), '')
    .replace(new RegExp(String.raw`\s*\((?:${verdict})\b[^)]*\)`, 'giu'), '')
    .replace(/(?<![\p{L}\p{N}*])\*([^*\s][^*]*)\*(?![\p{L}\p{N}*])/gu, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function words(name: string): string {
  return name.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** What readers see for one statement of a problem, from its Lean name. */
export function labelOf(leanName: string, role: string, onlyMain: boolean): string {
  const marker = role === 'variant' ? '.variants.' : '.parts.';
  const at = leanName.indexOf(marker);
  if (role === 'main' || at === -1) {
    return onlyMain ? 'Main statement' : words(leanName.split('.').at(-1) ?? leanName);
  }
  const rest = leanName
    .slice(at + marker.length)
    .split('.')
    .filter((part) => part !== 'parts' && part !== 'variants')
    .map(words)
    .join(', ');
  return role === 'variant' ? `Variant: ${rest}` : `Part ${rest}`;
}

const ROLE_ORDER = ['main', 'part', 'variant', 'special_case', 'generalization'];
const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];

/** Main statements first, then parts in their own order, then variants by name. */
export function compareStatements(
  a: { readonly role: string; readonly name: string },
  b: { readonly role: string; readonly name: string },
): number {
  const numeral = (name: string) => ROMAN.indexOf(name.split('.').at(-1) ?? '');
  return (
    ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) ||
    (a.role === 'part' ? numeral(a.name) - numeral(b.name) : 0) ||
    compareText(a.name, b.name)
  );
}
