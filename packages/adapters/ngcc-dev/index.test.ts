import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const page = (name: string, folder: string, change = (body: string) => body) => ({
  name: `${folder}/${name}.html`,
  url: `https://ngcc.dev/${folder}/${name}.html`,
  body: change(readFileSync(path.join(import.meta.dirname, 'fixtures', `${name}.html`), 'utf8')),
  context: {},
});
const competition = (change?: (body: string) => string) => page('index', 'reports', change);
const onRamp = page('on-ramp', 'nist');

describeAdapterContract(adapter, {
  fixtures: [competition(), onRamp],
  unknownStatus: competition((body) => body.replace('status-confirmed', 'status-disputed')),
});

const records = [competition(), onRamp].flatMap((item) => readItem(adapter, item));
function factsOf(id: string) {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`no record ${id}`);
  return emitFacts(adapter, record);
}

describe('ngcc-dev', () => {
  it('counts a confirmed serious finding about the design as an attack', () => {
    const values = records.map((record) => emitFacts(adapter, record).positions[0]);
    const attack = values.find((position) => position?.value === 'attack_reported');
    expect(attack?.original_word).toMatch(/^\d+ confirmed design findings?, severity up to /);
    expect(attack?.asserted_at).toMatch(/^2026-/);
    expect(values.some((position) => position?.value === 'flaws_reported')).toBe(true);
  });

  it('does not count mistakes in the code, unproven leads or withdrawn findings as attacks', () => {
    const finding = { id: 'x-1', severity: 'critical', status: 'confirmed', scope: 'design' };
    const read = (change: object) => {
      const [record] = records;
      if (!record) throw new Error('no record');
      const findings = [{ ...finding, date: '2026-10-01', ...change }];
      const changed = { ...record, fields: { ...record.fields, findings } };
      return emitFacts(adapter, changed).positions[0]?.value;
    };
    expect(read({})).toBe('attack_reported');
    expect(read({ scope: 'implementation' })).toBe('flaws_reported');
    expect(read({ status: 'lead' })).toBe('flaws_reported');
    expect(read({ severity: 'medium' })).toBe('flaws_reported');
    expect(read({ status: 'withdrawn' })).toBe('no_attack_listed');
  });

  it('names a scheme by its number, or by its name on the list of NIST', () => {
    expect(factsOf('kem-05').page).toMatchObject({
      key: 'ngcc:kem-05',
      title: 'BIKE-MLThre key encapsulation scheme',
    });
    expect(factsOf('HAWK').page).toMatchObject({
      key: 'scheme:hawk',
      title: 'HAWK signature scheme',
    });
  });

  it('keeps no title of a finding, because the site gives no license', () => {
    expect(JSON.stringify(records)).not.toContain('Title left out');
  });

  it('stops when a page no longer lists candidates', () => {
    expect(() =>
      readItem(
        adapter,
        competition(() => '<p>Moved</p>'),
      ),
    ).toThrow('no candidates');
  });
});
