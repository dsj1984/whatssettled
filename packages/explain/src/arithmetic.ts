// Plain arithmetic in a text, such as 883+1=2×13×17. Two AIs in a row read over that one, and a
// program does not.

/** Below this, a strange sum is most often meant: 1+1=0 in binary, or 2·4=5 in a made-up system. */
const SMALLEST = 20n;
/** Larger powers are not worth the time, and no text works them out. */
const MAX_DIGITS = 400;

const TOKENS = /\s*(?:(\d+)|([*+\-^(){}]))/uy;

const plain = (formula: string) =>
  formula
    .replace(/(?<=\d)(?:,|\{,\})(?=\d{3}(?!\d))/gu, '')
    .replace(/\\(?:times|cdot)(?![a-z])|[×·]/gu, '*')
    .replace(/−/gu, '-')
    .replace(/\\(?:left|right)(?=[()])|\\[,;!]/gu, '');

function tokensOf(text: string): string[] | null {
  const tokens: string[] = [];
  const end = text.trimEnd().length;
  TOKENS.lastIndex = 0;
  while (TOKENS.lastIndex < end) {
    const match = TOKENS.exec(text);
    if (!match) return null;
    const token = match[1] ?? match[2] ?? '';
    const followsNumber = /^\d/u.test(tokens.at(-1) ?? '');
    // 011 is most often binary, and two numbers in a row are a list.
    if (/^0\d/u.test(token) || (followsNumber && /^\d/u.test(token))) return null;
    tokens.push(token);
  }
  return tokens;
}

/** The value of one side, or null where it is more than whole numbers with + - × and powers. */
function worthOf(side: string): bigint | null {
  const tokens = tokensOf(side);
  if (!tokens || tokens.length === 0) return null;
  let at = 0;
  const fail = (): never => {
    throw new RangeError('not plain arithmetic');
  };
  const atom = (): bigint => {
    const token = tokens[at++] ?? '';
    if (/^\d/u.test(token)) return BigInt(token);
    if (token !== '(' && token !== '{') return fail();
    const value = sum();
    return tokens[at++] === (token === '(' ? ')' : '}') ? value : fail();
  };
  const power = (): bigint => {
    const base = atom();
    if (tokens[at] !== '^') return base;
    at += 1;
    // Without braces TeX raises only the first digit, and nobody means that.
    if (/^\d{2}/u.test(tokens[at] ?? '')) return fail();
    const exponent = atom();
    if (tokens[at] === '^' || exponent < 0n) return fail();
    if (exponent * BigInt(String(base).length) > MAX_DIGITS) return fail();
    return base ** exponent;
  };
  const product = (): bigint => {
    let value = power();
    while (tokens[at] === '*' || tokens[at] === '(') {
      if (tokens[at] === '*') at += 1;
      value *= power();
    }
    return value;
  };
  const sum = (): bigint => {
    const isNegative = tokens[at] === '-';
    if (isNegative) at += 1;
    let value = isNegative ? -product() : product();
    while (tokens[at] === '+' || tokens[at] === '-') {
      value += tokens[at++] === '+' ? product() : -product();
    }
    return value;
  };
  try {
    const value = sum();
    return at === tokens.length ? value : null;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** The formulas in a text whose two sides are plain numbers and differ. */
export function wrongSums(text: string): string[] {
  return [...text.matchAll(/\$([^$]+)\$/gu)].flatMap(([, formula = '']) => {
    const sides = plain(formula).split('=').map(worthOf);
    const isWrong = sides.some((side, index) => {
      const next = sides[index + 1] ?? null;
      if (side === null || next === null) return false;
      return side !== next && side >= SMALLEST && next >= SMALLEST;
    });
    return isWrong ? [formula] : [];
  });
}
