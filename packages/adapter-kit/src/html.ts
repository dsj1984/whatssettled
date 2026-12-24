/**
 * Removes tags from a short piece of HTML, such as a title. It repeats, because taking
 * one tag out can leave another behind. A lone `<` is kept: titles have formulas.
 */
export function stripTags(html: string): string {
  let text = html;
  let before: string;
  do {
    before = text;
    text = text.replace(/<\/?[a-z!][^<>]*>/gi, '');
  } while (text !== before);
  return text;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: ' ',
  oslash: 'ø',
  Oslash: 'Ø',
  quot: '"',
  szlig: 'ß',
};
/** `&eacute;` is an e and a mark, so every letter with a mark follows from these. */
const MARKS: Readonly<Record<string, string>> = {
  acute: '\u0301',
  caron: '\u030C',
  cedil: '\u0327',
  circ: '\u0302',
  grave: '\u0300',
  ring: '\u030A',
  tilde: '\u0303',
  uml: '\u0308',
};

function characterFor(name: string): string | undefined {
  const plain = ENTITIES[name] ?? ENTITIES[name.toLowerCase()];
  if (plain !== undefined) return plain;
  const mark = MARKS[name.slice(1)];
  return mark && `${name[0]}${mark}`.normalize('NFC');
}

/** Reads `&amp;`, `&#38;` and `&eacute;` in text copied out of a web page. Each is read once. */
export function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d{1,6})|#x([0-9a-f]{1,5})|([a-z]+));/gi, (whole, dec, hex, name) => {
    if (name) return characterFor(name) ?? whole;
    const code = dec ? Number(dec) : Number.parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}
