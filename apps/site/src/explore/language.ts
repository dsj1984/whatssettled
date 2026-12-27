// How people word a search, and how pages word the same thing. General knowledge of English
// only: nothing here names one page. Another name of one page belongs to its aliases.

/** Words that shape a question and say nothing of its subject. */
const ASKING = new Set(
  'do does did can could will would should shall may might must be been being was were am has have had having what why how when where who whom whose which there their they them we us our you your i my me he she his her not no yes if so than then too very really ever still just about into out up over because other cause causes caused causing make makes made get gets happen happens anyone someone anything something'.split(
    ' ',
  ),
);

/**
 * Words that are about the kind of answer and seldom on the page: "homeopathy efficacy" is a search
 * for homeopathy. They help to choose between pages, and a page without them still matches.
 */
const VAGUE = new Set(
  'problem question conjecture hypothesis theorem theory paradox proof prove proved proven solution solve solved answer explanation explain mystery mysterious work works working efficacy effective effectiveness effect effects evidence true false real really fake myth hoax debunked pseudoscience anomaly puzzle controversy debate status discovery discovered found exist exists existence nature mechanism mechanisms meaning purpose function reason start begin began first new recent latest actually claim claims study studies research replication replicate replicated science scientific scientists experiment many much any all people someone called people influence responsible reliably hold holds different go going causality causation'.split(
    ' ',
  ),
);

/** Each line is one meaning. A search for any of them also finds the others. */
const MEANINGS = `
ai|artificial intelligence|machine intelligence
aids|hiv
alien|aliens|extraterrestrial|extraterrestrial life
amoc|atlantic overturning|atlantic meridional overturning circulation|gulf stream
antimatter|antiparticle|baryon asymmetry|baryogenesis
ancestor|ancestry
ape|apes|chimpanzee|chimp|chimps
asteroid|meteorite|impact
autumn|fall
baby|babies|infant|infants|newborn
begin|start|origin|arise|beginning
big bang|early universe
body|bodies|human body
bomb|bombs|explosion|explosions|weapon|weapons
brain|brains|neural
burial|buried|tomb|grave
cancer|tumor|tumour|carcinoma
car|cars|automobile|vehicle
cardiac|heart
cfc|cfcs|chlorofluorocarbon|chlorofluorocarbons|spray cans
child|children|kid|kids
climate change|global warming|warming
co2|carbon dioxide
collapse|shutdown|stop
colour|color
conscious|consciousness|subjective experience|qualia
corona|coronavirus|covid|covid 19|sars cov 2
cosmos|cosmic|universe
cot death|sids
cure|cured|eradication
death penalty|capital punishment|execution
decipher|deciphered|decipherment|read|decode|decoded
depressed|depression|depressive
destroy|destroyed|lost|loss
digit|digits|decimal
dinosaur|dinosaurs|cretaceous
dna|genome|genetic
drug|drugs|medicine|medication
earthquake|earthquakes|seismic|quake
epstein barr|ebv
etiology|aetiology|cause
evolve|evolved|evolution|evolutionary
expand|expanding|expansion
extinct|extinction|die out|died out|killed
fast radio burst|fast radio bursts|frb|frbs|radio flashes
free will|free will problem
fission|splitting the atom
forecast|forecasting|predict|prediction
forever|infinitely many|infinitely|infinite|infinitude|infinity
galactic|galaxy|milky way
gene editing|crispr|genome editing
geocentric|earth centered|earth at the center of the universe|ptolemaic
gravitational waves|gravitational radiation|ripples in spacetime|ripples in space
gravity|gravitational
greenhouse gas|greenhouse gases|carbon dioxide
gun|guns|firearm|firearms
happiness|happy|well being|wellbeing
heal|healing|recover|recovery
hieroglyph|hieroglyphs|hieroglyphics|script
high blood pressure|hypertension
human|humans|man|mankind
human activities|anthropogenic|man made|human caused
hpv|papillomavirus|human papillomavirus
injection|shot|shots|jab|jabs|vaccine|vaccines|vaccination|immunization
intelligence|smart|smarter|iq
job|jobs|employment|unemployment
kidney|renal
liver|hepatic
machine|machines|computer|computers|program
mars|martian
mercury poisoning|mercury
meditation|mindfulness
mind|mental
moon|lunar
ms|multiple sclerosis
national ignition facility|nif
murder|murders|homicide|killings
music|musical
myocardial infarction|heart attack
neutrinoless double beta decay|majorana
norse|viking|vikings
obese|obesity|overweight
ozone hole|ozone layer|ozone
pair|pairs|two
planet x|planet nine|planet 9|ninth planet
plate tectonics|continental drift|tectonic plates|moving continents
poor|poverty
prime|primes|prime numbers
quake|earthquake
random|normal|randomness
roman|rome
sea|ocean|marine
seawall|seawalls|sea wall|sea walls
second language|foreign language
sex|sexual reproduction
sleep|sleeping
smoking|smoke|tobacco|cigarette|cigarettes
solar|sun
speed|velocity
stem cell|stem cells|pluripotent
stomach ulcer|stomach ulcers|peptic ulcer|peptic ulcers
stroke|cerebrovascular
summer break|summer vacation|summer holiday|summer holidays
sun like|sunlike
superconductor|superconductors|superconductivity|superconducting
superluminal|faster than light|faster than the speed of light
teach|teaching|instruction
teen|teens|teenager|teenagers|adolescent|adolescents|adolescence
think|thinking|thought
three|3
two|2
four|4
nine|9
ten|10
war|wars|conflict
walk|walking
weight loss|lose weight
write|writing|script|wrote
`
  .trim()
  .split('\n')
  .map((line) => line.split('|').map((phrase) => phrase.split(' ')));

