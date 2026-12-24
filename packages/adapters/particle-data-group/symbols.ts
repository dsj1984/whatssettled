/** Particle symbols, from the LaTeX that the group prints to text a page can show. */

const GREEK = {
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Upsilon: 'Υ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  phi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
};
const LETTERS: Readonly<Record<string, readonly [string, string]>> = {
  ...Object.fromEntries(Object.entries(GREEK).map(([name, letter]) => [name, [letter, name]])),
  pm: ['±', '+-'],
  mp: ['∓', '-+'],
};

const RAISED = new Map(
  [..."0123456789+-±*'"].map((char, i) => [char, [...'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻±*′'][i] ?? char]),
);
const LOWERED = new Map([...'0123456789'].map((char, i) => [char, [...'₀₁₂₃₄₅₆₇₈₉'][i] ?? char]));

interface Read {
  readonly text: string;
  readonly ascii: string;
}

/** Null for anything that is more than a symbol, such as "Partial-Wave Analyses". */
export function readSymbol(latex: string): Read | null {
  const math = /^\s*\$(.+)\$\s*$/s.exec(latex)?.[1];
  if (!math || math.includes('$') || /\\(?:text|sim)\b/.test(math)) return null;
  let at = 0;

  const group = (): Read => {
    let text = '';
    let ascii = '';
    const add = (part: Read) => {
      text += part.text;
      ascii += part.ascii;
    };
    while (at < math.length && math[at] !== '}') {
      const char = math[at] ?? '';
      if (char === '{') {
        at += 1;
        add(group());
        at += 1;
      } else if (char === '_' || char === '^') {
        at += 1;
        const inner = argument();
        const table = char === '_' ? LOWERED : RAISED;
        text += [...inner.text].map((each) => table.get(each) ?? each).join('');
        ascii += char === '_' ? `_${inner.ascii}` : inner.ascii;
      } else if (char === '\\') {
        const name = /^\\([a-zA-Z]+|.)/.exec(math.slice(at))?.[1] ?? '';
        at += name.length + 1;
        if (name === 'overline') {
          const inner = argument();
          text += `${inner.text}\u0305`;
          ascii += `${inner.ascii}bar`;
        } else if (Object.hasOwn(LETTERS, name)) {
          const [letter, word] = LETTERS[name] ?? ['', ''];
          add({ text: letter, ascii: word });
        } else if (!['mathit', 'mathrm', 'mathbf', ',', ' ', ';', '!'].includes(name)) {
          throw new Error(`Unknown symbol \\${name} in ${latex}`);
        }
      } else {
        at += 1;
        if (!/\s/.test(char)) add({ text: char === "'" ? '′' : char, ascii: char });
      }
    }
    return { text, ascii };
  };
  /** What a command or a `_` applies to: a group in braces, or the next character. */
  const argument = (): Read => {
    while (/\s/.test(math[at] ?? '')) at += 1;
    if (math[at] !== '{') {
      at += 1;
      return { text: math[at - 1] ?? '', ascii: math[at - 1] ?? '' };
    }
    at += 1;
    const inner = group();
    at += 1;
    return inner;
  };
  return group();
}
