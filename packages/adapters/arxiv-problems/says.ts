import type { AbstractPiece } from '@whatssettled/core';

/** Papers say more than a reader of a list needs. Whole sentences, up to about this length. */
const MAX_LENGTH = 700;

/** What a full stop can follow without ending a sentence: an initial, or a shortened word. */
const SHORTENED = String.raw`\b(?:\p{Lu}|al|cf|vs|resp|etc|e\.g|i\.e|[Nn]os?|pp|[Vv]ol|St|Dr|Prof|Acad|Adv|Alg|Amer|Ann|Appl|Bull|Combin|Comm|Discrete|Duke|Invent|Lett|Math|Phys|Proc|Rev|Sci|Soc|Theor|Trans|Univ)\.`;
/** What TeX writes for marks that a reader knows. Inside a formula they mean something else. */
const PUNCTUATION: Record<string, string> = { '``': '“', "''": '”', '---': '—', '--': '–' };

const SENTENCE_END = new RegExp(String.raw`(?<=[.?!])(?<!${SHORTENED})\s+(?=[\p{Lu}$(])`, 'u');

const OPEN_WORDS = 'open|unsolved|unresolved|unknown';
/** The sentence itself asks, or says that nobody knows. */
const ASKS = new RegExp(
  String.raw`\bwe (?:(?!(?:the|an?|this|that|these|our|its|their)\b)\w+ ){0,3}(?:conjecture|ask|pose)\b` +
    String.raw`|\b(?:remains?|still|is|are|left|leaves?|leaving) (?:\w+ ){0,3}(?:${OPEN_WORDS})\b` +
    String.raw`|\bopen (?:problem|question|conjecture)s?\b`,
  'i',
);
/** It names a conjecture or a question. */
const NAMES = new RegExp(
  String.raw`\b(?:is|are|been) (?:not (?:yet )?known|(?:\w+ )?(?:conjectured|believed))\b` +
    String.raw`|\b(?:propose|formulate|state|pose|raise|present|suggest|offer|make|give|put forward|introduce|discuss)s? (?:\S+ ){0,5}(?:conjectures?|questions?|problems?)\b` +
    String.raw`|\bconjecture (?:that|states|asserts|says|predicts|of|is|on|for|about|concerning)\b` +
    String.raw`|\bconjectured? (?:that|to)\b|\bquestion (?:of )?(?:whether|if|how)\b`,
  'i',
);
/** It speaks of a result, so what it names may be the thing the paper settles. */
const RESULT =
  /\b(?:prov(?:e|es|ed|en|ing)|proofs?|disprov\w*|settl\w*|resol(?:ve|ves|ved|ving|ution)|confirm\w*|counter-?examples?|refut\w*|solv(?:e|es|ed|ing)|answer\w*|verif\w*|establish\w*|show(?:s|n)?|false)\b/i;
/** "We solve a problem left open by Piau." */
const CLOSES = new RegExp(
  String.raw`\b(?:solv|settl|resolv|answer)\w*\b[^.]{0,80}\b(?:${OPEN_WORDS})\b`,
  'i',
);

function isQuestion(sentence: string): boolean {
  if (ASKS.test(sentence) && !CLOSES.test(sentence)) return true;
  return NAMES.test(sentence) && !RESULT.test(sentence);
}

/** Puts formulas between dollar signs, and takes out commands that only style the text. */
export function tidyTex(text: string): string {
  return text
    .replace(/\\[()]/g, '$')
    .replace(/\\[[\]]/g, '$$$$')
    .replace(/~?\\cite[a-z]*\*?(?:\[[^\]]*\])*\{[^{}]*\}/g, '')
    .replace(/\\(?:emph|textit|textbf|textrm|textsc)\{([^{}]*)\}/g, '$1')
    .replace(/\{\\(?:em|it|bf|rm|sc|sl)\s+([^{}]*)\}/g, '$1')
    .replace(/(\$+)[^$]*\1|``|''|---?/g, (found) => PUNCTUATION[found] ?? found)
    .replace(/\s+/g, ' ')
    .trim();
}

/** Which sentences of a tidied abstract say what is not known. */
function chosenFrom(sentences: readonly string[]): boolean[] {
  let count = 0;
  let length = 0;
  let isFull = false;
  return sentences.map((sentence) => {
    // A formula cut in two would spoil the rest of the text.
    if (isFull || !isQuestion(sentence) || sentence.split('$').length % 2 === 0) return false;
    if (count > 0 && length + sentence.length > MAX_LENGTH) {
      isFull = true;
      return false;
    }
    count += 1;
    length += sentence.length;
    return true;
  });
}

/**
 * The sentences of an abstract that say what is not known, in the authors' words. Null when
 * there are none, because then nothing tells a reader what the problem is.
 */
export function openProblemIn(abstract: string): string | null {
  const sentences = tidyTex(abstract).split(SENTENCE_END);
  const isChosen = chosenFrom(sentences);
  return sentences.filter((_, i) => isChosen[i]).join(' ') || null;
}

/**
 * A tidied abstract in as few pieces as possible, with those sentences apart. A formula that
 * was cut in two is whole again, because neither half is ever chosen.
 */
export function piecesOf(abstract: string): AbstractPiece[] {
  const sentences = abstract.split(SENTENCE_END);
  const isChosen = chosenFrom(sentences);
  const pieces: AbstractPiece[] = [];
  for (const [i, text] of sentences.entries()) {
    const asks = isChosen[i] ?? false;
    const last = pieces.at(-1);
    if (last?.asks === asks) last.text += ` ${text}`;
    else pieces.push({ text, asks });
  }
  return pieces;
}
