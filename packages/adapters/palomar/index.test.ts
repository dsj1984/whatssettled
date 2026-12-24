import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'page-00000.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/results.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"registered"', '"withdrawn"') },
});

const records = readItem(adapter, item);

describe('palomar', () => {
  it('reads an entry as a proof that somebody submitted and Palomar checked', () => {
    const beal = records.find((record) => record.native_id === 'PALOMAR-2026-12-19-000279');
    expect(beal && emitFacts(adapter, beal)).toMatchObject({
      claims: [{ actor_ids: ['mark-prizmic'], actor_role: 'submitter' }],
      evidence: [{ external_id: 'PALOMAR-2026-12-19-000279', kind: 'lean_proof' }],
      assertions: [
        { dimension: 'claimed', actor_id: 'palomar-registry' },
        { dimension: 'formalized', value: 'full_proof' },
        { dimension: 'machine_checked', value: 'passed', actor_id: 'palomar-registry' },
      ],
    });
  });

  it('says when a statement relies on more than the standard library', () => {
    const qualified = records.find((record) => record.fields.trust === 'qualified');
    const facts = qualified && emitFacts(adapter, qualified);
    expect(facts?.assertions.at(-1)?.method_detail).toContain('outside Mathlib');
  });

  it('never keeps a mail address from a name', () => {
    expect(item.body).toContain('a.person@example.org');
    expect(JSON.stringify(records)).not.toContain('example.org');
    expect(records.some((record) => String(record.fields.authors) === 'A. Person')).toBe(true);
  });
});
