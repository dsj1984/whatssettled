import { describe, expect, it } from 'vitest';
import { parseCsv } from './csv.ts';

describe('parseCsv', () => {
  it('reads quotes, commas and line breaks inside a field', () => {
    expect(parseCsv('\uFEFFa,b\r\n"1, ""one""","x\ny"\r\n2,\r\n')).toEqual([
      { a: '1, "one"', b: 'x\ny' },
      { a: '2', b: '' },
    ]);
  });

  it('reads a last row without a line break', () => {
    expect(parseCsv('a,b\n1,')).toEqual([{ a: '1', b: '' }]);
  });

  it('reads a file that separates with semicolons', () => {
    expect(parseCsv('a;b\n1,5;"x;y"', ';')).toEqual([{ a: '1,5', b: 'x;y' }]);
  });

  it('refuses a row that does not fit the header', () => {
    expect(() => parseCsv('a,b\n1\n')).toThrow('Row 2');
    expect(() => parseCsv('a\n"1')).toThrow('never ends');
  });
});
