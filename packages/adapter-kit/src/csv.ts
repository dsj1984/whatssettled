/** Reads a CSV file with a header row. Quoted fields can hold commas, quotes and line breaks. */
export function parseCsv(text: string, separator: ',' | ';' = ','): Record<string, string>[] {
  const [header, ...rows] = readRows(text.replace(/^\uFEFF/, ''), separator);
  if (!header) return [];
  return rows.map((row, i) => {
    if (row.length !== header.length) {
      throw new Error(`Row ${i + 2} has ${row.length} fields, and the header has ${header.length}`);
    }
    return Object.fromEntries(header.map((name, column) => [name, row[column] ?? '']));
  });
}

function readRows(text: string, separator: string): string[][] {
  const ends = `${separator}\r\n`;
  const rows: string[][] = [];
  let row: string[] = [];
  let at = 0;
  while (at < text.length) {
    let field: string;
    if (text[at] === '"') {
      [field, at] = quoted(text, at + 1);
    } else {
      const start = at;
      while (at < text.length && !ends.includes(text[at] as string)) at += 1;
      field = text.slice(start, at);
    }
    row.push(field);
    if (text[at] === separator) {
      at += 1;
      // A separator at the very end leaves one more field, which is empty.
      if (at === text.length) row.push('');
      else if (!'\r\n'.includes(text[at] as string)) continue;
      else row.push('');
    }
    if (text[at] === '\r') at += 1;
    if (text[at] === '\n') at += 1;
    rows.push(row);
    row = [];
  }
  return rows;
}

/** The field that starts after an opening quote, and the place after its closing one. */
function quoted(text: string, start: number): [string, number] {
  let field = '';
  let from = start;
  for (;;) {
    const end = text.indexOf('"', from);
    if (end === -1) throw new Error('A quoted field never ends');
    field += text.slice(from, end);
    if (text[end + 1] !== '"') return [field, end + 1];
    field += '"';
    from = end + 2;
  }
}
