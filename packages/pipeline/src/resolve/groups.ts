import { compareText, sha256Hex } from '@whatssettled/core';
import { type Entry, sameRef } from './entries.ts';

/** The formal statements every problem page is built on. */
export const FORMAL_ANCHOR = 'formal-conjectures';
/** A list that numbers its problems, so the number is an identifier. */
export const NUMBER_ANCHOR = 'erdos-db';

export interface Group {
  readonly key: string;
  readonly number: string | null;
  readonly formal: Entry[];
  readonly numbered: Entry | null;
}

export function fieldText(entry: Entry, name: string): string {
  const value = entry.record.fields[name];
  return typeof value === 'string' ? value : '';
}

export function fieldList(entry: Entry, name: string): string[] {
  const value = entry.record.fields[name];
  return Array.isArray(value) ? value.filter((each) => typeof each === 'string') : [];
}

export function wordingHash(entry: Entry): string {
  const text = entry.facts.statements[0]?.identity_text ?? '';
  return sha256Hex(text.replace(/\s+/g, ' ').trim());
}

/** One group for each file of formal statements and each number. That is one problem page. */
export function groupEntries(entries: readonly Entry[]): Group[] {
  const files = new Map<string, Entry[]>();
  const numbers = new Map<string, Entry>();
  for (const entry of entries) {
    if (entry.sourceId === FORMAL_ANCHOR) {
      const file = fieldText(entry, 'file');
      files.set(file, [...(files.get(file) ?? []), entry]);
    } else if (entry.sourceId === NUMBER_ANCHOR) {
      const number = sameRef(entry, 'erdos');
      if (number) numbers.set(number, entry);
    }
  }
  const groups: Group[] = [];
  const covered = new Set<string>();
  for (const [file, formal] of files) {
    const number = formal[0] ? sameRef(formal[0], 'erdos') : null;
    if (number) covered.add(number);
    groups.push({
      key: number ? `erdos:${number}` : `${FORMAL_ANCHOR}:${file}`,
      number,
      formal,
      numbered: number ? (numbers.get(number) ?? null) : null,
    });
  }
  for (const [number, numbered] of numbers) {
    if (!covered.has(number)) groups.push({ key: `erdos:${number}`, number, formal: [], numbered });
  }
  // Numbered problems first and in order, so that a first run gives them the low IDs.
  return groups.sort(
    (a, b) =>
      Number(a.number === null) - Number(b.number === null) ||
      Number(a.number ?? 0) - Number(b.number ?? 0) ||
      compareText(a.key, b.key),
  );
}

/** The declaration a numbered file states its problem with, such as `Erdos3.erdos_3`. */
export function isWholeProblem(entry: Entry, number: string | null): boolean {
  return number !== null && entry.record.native_id.split('.').at(-1) === `erdos_${number}`;
}

/** A numbered problem has at most one main statement. The others in its file are about it. */
export function roleIn(entry: Entry, number: string | null, hasWhole: boolean) {
  const role = entry.facts.statements[0]?.role ?? 'main';
  if (number === null || role !== 'main') return role;
  return hasWhole ? 'variant' : 'part';
}
