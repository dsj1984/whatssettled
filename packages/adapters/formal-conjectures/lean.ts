/**
 * Reads tagged declarations out of a Lean file from Formal Conjectures.
 *
 * This is not a Lean parser. It relies on two habits of that repository, which
 * its own linters enforce: commands start in column 0, and every problem
 * carries a `category` attribute. The scan works on a copy of the file in which
 * comments and strings are blanked out at the same offsets, so nothing inside
 * them can be mistaken for code.
 */

export interface FormalProof {
  readonly kind: string;
  readonly url: string;
  /** Hypotheses the linked proof assumes. Empty when the proof is unconditional. */
  readonly assumes: readonly string[];
  readonly conditional: boolean;
}

export interface LeanDeclaration {
  /** `theorem`, `lemma`, `def` and so on. */
  readonly keyword: string;
  /** Fully qualified name, as Lean reports it. */
  readonly name: string;
  /** The words after `category`, such as `research open`. */
  readonly category: string;
  readonly question: 'yes_no' | 'value' | null;
  readonly subjects: readonly string[];
  readonly proofs: readonly FormalProof[];
  /** Binders and type, without comments, up to the proof. */
  readonly statement: string;
  /** `variable` commands in scope. The statement means nothing without them. */
  readonly variables: readonly string[];
  /** True when the whole conclusion is a negation. */
  readonly negated: boolean;
  /** The declaration's own docstring, or an empty string. */
  readonly doc: string;
  /** First word of each attribute, for drift detection. */
  readonly attributes: readonly string[];
  readonly line: number;
}

export interface LeanFile {
  /** First heading of the module docstring. */
  readonly title: string | null;
  /** Links in the module docstring, in order, without duplicates. */
  readonly references: readonly string[];
  readonly declarations: readonly LeanDeclaration[];
}

export class LeanSyntaxError extends Error {
  override readonly name = 'LeanSyntaxError';
}

interface Masked {
  /** Comments and strings blanked. */
  readonly code: string;
  /** Only comments blanked. */
  readonly text: string;
  readonly moduleDocs: readonly string[];
  /** Declaration docstrings, by the offset where each one ends. */
  readonly docs: ReadonlyMap<number, string>;
}

function blank(source: string): string {
  return source.replace(/[^\n]/g, ' ');
}

