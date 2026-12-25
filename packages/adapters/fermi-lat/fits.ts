/**
 * Reads tables from FITS, the format of astronomy, as far as we need it.
 * https://fits.gsfc.nasa.gov/fits_standard.html
 */

const BLOCK = 2880;
const CARD = 80;

/** Bytes of one value, for the types that hold numbers or letters. */
const SIZES: Readonly<Record<string, number>> = {
  A: 1,
  B: 1,
  L: 1,
  I: 2,
  J: 4,
  E: 4,
  K: 8,
  D: 8,
  P: 8,
  Q: 16,
};

interface Header {
  readonly values: ReadonlyMap<string, string>;
  /** Where the data starts. */
  readonly end: number;
}

function readHeader(file: Buffer, start: number): Header {
  const values = new Map<string, string>();
  for (let at = start; at < file.length; at += CARD) {
    const card = file.toString('latin1', at, at + CARD);
    const key = card.slice(0, 8).trim();
    if (key === 'END') return { values, end: start + blocks(at + CARD - start) };
    const [, quoted, plain] = /^= *(?:'((?:[^']|'')*)'|([^/]*))/.exec(card.slice(8)) ?? [];
    const value = quoted ?? plain;
    if (value !== undefined) values.set(key, value.trim());
  }
  throw new Error('The FITS file ends inside a header');
}

const blocks = (bytes: number) => Math.ceil(bytes / BLOCK) * BLOCK;

export type Cell = string | number;

/** The rows of the table with this name, with only the columns asked for, one value in each. */
export function readFitsTable<Name extends string>(
  body: string,
  table: string,
  columns: readonly Name[],
): Record<Name, Cell>[] {
  const file = Buffer.from(body, 'latin1');
  for (let start = 0; start < file.length; ) {
    const { values, end } = readHeader(file, start);
    const size = (key: string, otherwise = 0) => Number(values.get(key) ?? otherwise);
    const axes = Array.from({ length: size('NAXIS') }, (_, i) => size(`NAXIS${i + 1}`));
    const cells = axes.length === 0 ? 0 : axes.reduce((a, b) => a * b, 1);
    const bytes = (Math.abs(size('BITPIX')) / 8) * size('GCOUNT', 1) * (size('PCOUNT') + cells);
    if (values.get('EXTNAME') === table) {
      if (end + bytes > file.length) throw new Error(`The table ${table} is cut off`);
      const places = columnPlaces(values, columns);
      const [width = 0, rows = 0] = axes;
      return Array.from({ length: rows }, (_, row) => {
        const read = columns.map((name, i) => {
          const { at, type, count } = places[i] as Place;
          return [name, readCell(file, end + row * width + at, type, count)];
        });
        return Object.fromEntries(read) as Record<Name, Cell>;
      });
    }
    start = end + blocks(bytes);
  }
  throw new Error(`The FITS file has no table ${table}`);
}

interface Place {
  readonly at: number;
  readonly type: string;
  readonly count: number;
}

function columnPlaces(values: ReadonlyMap<string, string>, columns: readonly string[]): Place[] {
  const places = new Map<string, Place>();
  let at = 0;
  for (let i = 1; i <= Number(values.get('TFIELDS')); i += 1) {
    const form = values.get(`TFORM${i}`) ?? '';
    const [, repeat = '', type = ''] = /^(\d*)([A-Z])/.exec(form) ?? [];
    const size = SIZES[type];
    if (size === undefined) throw new Error(`Column ${i} has the unknown type ${form}`);
    const count = repeat === '' ? 1 : Number(repeat);
    places.set(values.get(`TTYPE${i}`) ?? '', { at, type, count });
    at += count * size;
  }
  return columns.map((name) => {
    const place = places.get(name);
    if (!place) throw new Error(`The table has no column ${name}`);
    return place;
  });
}

function readCell(file: Buffer, at: number, type: string, count: number): Cell {
  if (type === 'A') {
    // A text ends at the first zero byte, and spaces fill the rest.
    return (file.toString('latin1', at, at + count).split('\0')[0] ?? '').trim();
  }
  switch (type) {
    case 'I':
      return file.readInt16BE(at);
    case 'J':
      return file.readInt32BE(at);
    case 'E':
      return file.readFloatBE(at);
    case 'D':
      return file.readDoubleBE(at);
    default:
      throw new Error(`Cells of type ${type} are not read`);
  }
}
