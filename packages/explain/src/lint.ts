import { adviceIn } from '@whatssettled/core/medical';
import { explanationBody } from '@whatssettled/core/records';
import katex from 'katex';
import { wrongSums } from './arithmetic.ts';
import type { PackEntry } from './pack.ts';
import { readingGrade, sentencesOf, wordsOf } from './reading-level.ts';
import type { Draft } from './schema.ts';

export const MAX_GRADE = 10;
/** The prompt asks for 25. A few words over is not worth a second draft. */
const MAX_SENTENCE_WORDS = 30;
/** An explanation's own question sits above its text, where a long one looks wrong. */
const MAX_ONE_LINE_WORDS = 25;

/** The prompt asks for a narrower range. Outside these the page looks wrong. */
const WORD_LIMITS = {
  what_is_asked: [60, 180],
  why_it_matters: [45, 145],
  real_world: [25, 120],
} as const;

/** The full question with its conditions. Below this it is most likely only the short one. */
const EXACT_WORDS = [15, 260] as const;

const BANNED =
  /\b(?:simply|obviously|just|trivial(?:ly)?|(?:un)?solved|(?:un)?proven|breakthroughs?|revolutionary|finally)\b/giu;

/** Wording that would become false when a proof is accepted. The checker looks for the rest. */
const STATUS =
  /\b(?:(?:still|remains?) (?:an? )?(?:open|unknown|unproved|a mystery)|unproved|unresolved|open (?:problem|question)s?|(?:nobody|no one|no-one) (?:has|knows|yet|can)|yet to be|not yet|to this day|proof (?:is|was|has been) (?:claimed|announced|found)|claim(?:s|ed)? (?:a|to have a) proof)\b/giu;

/** Our own words for the material the model gets, which readers have never seen. */
const OUR_WORDS =
  /\bthe (?:pack|sources? (?:for|of|behind) this page)\b|\b(?:sources?|summary|abstract|paper)\b[^.]{0,60}\b(?:names?|describes?|mentions?|documents?|records?|states?) no\b/iu;

/** A writer with too little to go by says so, in place of the statement. */
const NO_STATEMENT =
  /\bno (?:formal|exact|full|precise) (?:statement|claim|formulation)\b|\bstatement\b[^.]{0,60}\bis (?:not (?:given|reproduced|stated)|missing)\b|\bonly (?:by|its) (?:the )?(?:name|title)\b/iu;
const ASKS_FOR_STATEMENT = /^What does\b.*\b(?:say|state|claim|ask)\?$/iu;

interface Passage {
  readonly where: string;
  readonly text: string;
  readonly cites: readonly string[] | null;
}

function passagesOf(draft: Draft): Passage[] {
  const list = (where: string, items: Draft['what_is_asked']) =>
    items.map((item, index) => ({ where: `${where}[${index}]`, ...item }));
  return [
    { where: 'one_line', ...draft.one_line },
    ...list('what_is_asked', draft.what_is_asked),
    ...list('why_it_matters', draft.why_it_matters),
    ...list('real_world', draft.real_world.text),
    ...draft.parts.map((part) => ({ where: `parts ${part.statement_id}`, ...part.plain })),
    ...draft.terms.map(({ term, meaning }) => ({
      where: `terms "${term}"`,
      text: `${term}: ${meaning}`,
      cites: null,
    })),
  ];
}

