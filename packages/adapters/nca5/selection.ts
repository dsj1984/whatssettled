/**
 * The statements of the report that get a page, by chapter, key message and sentence.
 *
 * A key message is a paragraph written to be read whole. Many of its sentences lean on the
 * one before, give advice, or are about society, health or policy, which belong to other
 * fields. These say one thing about climate, nature or farming that stays true to the report
 * when it is read alone. The report is finished, so the list was made once, on 2026-12-24.
 */

export interface Chapter {
  readonly number: number;
  /** What the chapter covers. */
  readonly area: string;
  /** How a sentence says that it is about this area. Null for the whole country. */
  readonly named: RegExp | null;
  /** OpenAlex subfields, the closest first. */
  readonly subfields: readonly [string, ...string[]];
  /** Key message and sentence, both counted from one. */
  readonly statements: readonly `${number}.${number}`[];
}

const CLIMATE_CHANGE = '2306';
const ATMOSPHERE = '1902';
const OCEAN = '1910';

function national(number: number, subfield: string, statements: Chapter['statements']): Chapter {
  const subfields: Chapter['subfields'] =
    subfield === CLIMATE_CHANGE ? [subfield] : [subfield, CLIMATE_CHANGE];
  return { number, area: 'United States', named: null, subfields, statements };
}

function regional(
  number: number,
  area: string,
  named: RegExp,
  statements: Chapter['statements'],
): Chapter {
  return { number, area, named, subfields: [CLIMATE_CHANGE], statements };
}

export const CHAPTERS: readonly Chapter[] = [
  national(2, ATMOSPHERE, ['1.1', '1.3', '2.2', '2.3', '2.4', '2.5', '3.1', '3.2', '3.3']),
  national(3, ATMOSPHERE, ['1.1', '2.1', '5.1']),
  national(4, '2312', ['1.2', '1.3', '1.5', '1.6', '2.2']),
  national(6, CLIMATE_CHANGE, ['1.1', '1.2', '3.2']),
  national(7, '1107', ['1.1', '1.2', '2.2']),
  national(8, '2303', ['1.1', '1.3', '2.1', '2.2']),
  national(9, OCEAN, ['1.1', '1.2', '2.2']),
  national(10, OCEAN, ['1.1', '1.4']),
  national(11, '1102', ['1.1']),
  national(14, '2310', ['1.2', '2.2', '4.2']),
  regional(21, 'Northeast', /\bNortheast\b/, ['1.1', '2.1', '2.2']),
  regional(22, 'Southeast', /\bSoutheast\b/, ['4.1']),
  regional(23, 'US Caribbean', /\bCaribbean\b/, ['2.3', '3.1', '3.3']),
  regional(24, 'Midwest', /\bMidwest\b/, ['1.1', '1.2', '2.1', '2.2', '5.1', '5.2']),
  regional(25, 'Northern Great Plains', /\bNorthern Great Plains\b/, ['1.1', '1.2', '4.3']),
  regional(26, 'Southern Great Plains', /\bSouthern Great Plains\b/, ['1.2']),
  regional(27, 'Northwest', /\bNorthwest\b/, ['2.1']),
  regional(28, 'Southwest', /\bSouthwest\b/, [
    '1.1',
    '1.2',
    '2.1',
    '2.2',
    '2.3',
    '3.1',
    '3.2',
    '5.1',
    '5.2',
    '5.3',
  ]),
  regional(29, 'Alaska', /\bAlaska/, ['4.1', '5.1', '5.2']),
  regional(30, 'Hawai‘i and US-Affiliated Pacific Islands', /\bPacific Island/, [
    '1.2',
    '4.1',
    '4.2',
  ]),
];
