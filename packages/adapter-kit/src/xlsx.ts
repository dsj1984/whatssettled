import { inflateRawSync } from 'node:zlib';

/**
 * Reads the first sheet of an Excel file as rows with a header, like `parseCsv`.
 * It knows the parts of the format that published tables use: text, shared text
 * and numbers. Dates come out as Excel counts them, in days.
 */
export function parseXlsx(file: Buffer): Record<string, string>[] {
  const parts = unzip(file);
  const shared = [
    ...partOf(parts, 'xl/sharedStrings.xml', '').matchAll(/<si\b[^>]*>(.*?)<\/si>/gs),
  ];
  const strings = shared.map(([, item]) => textIn(item ?? ''));
  const rows = [
    ...partOf(parts, 'xl/worksheets/sheet1.xml').matchAll(/<row\b[^>]*>(.*?)<\/row>/gs),
  ].map(([, row]) => cellsOf(row ?? '', strings));
  const [header, ...body] = rows;
  if (!header) return [];
  return body
    .filter((row) => row.size > 0)
    .map((row) =>
      Object.fromEntries([...header].map(([column, name]) => [name.trim(), row.get(column) ?? ''])),
    );
}

function partOf(parts: ReadonlyMap<string, string>, name: string, missing?: string): string {
  const part = parts.get(name) ?? missing;
  if (part === undefined) throw new Error(`The Excel file has no ${name}`);
  return part;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  quot: '"',
};

function decodeEntities(xml: string): string {
  return xml.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (whole, hex, decimal, name) =>
    name
      ? (ENTITIES[name] ?? whole)
      : String.fromCodePoint(hex ? Number.parseInt(hex, 16) : Number(decimal)),
  );
}

const textIn = (xml: string) =>
  [...xml.matchAll(/<t\b[^>]*?(?:\/>|>(.*?)<\/t>)/gs)]
    .map(([, text]) => decodeEntities(text ?? ''))
    .join('');

/** The cells of a row by column letter. Empty ones are often left out of the file. */
function cellsOf(row: string, strings: readonly string[]): Map<string, string> {
  const cells = new Map<string, string>();
  for (const [, attributes = '', inner = ''] of row.matchAll(/<c\b([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) {
    const column = /\br="([A-Z]+)\d+"/.exec(attributes)?.[1];
    if (!column) throw new Error('A cell of the Excel file has no address');
    const type = /\bt="(\w+)"/.exec(attributes)?.[1];
    const value = /<v\b[^>]*>(.*?)<\/v>/s.exec(inner)?.[1];
    const text =
      type === 'inlineStr'
        ? textIn(inner)
        : type === 's'
          ? strings[Number(value)]
          : decodeEntities(value ?? '');
    if (text) cells.set(column, text);
  }
  return cells;
}

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const STORED = 0;
const DEFLATED = 8;
const MAX_PART_BYTES = 64 * 1024 * 1024;

/** The XML files in a zip archive, by name. */
function unzip(file: Buffer): Map<string, string> {
  let end = file.length - 22;
  while (end >= 0 && file.readUInt32LE(end) !== END_OF_DIRECTORY) end -= 1;
  if (end < 0) throw new Error('This is not an Excel file');
  const parts = new Map<string, string>();
  let at = file.readUInt32LE(end + 16);
  for (let left = file.readUInt16LE(end + 10); left > 0; left -= 1) {
    if (file.readUInt32LE(at) !== DIRECTORY_ENTRY) throw new Error('The Excel file is damaged');
    const method = file.readUInt16LE(at + 10);
    const size = file.readUInt32LE(at + 20);
    const nameLength = file.readUInt16LE(at + 28);
    const name = file.toString('utf8', at + 46, at + 46 + nameLength);
    const start = file.readUInt32LE(at + 42);
    at += 46 + nameLength + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
    if (!name.endsWith('.xml')) continue;
    // The name and the extra field are written again in front of the data.
    const from = start + 30 + file.readUInt16LE(start + 26) + file.readUInt16LE(start + 28);
    const data = file.subarray(from, from + size);
    if (method !== STORED && method !== DEFLATED) {
      throw new Error(`${name} is packed in a way we cannot read (${method})`);
    }
    const bytes =
      method === STORED ? data : inflateRawSync(data, { maxOutputLength: MAX_PART_BYTES });
    parts.set(name, bytes.toString('utf8'));
  }
  return parts;
}