const BRITISH: readonly [RegExp, string][] = [
  [/oe/g, 'e'],
  [/ae/g, 'e'],
  [/our(?=s|ed|ing|$)/g, 'or'],
  [/re(?=s?$)/, 'er'],
  [/is(?=e|ing|ation)/g, 'iz'],
];
const ENDINGS =
  /(?:izations?|ations?|itions?|ments?|ness|ities|ity|itude|ings?|ies|ed|es|er|ers|ions?|ive|ics?|ally|ly|als?|e|y|s)$/;

/** The part that the forms of a word share, such as "decipher" of "decipherment". */
export function stemOf(word: string): string {
  if (word.length < 4 || !/^[a-z]+$/.test(word)) return word;
  let stem = BRITISH.reduce((text, [from, to]) => text.replace(from, to), word);
  for (let round = 0; round < 3; round++) {
    const shorter = stem.replace(ENDINGS, '');
    // What is left must still look like a word.
    if (shorter === stem || shorter.length < 3 || !/[aeiouy]/.test(shorter)) break;
    if (round > 0 && shorter.length < 5) break;
    stem = shorter;
  }
  return stem.replace(/([bdgkmnprt])\1$/, '$1');
}

/** One thing that a search asks for, with every way to say it. */
export interface Term {
  /** As it was typed. */
  text: string;
  /** Each way is some words that a page must have together. The first is the one typed. */
  ways: { words: string[]; weight: number }[];
  isVague: boolean;
}

/** Another word for the same thing counts a little less than the word itself. */
const OTHER_WORD = 0.8;

const startsAt = (words: readonly string[], phrase: readonly string[], at: number) =>
  phrase.every((word, i) => words[at + i] === word);

/** Letters and digits that a page may write apart, such as "K2-18 b" for "k2 18b". */
function apart(word: string): string[] | null {
  const parts = word.match(/\p{L}+|\p{N}+/gu) ?? [];
  return parts.length > 1 ? parts : null;
}

/**
 * A search without the words around its subject, such as "long covid" for "why does long covid
 * happen". It may be the name of a page.
 */
export function subjectOf(words: readonly string[], isSkipped: (word: string) => boolean): string {
  const isAround = (word: string) => isSkipped(word) || ASKING.has(word) || VAGUE.has(word);
  const from = words.findIndex((word) => !isAround(word));
  return words.slice(from, words.findLastIndex((word) => !isAround(word)) + 1).join(' ');
}

/** What a search asks for. `words` are all its words, in order. */
export function termsOf(words: readonly string[], isSkipped: (word: string) => boolean): Term[] {
  const terms: Term[] = [];
  for (let at = 0; at < words.length; ) {
    // The longest phrase first: "human papillomavirus" is not about humans.
    const [typed = [words[at] ?? '']] = MEANINGS.flat()
      .filter((phrase) => startsAt(words, phrase, at))
      .sort((a, b) => b.length - a.length);
    const text = typed.join(' ');
    at += typed.length;
    if (typed.length === 1 && (isSkipped(text) || ASKING.has(text))) continue;
    const same = MEANINGS.filter((group) => group.some((phrase) => phrase.join(' ') === text));
    const split = typed.length === 1 && apart(text);
    const ways = new Map<string, Term['ways'][number]>([[text, { words: typed, weight: 1 }]]);
    if (split) ways.set(split.join(' '), { words: split, weight: 1 });
    for (const words of same.flat()) {
      const key = words.join(' ');
      if (!ways.has(key)) ways.set(key, { words, weight: OTHER_WORD });
    }
    if (terms.some((term) => term.text === text)) continue;
    terms.push({ text, ways: [...ways.values()], isVague: VAGUE.has(text) });
  }
  // A search of such words only is about them.
  return terms.every((term) => term.isVague)
    ? terms.map((term) => ({ ...term, isVague: false }))
    : terms;
}
