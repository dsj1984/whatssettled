import { decodeEntities, stripTags } from '@whatssettled/adapter-kit';

/** The formula of a `<math>` element, from the attribute that keeps what the editor wrote. */
function texOf(attribute: string): string | null {
  try {
    const { body } = JSON.parse(decodeEntities(attribute));
    return typeof body?.extsrc === 'string' ? body.extsrc : null;
  } catch {
    return null;
  }
}

/** Style sheets stand in the middle of paragraphs, and their rules are not prose. */
function withoutStyles(html: string): string {
  const [first = '', ...rest] = html.split('<style');
  return first + rest.map((part) => part.slice(part.indexOf('</style>') + 8)).join('');
}

/** The paragraphs, headings and lists of an article, with its formulas in LaTeX. */
export function articleText(html: string): string | null {
  if (/dmbox-disambig|id="disambigbox"/.test(html)) return null;
  const body = withoutStyles(html)
    // First, because the values of this attribute hold tags.
    .replace(/ data-mw='([^']*)'/g, (_, value: string) => {
      const tex = texOf(value);
      return tex === null ? '' : ` data-tex="${encodeURIComponent(tex)}"`;
    })
    .replace(/<math\b([^>]*)>.*?<\/math>/gs, (whole, attributes: string) => {
      const tex = /data-tex="([^"]*)"/.exec(attributes)?.[1];
      return tex ? `$${decodeURIComponent(tex).replace(/[<>&]/g, escaped)}$` : whole;
    })
    .replace(/<sup\b[^>]*\breference\b[^>]*>.*?<\/sup>/gs, '')
    .replace(/<(su[bp])\b[^>]*>(.*?)<\/\1>/gs, (_, tag, inner) => {
      return `${tag === 'sup' ? '^' : '_'}{${inner}}`;
    });
  // Boxes at the side come before the first paragraph, and notes and links at the end.
  const start = body.search(/<p\b/);
  if (start === -1) return null;
  const rest = body.slice(start);
  const end = rest.search(/<h2 id="(?:See_also|Notes|References|Footnotes|Further_reading)"/);
  const blocks = (end === -1 ? rest : rest.slice(0, end)).matchAll(
    /<(p|h[23]|li|dd|blockquote)\b[^>]*>(.*?)<\/\1>/gs,
  );
  const text = [...blocks]
    .map(([, tag = '', inner = '']) => {
      const line = decodeEntities(stripTags(inner)).replace(/\s+/g, ' ').trim();
      return line && tag.startsWith('h') ? `# ${line}` : line;
    })
    .filter(Boolean)
    .join('\n');
  return text || null;
}

function escaped(character: string): string {
  return { '<': '&lt;', '>': '&gt;' }[character] ?? '&amp;';
}
