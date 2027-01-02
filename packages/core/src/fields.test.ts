import { expect, it } from 'vitest';
import { OPEN_FIELDS, placeOfCode, placeOfOwnField, placeOfSubfield } from './fields.ts';
import { followsMedicalRules, isMedicalSubject } from './medical.ts';

it('files a part that OpenAlex lacks under the field that it belongs to', () => {
  const place = placeOfOwnField('systems');
  expect(place).toMatchObject({
    field: '17',
    tier: 'computational',
    rows: [
      { id: 'computer-science', parent_id: null, openalex_id: 'fields/17' },
      { id: 'computer-science/systems', parent_id: 'computer-science', openalex_id: null },
    ],
  });
  expect(OPEN_FIELDS.has(place?.field ?? '')).toBe(true);
  expect(placeOfOwnField('astrology')).toBeNull();
});

it('has artificial intelligence as a field, which OpenAlex files under computer science', () => {
  const place = placeOfSubfield('1702');
  expect(place).toMatchObject({
    field: 'artificial-intelligence',
    rows: [{ id: 'artificial-intelligence', parent_id: null, openalex_id: 'subfields/1702' }],
  });
  expect(OPEN_FIELDS.has(place?.field ?? '')).toBe(true);
});

it('has history as a field with parts of our own, and archaeology beside it', () => {
  expect(placeOfSubfield('1202')?.rows).toMatchObject([{ id: 'history' }]);
  expect(placeOfOwnField('manuscripts')?.rows).toMatchObject([
    { id: 'history' },
    { id: 'history/manuscripts', parent_id: 'history' },
  ]);
  expect(placeOfSubfield('1204')).toMatchObject({ field: 'archaeology', tier: 'interpretive' });
  expect(OPEN_FIELDS.has('history')).toBe(true);
});

it('has linguistics as one field, which OpenAlex files in two places', () => {
  for (const subfield of ['1203', '3310'])
    expect(placeOfSubfield(subfield)?.rows).toMatchObject([
      { id: 'linguistics' },
      { id: 'linguistics/language-use' },
    ]);
  expect(OPEN_FIELDS.has('linguistics')).toBe(true);
  // Scholars argue for a reading of a script, and test a rule of grammar.
  expect(placeOfOwnField('writing-systems')).toMatchObject({
    field: 'decipherment',
    tier: 'interpretive',
    rows: [{ id: 'decipherment' }, { id: 'decipherment/writing-systems' }],
  });
  expect(placeOfOwnField('grammar')?.tier).toBe('empirical');
});

it('has astronomy as a field with parts, which OpenAlex files under physics', () => {
  expect(placeOfCode('3103')).toMatchObject({
    field: 'astronomy',
    rows: [{ id: 'astronomy', parent_id: null, openalex_id: 'subfields/3103' }],
  });
  expect(placeOfCode('own:cosmology')).toMatchObject({
    field: 'astronomy',
    tier: 'empirical',
    rows: [{ id: 'astronomy' }, { id: 'astronomy/cosmology', parent_id: 'astronomy' }],
  });
  expect(placeOfCode('1912')?.rows.at(-1)?.id).toBe('astronomy/solar-system');
  expect(placeOfCode('3109')?.rows[0]).toMatchObject({ id: 'physics', name: 'Physics' });
  expect(OPEN_FIELDS.has('astronomy')).toBe(true);
});

it('has soft matter as a part of physics', () => {
  expect(placeOfCode('own:soft-matter')).toMatchObject({
    field: '31',
    tier: 'empirical',
    rows: [{ id: 'physics' }, { id: 'physics/soft-matter', parent_id: 'physics' }],
  });
});

it('has parts for the branches of computing and AI that OpenAlex lacks or files elsewhere', () => {
  expect(placeOfCode('own:databases')).toMatchObject({
    field: '17',
    rows: [{ id: 'computer-science' }, { id: 'computer-science/databases' }],
  });
  for (const id of ['machine-learning', 'ai-language', 'computer-vision'])
    expect(placeOfCode(`own:${id}`)?.rows).toMatchObject([
      { id: 'artificial-intelligence' },
      { id: `artificial-intelligence/${id}` },
    ]);
  expect(placeOfCode('1712')).toEqual(placeOfCode('own:software-engineering'));
  expect(placeOfCode('1707')).toEqual(placeOfCode('own:computer-vision'));
});

