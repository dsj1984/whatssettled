const SYMBOLS: Readonly<Record<string, string>> = {
  alpha: 'α',
  beta: 'β',
  bmod: 'mod',
  cdot: '·',
  cdots: '⋯',
  chi: 'χ',
  delta: 'δ',
  dots: '…',
  ell: 'ℓ',
  epsilon: 'ε',
  equiv: '≡',
  gamma: 'γ',
  Gamma: 'Γ',
  ge: '≥',
  geq: '≥',
  in: '∈',
  infty: '∞',
  lambda: 'λ',
  ldots: '…',
  le: '≤',
  leq: '≤',
  lfloor: '⌊',
  mid: '∣',
  mu: 'μ',
  ne: '≠',
  neq: '≠',
  omega: 'ω',
  Omega: 'Ω',
  phi: 'φ',
  varphi: 'φ',
  pi: 'π',
  pm: '±',
  prod: '∏',
  psi: 'ψ',
  R: 'ℝ',
  rfloor: '⌋',
  rho: 'ρ',
  sigma: 'σ',
  sum: '∑',
  tau: 'τ',
  theta: 'θ',
  times: '×',
  to: '→',
  xi: 'ξ',
  zeta: 'ζ',
};
const LETTERS: Readonly<Record<string, string>> = {
  C: 'ℂ',
  F: '𝔽',
  N: 'ℕ',
  Q: 'ℚ',
  R: 'ℝ',
  Z: 'ℤ',
};

const RAISED = new Map(
  [...'0123456789+-=()nijkmxyd'].map((c, i) => [c, [...'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱʲᵏᵐˣʸᵈ'][i]]),
);
const LOWERED = new Map(
  [...'0123456789+-=()nijkmp'].map((c, i) => [c, [...'₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₙᵢⱼₖₘₚ'][i]]),
);

/** Unicode has small forms of some characters only. If one is missing, the plain text stays. */
function small(mark: '^' | '_', text: string): string {
  const forms = mark === '^' ? RAISED : LOWERED;
  const characters = [...text.replaceAll(' ', '')];
  if (characters.every((each) => forms.has(each))) {
    return characters.map((each) => forms.get(each)).join('');
  }
  return characters.length === 1 ? mark + text : `${mark}(${text})`;
}

/** Parentheses, unless the text is one name or number. */
function grouped(text: string): string {
  return /^[\p{L}\p{N}]+$/u.test(text) ? text : `(${text})`;
}

function convert(source: string): string {
  let text = source.replace(/\\(?:left|right|big|Big|displaystyle)(?![a-zA-Z])/g, '');
  // Innermost braces first, so what is inside a group is already plain.
  const inner = String.raw`\{((?:[^{}\\]|\\[^{}])*)\}`;
  const pair = new RegExp(String.raw`\\([dt]?frac|binom)\s*${inner}\s*${inner}`);
  const single = new RegExp(
    String.raw`\\(text|textrm|mathrm|operatorname|mathbb|mathcal|sqrt|pmod)\s*${inner}|([\^_])${inner}`,
  );
  for (let changed = true; changed; ) {
    const before = text;
    text = text
      .replace(pair, (_, name: string, a: string, b: string) =>
        name === 'binom' ? `C(${a}, ${b})` : `${grouped(a)}/${grouped(b)}`,
      )
      .replace(single, (_, name: string | undefined, a: string, mark: '^' | '_', b: string) => {
        if (name === undefined) return small(mark, symbols(b));
        if (name === 'sqrt') return `√${grouped(a)}`;
        if (name === 'pmod') return `(mod ${a})`;
        return name === 'mathbb' ? (LETTERS[a] ?? a) : a;
      });
    changed = text !== before;
  }
  return symbols(text)
    .replace(/\\pmod\s*(\w)/g, '(mod $1)')
    .replace(/([\^_])([\p{L}\p{N}])/gu, (_, mark: '^' | '_', each: string) => small(mark, each))
    .replace(/\\([{}|%&#])/g, '$1')
    .replace(/\\[,;:! ]/g, ' ');
}

function symbols(text: string): string {
  return text.replace(/\\([a-zA-Z]+)/g, (whole, name: string) => {
    // Names of functions, such as \log, read well without the backslash.
    return SYMBOLS[name] ?? (name === 'pmod' ? whole : name);
  });
}

/** Turns the TeX in a title into plain characters, because titles also go where TeX can not. */
export function plainMath(title: string): string {
  return title
    .replace(/\$([^$]+)\$/g, (_, source: string) => convert(source))
    .replace(/\s+/g, ' ')
    .trim();
}