/** Blanks comments and strings while keeping every offset and line break. */
function mask(source: string): Masked {
  const code: string[] = [];
  const text: string[] = [];
  const moduleDocs: string[] = [];
  const docs = new Map<number, string>();
  const token = /\/-|--|r#*"|"|'(?:\\.|[^\\'\n])'|«[^»\n]*»/g;
  let at = 0;

  const copy = (end: number) => {
    code.push(source.slice(at, end));
    text.push(source.slice(at, end));
    at = end;
  };

  for (let match = token.exec(source); match; match = token.exec(source)) {
    const start = match.index;
    const found = match[0];
    if (found.startsWith('«')) continue;
    // `h'"'` is not a character literal, and neither is the prime in `f' x'`.
    if (found.startsWith("'") && /[\p{L}\p{N}_'!?]/u.test(source[start - 1] ?? '')) {
      token.lastIndex = start + 1;
      continue;
    }
    copy(start);
    let end: number;
    if (found === '/-') {
      end = blockCommentEnd(source, start);
      if (source.startsWith('/-!', start)) moduleDocs.push(source.slice(start + 3, end - 2));
      if (source.startsWith('/--', start)) docs.set(end, source.slice(start + 3, end - 2).trim());
    } else if (found === '--') {
      const newline = source.indexOf('\n', start);
      end = newline === -1 ? source.length : newline;
    } else if (found.startsWith("'")) {
      end = start + found.length;
    } else {
      end = stringEnd(source, start, found);
    }
    const literal = source.slice(start, end);
    code.push(blank(literal));
    text.push(found === '/-' || found === '--' ? blank(literal) : literal);
    at = end;
    token.lastIndex = end;
  }
  copy(source.length);
  return { code: code.join(''), text: text.join(''), moduleDocs, docs };
}

/** Lean block comments nest. */
function blockCommentEnd(source: string, start: number): number {
  const edge = /\/-|-\//g;
  edge.lastIndex = start;
  let depth = 0;
  for (let match = edge.exec(source); match; match = edge.exec(source)) {
    depth += match[0] === '/-' ? 1 : -1;
    if (depth === 0) return edge.lastIndex;
  }
  throw new LeanSyntaxError('A block comment is not closed');
}

function stringEnd(source: string, start: number, opening: string): number {
  if (opening.startsWith('r')) {
    const closing = `"${'#'.repeat(opening.length - 2)}`;
    const end = source.indexOf(closing, start + opening.length);
    if (end !== -1) return end + closing.length;
  } else {
    for (let i = start + 1; i < source.length; i += 1) {
      if (source[i] === '\\') i += 1;
      else if (source[i] === '"') return i + 1;
    }
  }
  throw new LeanSyntaxError('A string is not closed');
}

const OPEN = '([{⟨⦃';
const CLOSE = ')]}⟩⦄';

/** Offset just past the bracket that closes the one at `start`. */
function bracketEnd(code: string, start: number): number {
  let depth = 0;
  for (let i = start; i < code.length; i += 1) {
    const char = code[i] as string;
    if (OPEN.includes(char)) depth += 1;
    else if (CLOSE.includes(char)) {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  throw new LeanSyntaxError('A bracket is not closed');
}

/** Finds the `:=` that starts the proof, skipping those that belong to a `let`. */
function signatureEnd(code: string, start: number): number {
  const token = /[([{⟨⦃)\]}⟩⦄]|:=|(?<![\p{L}\p{N}_.'])(?:letI?|haveI?)(?![\p{L}\p{N}_'])/gu;
  token.lastIndex = start;
  let depth = 0;
  let bindings = 0;
  for (let match = token.exec(code); match; match = token.exec(code)) {
    const found = match[0];
    if (OPEN.includes(found)) depth += 1;
    else if (CLOSE.includes(found)) depth -= 1;
    else if (depth > 0) continue;
    else if (found !== ':=') bindings += 1;
    else if (bindings > 0) bindings -= 1;
    else return match.index;
  }
  throw new LeanSyntaxError('A declaration has no proof or definition');
}

/** Offset of the colon that separates the binders from the type. */
function typeStart(signature: string): number {
  let depth = 0;
  for (let i = 0; i < signature.length; i += 1) {
    const char = signature[i] as string;
    if (OPEN.includes(char)) depth += 1;
    else if (CLOSE.includes(char)) depth -= 1;
    else if (depth === 0 && char === ':') return i + 1;
  }
  return signature.length;
}

function isNegated(signature: string): boolean {
  let type = signature.slice(typeStart(signature)).trim();
  while (type.startsWith('(') && bracketEnd(type, 0) === type.length) {
    type = type.slice(1, -1).trim();
  }
  if (!type.startsWith('¬')) return false;
  // `¬ A → B` and `¬ A ∧ B` are not negations as a whole. A quantifier or an
  // opening bracket directly after `¬` takes in everything that follows it.
  const rest = type.slice(1).trim();
  if (/^[∀∃]/u.test(rest)) return true;
  let depth = 0;
  for (const char of rest) {
    if (OPEN.includes(char)) depth += 1;
    else if (CLOSE.includes(char)) depth -= 1;
    else if (depth === 0 && '→∧∨↔'.includes(char)) return false;
  }
  return true;
}

function splitAttributes(code: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < code.length; i += 1) {
    const char = code[i] as string;
    if (OPEN.includes(char)) depth += 1;
    else if (CLOSE.includes(char)) depth -= 1;
    else if (char === ',' && depth === 0) {
      parts.push(code.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(code.slice(from));
  return parts.map((part) => part.trim()).filter(Boolean);
}

function readProofs(text: string): FormalProof[] {
  const pattern =
    /(conditional\s+)?formal_proof\s+using\s+(\w+)\s+at\s+"([^"]+)"(?:\s+assuming\s+([^,\]]+))?/g;
  return [...text.matchAll(pattern)].map((match) => ({
    kind: match[2] as string,
    url: match[3] as string,
    assumes: match[4]?.trim().split(/\s+/) ?? [],
    conditional: match[1] !== undefined,
  }));
}

/** Removes blank lines left by comments and the indentation all lines share. */
function tidy(text: string): string {
  const lines = text
    .split('\n')
    .map((line) => line.trimEnd())
    .filter(Boolean);
  const indents = lines.slice(1).map((line) => line.length - line.trimStart().length);
  const shared = indents.length > 0 ? Math.min(...indents) : 0;
  return lines
    .map((line, index) => (index === 0 ? line.trimStart() : line.slice(shared)))
    .join('\n');
}

interface Scope {
  readonly name: string;
  readonly namespace: boolean;
  readonly variables: string[];
}

const NAME = String.raw`(?:«[^»\n]*»|[^\s:()\[\]{}⦃⦄«»,])+`;
const COMMAND =
  /^(?:[^\S\n]*(@\[)|(?:(?:public|private|protected|noncomputable|nonrec|partial|unsafe|meta)\s+)*(?:(namespace|section|end|mutual|variable)(?![\p{L}\p{N}_.'])|(theorem|lemma|def|abbrev|instance|structure|class|inductive|opaque|axiom|example)\s))/gmu;
const DECLARATION = new RegExp(
  String.raw`\s*(?:(?:public|private|protected|noncomputable|nonrec|partial|unsafe|meta)\s+)*(theorem|lemma|def|abbrev|instance|structure|class|inductive|opaque)\s+(${NAME})`,
  'uy',
);

export function parseLeanFile(source: string): LeanFile {
  const normalized = source.replaceAll('\r\n', '\n');
  const { code, text, moduleDocs, docs: declarationDocs } = mask(normalized);
  const scopes: Scope[] = [{ name: '', namespace: false, variables: [] }];
  const declarations: LeanDeclaration[] = [];
  let localVariables: string[] = [];
  const inner = () => scopes[scopes.length - 1] as Scope;

  COMMAND.lastIndex = 0;
  for (let match = COMMAND.exec(code); match; match = COMMAND.exec(code)) {
    const [whole, attribute, scopeWord] = match;
    const after = match.index + whole.length;

    if (attribute) {
      const start = after - 1;
      const end = bracketEnd(code, start);
      const attributeCode = code.slice(start + 1, end - 1);
      DECLARATION.lastIndex = end;
      const declared = DECLARATION.exec(code);
      const category = /(?:^|,)\s*category\s+(research\s+\w+|\w+)/.exec(attributeCode)?.[1];
      if (declared && category) {
        const nameEnd = DECLARATION.lastIndex;
        const proofStart = signatureEnd(code, nameEnd);
        const signature = code.slice(nameEnd, proofStart);
        const question = /(?:^|,)\s*question(\s+value)?\s*(?:,|$)/.exec(attributeCode);
        declarations.push({
          keyword: declared[1] as string,
          name: qualify(scopes, (declared[2] as string).replace(/\.$/, '')),
          category: category.replace(/\s+/g, ' '),
          question: question ? (question[1] ? 'value' : 'yes_no') : null,
          subjects: (/(?:^|,)\s*AMS((?:\s+\d+)+)/.exec(attributeCode)?.[1] ?? '')
            .split(/\s+/)
            .filter(Boolean),
          proofs: readProofs(text.slice(start + 1, end - 1)),
          statement: tidy(text.slice(nameEnd, proofStart)),
          variables: [...scopes.flatMap((scope) => scope.variables), ...localVariables],
          negated: isNegated(signature),
          doc: declarationDocs.get(normalized.slice(0, match.index).trimEnd().length) ?? '',
          attributes: splitAttributes(attributeCode).map(
            (part) => part.replace(/^conditional\s+/, '').split(/\s+/)[0] as string,
          ),
          line: code.slice(0, match.index).split('\n').length,
        });
        COMMAND.lastIndex = proofStart;
      } else {
        // `@[expose] public section` opens a scope, and `@[simp] theorem` ends a
        // `variable … in`. Rewind so the next match sees what follows the bracket.
        const rest = /[^\S\n]*(?:(?:public|noncomputable|meta)\s+)*section(?![\p{L}\p{N}_.'])/uy;
        rest.lastIndex = end;
        if (rest.test(code)) {
          scopes.push({ name: '', namespace: false, variables: [] });
          COMMAND.lastIndex = rest.lastIndex;
        } else {
          COMMAND.lastIndex = end;
        }
      }
      localVariables = [];
      continue;
    }

    if (!scopeWord) {
      localVariables = [];
      continue;
    }
    const line = code.slice(after, lineEnd(code, after)).trim();
    if (scopeWord === 'namespace') {
      scopes.push({ name: line, namespace: true, variables: [] });
    } else if (scopeWord === 'section') {
      scopes.push({ name: line, namespace: false, variables: [] });
    } else if (scopeWord === 'mutual') {
      scopes.push({ name: '', namespace: false, variables: [] });
    } else if (scopeWord === 'variable') {
      const end = commandEnd(code, after);
      const body = tidy(text.slice(after, end)).replace(/\s+/g, ' ').trim();
      if (/\sin$/.test(body)) localVariables.push(body.replace(/\s+in$/, ''));
      else inner().variables.push(body);
    } else {
      closeScope(scopes, line);
    }
  }

  const docs = moduleDocs.join('\n');
  return {
    title: /^\s*#\s+(.+)$/m.exec(docs)?.[1]?.trim() ?? null,
    references: [...new Set(docs.match(/https?:\/\/[^\s)\]>"'`,]+/g) ?? [])].map((url) =>
      url.replace(/[.;:]+$/, ''),
    ),
    declarations,
  };
}

function lineEnd(code: string, from: number): number {
  const end = code.indexOf('\n', from);
  return end === -1 ? code.length : end;
}

/** A command runs until the next line that starts in column 0. */
function commandEnd(code: string, from: number): number {
  const next = /\n(?=\S)/g;
  next.lastIndex = from;
  return next.exec(code)?.index ?? code.length;
}

/** `end A.B` closes `namespace A.B`, or `namespace A` followed by `namespace B`. */
function closeScope(scopes: Scope[], name: string): void {
  if (name === '') {
    if (scopes.length === 1) throw new LeanSyntaxError('`end` without an open section');
    scopes.pop();
    return;
  }
  let remaining = name;
  while (remaining !== '') {
    const scope = scopes.length > 1 ? scopes.pop() : undefined;
    if (!scope) throw new LeanSyntaxError(`\`end ${name}\` closes nothing`);
    if (scope.name === remaining) return;
    if (scope.name !== '' && remaining.endsWith(`.${scope.name}`)) {
      remaining = remaining.slice(0, -scope.name.length - 1);
    } else if (scope.name.endsWith(`.${remaining}`)) {
      // `end B` inside `namespace A.B` leaves `A` open.
      scopes.push({ ...scope, name: scope.name.slice(0, -remaining.length - 1) });
      return;
    } else {
      throw new LeanSyntaxError(`\`end ${name}\` does not match \`${scope.name || 'section'}\``);
    }
  }
}

function qualify(scopes: readonly Scope[], name: string): string {
  if (name.startsWith('_root_.')) return name.slice('_root_.'.length);
  return [...scopes.filter((scope) => scope.namespace).map((scope) => scope.name), name].join('.');
}