it('has climate in parts, and knows the name that sources use for all of it', () => {
  expect(placeOfCode('own:climate-change')).toEqual(placeOfCode('2306'));
  expect(placeOfCode('2306')?.rows.map(({ id }) => id)).toEqual(['climate']);
});

it('has phantom islands under history, where a voyage can still test them', () => {
  expect(placeOfCode('own:phantom-islands')).toMatchObject({
    field: 'history',
    tier: 'empirical',
    rows: [{ id: 'history' }, { id: 'history/phantom-islands' }],
  });
});

it('files gene regulation under genetics', () => {
  expect(placeOfCode('own:gene-regulation')).toMatchObject({ field: '13', tier: 'empirical' });
});

it('has research on research as a field, under the name that sources use and under its own', () => {
  expect(placeOfCode('own:research-on-research')).toMatchObject({
    field: 'metascience',
    tier: 'empirical',
    rows: [{ id: 'metascience', parent_id: null }],
  });
  expect(OPEN_FIELDS.has('metascience')).toBe(true);
});

it('files small fields about care as parts of a larger one, which keep the rules for medicine', () => {
  const parts = {
    '2910': 'medicine/nursing',
    '3404': 'agriculture-and-biology/veterinary-medicine',
    '3500': 'medicine/dentistry',
    '3616': 'medicine/health-professions',
    '2713': 'public-health/epidemiology',
    '2739': 'public-health/population-health',
    '2916': 'public-health/nutrition',
    '3306': 'public-health/social-care',
  };
  for (const [subfield, id] of Object.entries(parts)) {
    const place = placeOfSubfield(subfield);
    const part = place?.rows.at(-1);
    expect(part?.id).toBe(id);
    expect(isMedicalSubject(part?.openalex_id ?? null), id).toBe(true);
    expect(OPEN_FIELDS.has(place?.field ?? ''), id).toBe(true);
  }
});

it('has fields that readers look for, and keeps the rules for medicine in those about health', () => {
  const lists = {
    '1302': 'aging-and-longevity/aging',
    '1303': 'biochemistry-and-biophysics/biochemistry',
    '1304': 'biochemistry-and-biophysics/biophysics',
    '1306': 'cancer/cancer-research',
    '1307': 'cell-biology/cells',
    '2307': 'pharmacology/chemical-hazards',
    '2716': 'genetic-conditions',
    '2717': 'aging-and-longevity/geriatrics',
    '2725': 'infectious-diseases',
    '2730': 'cancer/oncology',
    '2738': 'mental-health/psychiatry',
    '3004': 'pharmacology/drugs',
    '3005': 'pharmacology/toxicology',
    '3203': 'mental-health/clinical-psychology',
    'own:biological-design': 'biochemistry-and-biophysics/biological-design',
  };
  for (const [code, id] of Object.entries(lists)) {
    const place = placeOfCode(code);
    expect(place?.rows.at(-1)?.id).toBe(id);
    const follows = place?.rows.some((row) => followsMedicalRules(row.openalex_id));
    expect(follows, id).toBe(true);
    expect(OPEN_FIELDS.has(place?.field ?? ''), id).toBe(true);
  }
});

it('has an open field for every one of our own that a subfield leads to', () => {
  const expected = {
    '1105': 'ecology',
    '1902': 'weather',
    '2303': 'ecology',
    '2306': 'climate',
    '3304': 'education',
    '3308': 'law-and-politics',
    '1800': 'decision-sciences',
    '1803': 'decision-sciences',
    '2309': 'conservation',
    '2312': 'hydrology',
    '3312': 'sociology',
    '3313': 'transportation',
    '1804': 'statistics',
  };
  for (const [subfield, field] of Object.entries(expected)) {
    expect(placeOfSubfield(subfield)?.rows[0].id).toBe(field);
    expect(OPEN_FIELDS.has(placeOfSubfield(subfield)?.field ?? ''), field).toBe(true);
  }
  // Scholars argue about dates, and test a claim about people.
  expect(placeOfSubfield('3314')).toMatchObject({ field: 'archaeology', tier: 'empirical' });
});

