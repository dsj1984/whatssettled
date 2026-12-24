import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter, riskOf } from './index.ts';

// The archive without its texts, which quote the IPCC, and with a third of its diagrams.
const item = {
  name: 'embers_archive_2024_1.1.0.json',
  url: 'https://zenodo.org/records/14042935',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/embers.json'), 'utf8'),
  context: { commit: '14042935' },
};
const unknownStatus = { ...item, body: item.body.replace('"VH"', '"VVH"') };

describeAdapterContract(adapter, { fixtures: [item], unknownStatus });

const records = new Map(readItem(adapter, item).map((record) => [record.native_id, record]));
function factsOf(id: string) {
  const record = records.get(id);
  if (!record) throw new Error(`No record ${id}`);
  return emitFacts(adapter, record);
}

describe('ipcc-embers', () => {
  it('puts what every report says about a reason for concern on one page', () => {
    const facts = factsOf('rfc-2');
    const { positions, statements } = facts;
    // The first reports called it "Extreme climate events".
    expect(facts).toMatchObject({ page: { title: 'Climate risk: Extreme weather events' } });
    const rows = statements[0]?.context_json.facts as { name: string; value: string }[];
    expect(rows.map(({ name }) => name)).toEqual([
      'Third Assessment Report (2001)',
      'Smith and others, an update of the Fourth Assessment Report (2009)',
      'Fifth Assessment Report (2014)',
      'Special Report on 1.5 °C (2018)',
      'Sixth Assessment Report (2022), low adaptation',
    ]);
    expect(rows[2]?.value).toContain('high risk is reached between 1.11 °C and 1.83 °C');
    // The page takes the rating of the newest report. The one before said medium.
    expect(positions).toMatchObject([
      { value: 'assessed_high', original_word: 'high confidence', asserted_at: '2022' },
    ]);
  });

  it('gives a risk one page, whatever the level of adaptation', () => {
    const { positions, statements } = factsOf('group-29');
    expect(statements[0]?.body).toBe(
      'With low adaptation, the risk goes from moderate to high between 1 °C and 1.2 °C of global warming above pre-industrial levels. With medium adaptation, the risk goes from moderate to high between 1.2 °C and 1.4 °C of global warming above pre-industrial levels.',
    );
    // The least sure of the two counts, and both are shown.
    expect(positions[0]).toMatchObject({
      value: 'assessed_medium',
      original_word: 'high confidence (low adaptation); medium confidence (medium adaptation)',
    });
  });

  it('says when the warming is that of the sea surface', () => {
    expect(factsOf('ember-16').statements[0]?.body).toBe(
      'The risk goes from moderate to high between 0.4 °C and 0.6 °C of warming of the sea surface above pre-industrial levels.',
    );
  });

  it('leaves out health, replaced diagrams, other measures and risks without a rated step', () => {
    for (const id of [
      'group-54', // heat and death
      'ember-15', // mangroves, assessed again a year later
      'ember-203', // measured against carbon dioxide
      'group-11', // measured against land used for bioenergy
      'ember-128', // never reaches high risk
    ]) {
      expect(records.has(id), id).toBe(false);
    }
  });

  it('takes the level of adaptation out of a name, and nothing else', () => {
    const name = (longname: string) => riskOf({ id: 1, longname, scenariogroup_id: 2 }).name;
    expect(name('Europe: inland flooding risks - low to medium adaptation')).toBe(
      'Europe: inland flooding risks',
    );
    expect(name('North America: alpine skiing - with adaptation')).toBe(
      'North America: alpine skiing',
    );
    expect(name('Europe: coastal flooding risks with high adaptation')).toBe(
      'Europe: coastal flooding risks',
    );
    expect(name('Food security - SSP1')).toBe('Food security');
    expect(name('Arctic: ocean, sea ice, permafrost - human and natural systems')).toBe(
      'Arctic: ocean, sea ice, permafrost - human and natural systems',
    );
  });
});
