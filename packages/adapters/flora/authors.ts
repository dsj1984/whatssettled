const ACCENTS: Readonly<Record<string, string>> = {
  '"': '\u0308',
  "'": '\u0301',
  '`': '\u0300',
  '^': '\u0302',
  '~': '\u0303',
  c: '\u0327',
  v: '\u030C',
};

/** Turns `J{\"a}ger` into "Jäger". */
function plain(latex: string): string {
  return latex
    .replace(/\{?\\ss\}?/g, 'ß')
    .replace(/\{?\\o\}/g, 'ø')
    .replace(/\\(["'`^~]|[cv](?=\{))\{?\\?([a-zA-Zı])\}?/g, (_, accent: string, letter: string) =>
      `${letter}${ACCENTS[accent]}`.normalize('NFC'),
    )
    .replace(/[{}\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The value of `author`, whose braces can hold more braces. */
function authorField(bibtex: string): string | null {
  const start = /\bauthor\s*=\s*\{/i.exec(bibtex);
  if (!start) return null;
  const from = start.index + start[0].length;
  let depth = 1;
  for (let at = from; at < bibtex.length; at += 1) {
    if (bibtex[at] === '{') depth += 1;
    if (bibtex[at] === '}') depth -= 1;
    if (depth === 0) return bibtex.slice(from, at);
  }
  return null;
}

function familyNames(bibtex: string): string[] {
  return (authorField(bibtex) ?? '')
    .split(/\s+and\s+/)
    .map((name) => {
      // An organization stands in braces of its own, and has no first name.
      if (/^\{.*\}$/.test(name.trim())) return plain(name);
      const [family = '', given] = name.split(',');
      return plain(given === undefined ? (name.trim().split(/\s+/).at(-1) ?? '') : family);
    })
    .filter((name) => name !== '' && name !== 'others');
}

/** Family names from "Bem, D. J., & Hogg, T. (2011). Title". */
function namesInReference(reference: string): string[] {
  const list = reference.split(/\s*\((?:\d{4}|n\.d\.)/)[0] ?? '';
  const names = [...list.matchAll(/([^,&]+?),?\s+(?:\p{Lu}\.[\s-]?)+/gu)].map(([, name = '']) =>
    name.trim(),
  );
  return names.length > 0 ? names : [list.trim()].filter(Boolean);
}

/** "Bem", "Bem and Hogg" or "Bem et al.", as readers would cite it. */
export function authorsOf(bibtex: string | null, reference: string): string {
  const parsed = bibtex === null ? [] : familyNames(bibtex);
  const names = parsed.length > 0 ? parsed : namesInReference(reference);
  const [first = 'Unnamed authors', second] = names;
  if (names.length === 1 || second === undefined) return first;
  return names.length === 2 ? `${first} and ${second}` : `${first} et al.`;
}