it('lifts a subject to a field of its own, with its parts and its old numbers', () => {
  const lists = {
    '1110': 'plant-science',
    '1712': 'software/software-engineering',
    '1910': 'oceanography',
    '1911': 'ancient-life',
    '2102': 'electrical-engineering/power',
    '2202': 'aerospace',
    '2205': 'civil-engineering/structures',
    '2208': 'electrical-engineering/electronics',
    '2215': 'civil-engineering/buildings',
    '2209': 'mechanical-and-manufacturing/manufacturing',
    '2210': 'mechanical-and-manufacturing/mechanical-engineering',
    '2213': 'mechanical-and-manufacturing/safety-and-reliability',
    '2216': 'civil-engineering/architecture',
    '3104': 'condensed-matter-and-optics/condensed-matter',
    '3106': 'particle-physics',
    '3107': 'condensed-matter-and-optics/optics',
    '3305': 'urban-planning/geography',
    '3322': 'urban-planning/cities',
    'own:coded-documents': 'decipherment/coded-documents',
    'own:conflict': 'conflict',
    'own:film': 'film',
    'own:robotics': 'robotics',
    '1107': 'soil-and-forestry/forestry',
    '1111': 'soil-and-forestry/soil-science',
    '1502': 'biomedical-engineering/bioengineering',
    '1507': 'fluids-and-acoustics/fluid-flow',
    '1709': 'human-computer-interaction',
    '2204': 'biomedical-engineering/medical-engineering',
    '2502': 'biomedical-engineering/biomaterials',
    '3102': 'fluids-and-acoustics/acoustics',
    '3315': 'media-and-communication/communication',
    '3317': 'demography-and-migration/demography',
    'own:cyber-threats': 'cybersecurity/cyber-threats',
    'own:fluids': 'fluids-and-acoustics/fluids',
    'own:life-beyond-earth': 'life-beyond-earth',
    'own:migration': 'demography-and-migration/migration',
    'own:misinformation': 'media-and-communication/misinformation',
    'own:nanotechnology': 'semiconductors-and-nanotechnology/nanotechnology',
    'own:security': 'cybersecurity/security',
    'own:semiconductors': 'semiconductors-and-nanotechnology/semiconductors',
    'own:historical-events': 'historical-events',
    'own:software-verification': 'software/software-verification',
  };
  for (const [code, id] of Object.entries(lists)) {
    const place = placeOfCode(code);
    expect(place?.rows.at(-1)?.id).toBe(id);
    expect(OPEN_FIELDS.has(place?.field ?? ''), id).toBe(true);
  }
});

it('has a place for the subjects of the third outside review', () => {
  const places = {
    'automated-reasoning': 'computer-science',
    birds: 'zoology',
    crime: 'criminology',
    earthquakes: 'natural-hazards',
    'extreme-weather': 'weather',
    families: 'social-sciences',
    'forensic-science': 'criminology',
    housing: 'social-sciences',
    jobs: 'labor',
    'marine-life': 'zoology',
    measurement: 'physics',
    meteorites: 'earth-science',
    minerals: 'earth-science',
    poverty: 'economics',
    reading: 'education',
    'road-safety': 'transportation',
  };
  for (const [part, field] of Object.entries(places)) {
    const place = placeOfCode(`own:${part}`);
    expect(place?.rows.at(-1)).toMatchObject({ id: `${field}/${part}`, parent_id: field });
    expect(OPEN_FIELDS.has(place?.field ?? ''), part).toBe(true);
  }
});

it('has the arts beside philosophy and religion', () => {
  for (const [subfield, id] of [
    ['1208', 'literature'],
    ['1210', 'music'],
    ['1213', 'art-history/works-of-art'],
    ['1211', 'arts-and-humanities/philosophy'],
  ] as const) {
    const place = placeOfSubfield(subfield);
    expect(place).toMatchObject({ tier: 'interpretive' });
    expect(place?.rows.at(-1)?.id).toBe(id);
    expect(OPEN_FIELDS.has(place?.field ?? ''), id).toBe(true);
  }
});

it('writes every name in Title Case and leaves the IDs alone', () => {
  expect(placeOfOwnField('forensic-science')?.rows.map(({ id, name }) => [id, name])).toEqual([
    ['criminology', 'Crime and Forensic Science'],
    ['criminology/forensic-science', 'Forensic Science'],
  ]);
});

it('joins two subfields of OpenAlex that cover the same ground', () => {
  const idOf = (code: string) => placeOfCode(code)?.rows.at(-1)?.id;
  expect(idOf('1710')).toBe('decision-sciences/information-systems-and-management');
  expect(idOf('1706')).toBe('human-computer-interaction');
});
