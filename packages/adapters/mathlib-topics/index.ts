import { defineLeanLibrary } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';
import { subjectOf } from './subjects.ts';

/** Folders about the proof assistant itself, and not about mathematics. */
const TOOLS = new Set(['Control', 'Deprecated', 'Lean', 'Tactic', 'Testing', 'Util']);

/**
 * The library of the Lean proof assistant, with a page for each of its files on mathematics.
 * A file is about one topic and says so in its heading. Its theorems are listed on the page.
 */
export const adapter = defineLeanLibrary({
  manifest,
  parserVersion: '1',
  keyPrefix: 'mathlib-topic',
  root: 'Mathlib',
  isKept: (path) => path.includes('/') && !TOOLS.has(path.split('/')[0] ?? ''),
  prefix: 'msc:',
  subjectOf,
  guards: { minRecords: 5500, maxChangePct: 5, maxGonePct: 5 },
});
