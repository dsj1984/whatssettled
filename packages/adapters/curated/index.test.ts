import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

// The files are the source, so they are their own fixtures.
const DIR = path.resolve(import.meta.dirname, '../../../curation/evidence');
const CAP = 100;

const items = readdirSync(DIR)
  .filter((name) => name.endsWith('.yaml'))
  .map((name) => ({
    name,
    url: `curation/evidence/${name}`,
    body: readFileSync(path.join(DIR, name), 'utf8'),
    context: {},
  }));
const [first] = items;
if (!first) throw new Error('curation/evidence is empty');

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...first, body: first.body.replace(/found: \w+/, 'found: looks_fine') },
  complete: true,
});

const entry = (more: string) => ({
  ...first,
  body: `- id: demo\n  title: Demo\n  url: https://a.example\n  read_on: '2026-12-24'\n${more}`,
});
const FINDING = "  findings: [{ by: A. Reader, found: disputed, on: '2026-12-01' }]\n";

describe('curated', () => {
  const records = items.flatMap((item) => readItem(adapter, item));

  it(`holds no more than ${CAP} entries. Past that an adapter is missing`, () => {
    expect(records.length).toBeLessThanOrEqual(CAP);
  });

  it('turns a repeated check into a check and a repeat by the person who ran it', () => {
    const sphere = records.find((record) => record.native_id === 'sutherland-openai-exotic-sphere');
    expect(sphere && emitFacts(adapter, sphere)).toMatchObject({
      claims: [
        { same_as: 'openai-math:381#lean:SmoothPoincare', about: [{ effect: 'disproves' }] },
      ],
      assertions: [
        { dimension: 'machine_checked', value: 'passed', actor_id: 'andrew-sutherland' },
        { dimension: 'replicated', value: 'passed', actor_id: 'andrew-sutherland' },
      ],
    });
  });

  it('gives one claim one title, because readers see it', () => {
    const titles = new Map<string, Set<string>>();
    for (const record of records) {
      for (const { same_as, title } of emitFacts(adapter, record).claims ?? []) {
        if (same_as) titles.set(same_as, (titles.get(same_as) ?? new Set()).add(title));
      }
    }
    expect([...titles.values()].filter((each) => each.size > 1)).toEqual([]);
  });

  it('is due again after 90 days unless the entry says otherwise', () => {
    const due = (more: string) =>
      readItem(adapter, entry(`  same_as: a:1#x\n${more}${FINDING}`))[0]?.fields.recheck_after;
    expect(due('')).toBe('2027-03-24');
    expect(due("  recheck_after: '2027-01-01'\n")).toBe('2027-01-01');
  });

  it('needs either another claim or somebody who made this one', () => {
    expect(() => readItem(adapter, entry(FINDING))).toThrow('same_as');
    expect(() => readItem(adapter, entry(`  same_as: a:1#x\n  by: [B]\n${FINDING}`))).toThrow();
  });
});
