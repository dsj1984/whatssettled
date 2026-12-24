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
  quot: '"',
};

/** Reads `&amp;` and `&#38;` in text that was copied out of a web page. Each is read once. */
export function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d{1,6})|#x([0-9a-f]{1,5})|([a-z]+));/gi, (whole, dec, hex, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = dec ? Number(dec) : Number.parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}
