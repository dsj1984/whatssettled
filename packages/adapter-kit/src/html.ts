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
