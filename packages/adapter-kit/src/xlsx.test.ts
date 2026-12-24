import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { parseXlsx } from './xlsx.ts';

/** A zip archive with the parts of it that a reader looks at. */
function zip(files: Record<string, string>, method = 8): Buffer {
  const chunks: Buffer[] = [];
  const directory: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = method === 8 ? deflateRawSync(Buffer.from(text)) : Buffer.from(text);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    directory.push(entry, Buffer.from(name));
    chunks.push(local, Buffer.from(name), data);
    at += 30 + name.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...chunks, ...directory, end]);
}

const sheet = (rows: string) => ({
  'xl/sharedStrings.xml':
    '<sst><si><t>Name</t></si><si><r><t>A &amp; </t></r><r><t xml:space="preserve">B</t></r></si></sst>',
  'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${rows}</sheetData></worksheet>`,
});
const HEADER =
  '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Size</t></is></c></row>';

describe('parseXlsx', () => {
  it.each([0, 8])('reads shared text, text in place and numbers (packing %i)', (method) => {
    const row =
      '<row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" s="1"/><c r="C2"><v>2.5</v></c></row>';
    expect(parseXlsx(zip(sheet(HEADER + row), method))).toEqual([{ Name: 'A & B', Size: '2.5' }]);
  });

  it('gives a cell that is left out as empty, and skips an empty row', () => {
    const rows = '<row r="2"></row><row r="3"><c r="C3"><v>7</v></c></row>';
    expect(parseXlsx(zip(sheet(HEADER + rows)))).toEqual([{ Name: '', Size: '7' }]);
  });

  it('refuses what is not an Excel file', () => {
    expect(() => parseXlsx(Buffer.from('<html>Not found</html>'))).toThrow('not an Excel file');
    expect(() => parseXlsx(zip({ 'other.xml': '<a/>' }))).toThrow('no xl/worksheets/sheet1.xml');
  });
});