/** Mathematics reads as one short word, and the markup is not read at all. */
function readable(text: string): string {
  return text.replace(/\$[^$]*\$/g, 'x').replace(/[*`]/g, '');
}

function markupProblems({ where, text }: Passage): string[] {
  const problems: string[] = [];
  if (/<\/?[a-z]|https?:|\]\(|^\s*[-#]\s/imu.test(text)) {
    problems.push(`${where} has markup that is not allowed. Use only $...$, ** and *.`);
  }
  const pieces = text.split('$');
  if (pieces.length % 2 === 0) {
    return [...problems, `${where} has a dollar sign without a partner. Write money in words.`];
  }
  for (const formula of wrongSums(text)) {
    problems.push(
      `${where} has a calculation that is wrong: "${formula}". Work out both sides and correct it, also where a source has it that way.`,
    );
  }
  for (const source of pieces.filter((_, index) => index % 2 === 1)) {
    // Two prices in one sentence look like a formula with words in it.
    const words = source.replace(/\\[a-z]+(?:\{[^{}]*\})?/gi, ' ');
    if (source.trim() === '' || /[a-z]{2,}\s+[a-z]{2,}/i.test(words)) {
      problems.push(`${where} has words between dollar signs: "${source}".`);
      continue;
    }
    try {
      // The site renders with the same settings, and stops the build on an error.
      katex.renderToString(source, { output: 'mathml', throwOnError: true, strict: 'error' });
    } catch {
      problems.push(`${where} has mathematics that KaTeX cannot read: "${source}".`);
    }
  }
  return problems;
}

function statusProblems({ where, text }: Passage): string[] {
  const status = readable(text).match(STATUS) ?? [];
  return status.map((words) => `${where} says something about status: "${words}".`);
}

function wordProblems({ where, text }: Passage): string[] {
  const plain = readable(text);
  const banned = [...new Set((plain.match(BANNED) ?? []).map((word) => word.toLowerCase()))];
  return [
    ...banned.map((word) => `${where} uses the word "${word}", which is not allowed.`),
    ...statusProblems({ where, text, cites: null }),
    ...sentenceProblems({ where, text }),
  ];
}

function sentenceProblems({ where, text }: Pick<Passage, 'where' | 'text'>): string[] {
  const plain = readable(text);
  return [
    ...(OUR_WORDS.test(plain)
      ? [
          `${where} speaks of the pack or the source of this page. Readers do not know them: name the thing itself, or leave it out.`,
        ]
      : []),
    ...(plain.includes('!') ? [`${where} has an exclamation mark.`] : []),
    ...sentencesOf(plain)
      .filter((sentence) => wordsOf(sentence).length > MAX_SENTENCE_WORDS)
      .map((sentence) => `${where} has a sentence that is too long: "${sentence}"`),
  ];
}

function citeProblems({ where, cites }: Passage, entries: ReadonlyMap<string, unknown>): string[] {
  if (cites === null) return [];
  if (cites.length === 0) return [`${where} cites nothing.`];
  return cites
    .filter((id) => !entries.has(id))
    .map((id) => `${where} cites "${id}", which is not in the pack.`);
}

function questionProblems(where: string, text: string): string[] {
  const question = readable(text);
  return [...(question.trim().endsWith('?') ? [] : [`${where} must end with a question mark.`])];
}

/**
 * The same rules for a question that stands alone. It may run as long as any other sentence:
 * a few words over the 25 the prompt asks for are better than no question at all.
 */
export function lintQuestion(text: string): string[] {
  const passage = { where: 'question', text, cites: null };
  const words = wordsOf(readable(text)).length;
  return [
    ...(words > MAX_SENTENCE_WORDS
      ? [`question has ${words} words. Cut it to 25 or fewer by leaving out a condition.`]
      : []),
    ...questionProblems('question', text),
    ...markupProblems(passage),
    ...wordProblems(passage),
    ...(sentencesOf(readable(text)).length > 1 ? ['question has more than one sentence.'] : []),
  ];
}

/** The same rules for a sentence that stands as the name of a part. */
export function lintPart(text: string): string[] {
  const passage = { where: 'the sentence', text, cites: null };
  const plain = readable(text);
  return [
    ...(plain.trim().endsWith('.') ? [] : ['the sentence must end with a period.']),
    // The page cuts a name off at one.
    ...(plain.includes(';') ? ['the sentence has a semicolon.'] : []),
    ...(sentencesOf(plain).length > 1 ? ['there is more than one sentence.'] : []),
    ...markupProblems(passage),
    ...wordProblems(passage),
  ];
}

/** For a text whose first line was checked before, and may be longer than a new one. */
export const withoutLine = (draft: Draft): Draft => ({
  ...draft,
  one_line: { ...draft.one_line, text: 'Is it so?' },
});

function sizeProblems(draft: Draft): string[] {
  const problems: string[] = [];
  if (wordsOf(readable(draft.one_line.text)).length > MAX_ONE_LINE_WORDS) {
    problems.push(`one_line has more than ${MAX_ONE_LINE_WORDS} words.`);
  }
  problems.push(...questionProblems('one_line', draft.one_line.text));
  const sections = {
    what_is_asked: draft.what_is_asked,
    why_it_matters: draft.why_it_matters,
    real_world: draft.real_world.text,
  };
  for (const [name, [min, max]] of Object.entries(WORD_LIMITS)) {
    const text = sections[name as keyof typeof sections].map((item) => item.text).join(' ');
    const count = wordsOf(readable(text)).length;
    if (count < min || count > max) {
      problems.push(`${name} has ${count} words. It needs ${min} to ${max}.`);
    }
  }
  if (draft.terms.length > 6) problems.push('terms has more than 6 entries.');
  return problems;
}

/** The page puts the answer above everything else, so a long one would hide the rest. */
const MAX_OUTCOME_WORDS = 95;
/** A short text about one subject repeats its names, which the measure takes for hard words. */
const MAX_OUTCOME_GRADE = 12;

/** The rules for the answer to a settled question. It may talk about status, which is its point. */
export function lintOutcome(
  paragraphs: Draft['what_is_asked'],
  entries: readonly Pick<PackEntry, 'id'>[],
): string[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const all = paragraphs.map((each) => readable(each.text)).join(' ');
  const words = wordsOf(all).length;
  const grade = readingGrade(all, []);
  return [
    ...(words > MAX_OUTCOME_WORDS ? [`It has ${words} words. Cut it to 80 or fewer.`] : []),
    ...(paragraphs.length > 2 ? ['It has more than two paragraphs.'] : []),
    ...(grade > MAX_OUTCOME_GRADE
      ? [`It reads at school grade ${grade.toFixed(1)}. Use shorter sentences and words.`]
      : []),
    ...paragraphs.flatMap((each, index) => {
      const passage = { where: `answer[${index}]`, ...each };
      return [
        ...citeProblems(passage, byId),
        ...markupProblems(passage),
        ...sentenceProblems(passage),
      ];
    }),
  ];
}

/**
 * The full statement keeps the terms of its field, because the text above it has the plain
 * version. So neither the reading level nor the length of its sentences counts.
 */
function exactProblems(
  exact: NonNullable<Draft['exact_statement']>,
  entries: ReadonlyMap<string, unknown>,
): string[] {
  const words = wordsOf(exact.map(({ text }) => readable(text)).join(' ')).length;
  const [min, max] = EXACT_WORDS;
  return [
    ...(words < min || words > max
      ? [`exact_statement has ${words} words. It needs ${min} to ${max}.`]
      : []),
    ...(exact.some(({ text }) => NO_STATEMENT.test(text))
      ? ['exact_statement says that the statement is missing. Give the statement.']
      : []),
    ...exact.flatMap((each, index) => {
      const passage = { where: `exact_statement[${index}]`, ...each };
      return [
        ...citeProblems(passage, entries),
        ...markupProblems(passage),
        ...statusProblems(passage),
        ...(OUR_WORDS.test(each.text)
          ? [`${passage.where} speaks of the pack or the source of this page.`]
          : []),
      ];
    }),
  ];
}

/** The faults of a statement that is added to a text on a page. */
export function lintExact(
  exact: NonNullable<Draft['exact_statement']>,
  entries: readonly { readonly id: string }[],
): string[] {
  return exactProblems(exact, new Map(entries.map((entry) => [entry.id, entry])));
}

/**
 * What code can mend without a new draft: it leaves out a term that is explained at too great
 * a length, and sentences that speak of the pack.
 */
export function mendDraft(draft: Draft): Draft {
  const mended = (paragraphs: Draft['what_is_asked']) =>
    paragraphs
      .map(({ text, cites }) => ({
        text: OUR_WORDS.test(readable(text))
          ? text
              .split(/(?<=[.?!]) (?=\p{Lu})/u)
              .filter((sentence) => !OUR_WORDS.test(readable(sentence)))
              .join(' ')
          : text,
        cites,
      }))
      .filter(({ text }) => text !== '');
  return {
    ...draft,
    why_it_matters: mended(draft.why_it_matters),
    real_world: { ...draft.real_world, text: mended(draft.real_world.text) },
    terms: draft.terms.filter(
      ({ term, meaning }) =>
        sentenceProblems({ where: 'terms', text: `${term}: ${meaning}` }).length === 0,
    ),
  };
}

/** The added rule for health, genes and the brain: no doses, and nothing that anybody should do. */
export function lintHealth(draft: Draft): string[] {
  const exact = (draft.exact_statement ?? []).map(({ text }) => ({
    where: 'exact_statement',
    text,
  }));
  return [...passagesOf(draft), ...exact].flatMap(({ where, text }) => {
    const advice = adviceIn(readable(text));
    return advice
      ? [
          `${where} gives a dose or tells people what to do: "${advice}". Explain the question, and say what studies measured.`,
        ]
      : [];
  });
}

/** The rules of SPEC 4.6 and 6.7 that code can check. Each problem is written for the writer. */
export function lintDraft(
  draft: Draft,
  entries: readonly Pick<PackEntry, 'id' | 'kind'>[],
  statementIds: readonly string[],
  needsExact = false,
): string[] {
  const passages = passagesOf(draft);
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const problems = [
    ...sizeProblems(draft),
    ...(needsExact ? exactProblems(draft.exact_statement ?? [], byId) : []),
    ...(ASKS_FOR_STATEMENT.test(draft.one_line.text)
      ? ['one_line asks what the statement is. Ask what it states.']
      : []),
    ...passages.flatMap((passage) => [
      ...citeProblems(passage, byId),
      ...markupProblems(passage),
      ...wordProblems(passage),
    ]),
  ];

  const described = draft.parts.map((part) => part.statement_id);
  const wanted = [...statementIds].sort().join(', ');
  if ([...described].sort().join(', ') !== wanted) {
    problems.push(`parts must describe each of these once: ${wanted}.`);
  }

  const { kind, text } = draft.real_world;
  const citesReference = text.some(({ cites }) =>
    cites.some((id) => ['reference', 'brief'].includes(byId.get(id)?.kind ?? '')),
  );
  if (kind !== 'none_known' && !citesReference) {
    problems.push(`real_world says "${kind}" but cites no reference text for it.`);
  }

  const grade = readingGrade(
    passages.map((passage) => readable(passage.text)).join(' '),
    draft.terms.map((entry) => entry.term),
  );
  if (grade > MAX_GRADE) {
    problems.push(
      `The text reads at school grade ${grade.toFixed(1)}. It must be ${MAX_GRADE} or lower: use shorter sentences and words.`,
    );
  }

  // Last, because the messages above say more about the same fault.
  if (problems.length === 0) {
    const stored = explanationBody.safeParse(draft);
    if (!stored.success) problems.push(...stored.error.issues.map((issue) => issue.message));
  }
  return problems;
}
