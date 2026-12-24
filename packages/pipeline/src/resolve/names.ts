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

/** Lean names use underscores and capitals where people put spaces. */
function words(name: string): string {
  return name
    .replace(/_+/g, ' ')
    .replace(/(?<=[a-z])(?=[A-Z])/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** What readers see for one statement of a problem, from its Lean name. */
export function labelOf(leanName: string, role: string, onlyMain: boolean): string {
  if (role === 'main' && onlyMain) return 'Main statement';
  const marker = role === 'variant' ? '.variants.' : '.parts.';
  const at = leanName.indexOf(marker);
  if (role === 'main' || at === -1) {
    return capitalize(words(leanName.split('.').at(-1) ?? leanName));
  }
  const rest = leanName
    .slice(at + marker.length)
    .split('.')
    .filter((part) => part !== 'parts' && part !== 'variants')
    .map(words)
    .join(', ');
  return role === 'variant' ? `Variant: ${rest}` : `Part ${rest}`;
}

function capitalize(text: string): string {
  return text.slice(0, 1).toUpperCase() + text.slice(1);
}

/** Adds the namespace to labels that would otherwise be the same, such as two weak forms. */
export function distinctLabels(
  items: readonly { readonly name: string; readonly label: string }[],
): string[] {
  return items.map(({ name, label }) => {
    if (items.filter((other) => other.label === label).length === 1) return label;
    const namespace = name
      .replace(/\.(?:parts|variants)\..*$/, '.')
      .split('.')
      .at(-2);
    return namespace ? `${label} (${words(namespace)})` : label;
  });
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
