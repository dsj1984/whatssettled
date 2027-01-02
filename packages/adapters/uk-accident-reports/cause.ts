/** Finds the sentence of a summary that says what caused an accident. */

/** What a report can be about. A sentence on the cause of something else, such as a death, is no answer. */
const EVENT = `(?:accident|incident|collision|derailment|grounding|stranding|fire|explosion|capsize|sinking|foundering|flooding|crash|runaway|near miss|overspeed(?:ing)?|dangerous occurrence|SPAD|signal passed at danger|overrun|excursion|contact|fatality|loss of (?:control|power|propulsion|separation|steering)|(?:engine|structural|hull|landing gear|power|electrical) failures?|(?:fuel|oil) leak|heavy landing|hard landing)s?`;
const THE_EVENT = String.raw`\b(?:the|this|both) (?:[\w-]+ ){0,2}?${EVENT}\b`;

const CAUSE = new RegExp(
  [
    String.raw`(?<!\b(?:contributory|possible) )\bcauses? of (?:the|this) (?:[\w-]+ ){0,2}?${EVENT}\b[^,;]{0,80}? (?:was|were|is)\b(?! (?:not|considered|investigated|unknown))`,
    String.raw`(?<!\bof )${THE_EVENT}[^,;]{0,60}? (?:was|were) (?:(?!not\b)[\w-]+ ){0,2}?(?:caused by|due to|the result of|attributed to)\b`,
    String.raw`(?<!\bof )${THE_EVENT}[^,;]{0,60}? (?:(?:occurred|happened) (?:[\w-]+ )?(?:because|due to|as a result of)|resulted from)\b`,
    String.raw`\b(?:ran away|derailed|collided|capsized|sank|foundered|grounded|ran aground) because\b`,
  ].join('|'),
  'i',
);

const UNKNOWN = new RegExp(
  [
    String.raw`\bcauses? of (?:the|this) (?:[\w-]+ ){0,2}?${EVENT}\b.{0,60}? (?:not|never) (?:be |been )?(?:positively |conclusively )?(?:determined|established|identified|found)\b`,
    String.raw`\b(?:not possible to|unable to|could not|did not) (?:positively |conclusively )?(?:determine|establish|identify) (?:the|a|any)(?: definitive| exact| precise)? causes? of (?:the|this) (?:[\w-]+ ){0,2}?${EVENT}\b`,
  ].join('|'),
  'i',
);

/** Sentences that only rule something out, or speak of accidents in general. */
const NO_ANSWER =
  /\b(?:unlikely|whether|not possible|unable to|no (?:\w+ )?cause|one of many|did this|(?:two|three|four|several) (?:\w+ )?factors)\b/i;

const HEDGE =
  /\b(?:probabl[ey]|likely|possibl[ey]|may|might|could have|suggests?|appears?|consistent with|(?:is|was) believed|(?:is|was) considered)\b/i;

/** A longer one says more than one thing, and the page has no room for it. */
const LONGEST = 480;
/** Nobody should read here how a person took their life. */
const PRIVATE = /\b(?:suicid\w*|deliberate\w*|intentional\w*|mental health)\b/i;

export type Certainty = 'found' | 'likely' | 'unknown';

/** Paragraphs of the summary, and then sentences. "G. Smith" and "No. 2 engine" do not end one. */
function sentencesOf(text: string): string[] {
  return text.split(/\n\s*\n/).flatMap((paragraph) =>
    paragraph
      .split(/\s+/)
      .join(' ')
      .trim()
      .split(/(?<=[A-Za-z\d)” ]{2}\.)(?<!\b(?:No|Nos|approx|Capt|Mr|Mrs|Dr)\.) (?=[A-Z“])/),
  );
}

/** Null when no sentence says it outright. Most such reports give the cause only in their PDF. */
export function causeIn(text: string): { cause: string; certainty: Certainty } | null {
  const sentences = sentencesOf(text);
  const cause = sentences.find((each) => CAUSE.test(each) && !NO_ANSWER.test(each));
  if (cause) {
    if (cause.length > LONGEST || PRIVATE.test(text)) return null;
    return { cause, certainty: HEDGE.test(cause) ? 'likely' : 'found' };
  }
  const unknown = sentences.find((each) => UNKNOWN.test(each));
  return unknown && unknown.length <= LONGEST && !PRIVATE.test(text)
    ? { cause: unknown, certainty: 'unknown' }
    : null;
}

/** What the sentence calls it, such as "loss of power". */
export const eventIn = (sentence: string): string =>
  new RegExp(String.raw`\b${EVENT}\b`, 'i').exec(sentence)?.[0].toLowerCase() ?? 'accident';
