/** Which questions stand on their own, and where they belong. */

const NUMBERING =
  /^(?:[•\-–·]\s*|\(?\d+(?:\.\d+)*\s*[a-z]?[.):]?\s+|\(?[a-z][.)]\s+|Q\d+[.:]?\s+)+/;

/** The question without the number that it had in its document. */
export function plainQuestion(text: string): string {
  return text.replace(/\s+/g, ' ').trim().replace(NUMBERING, '');
}

const ASKS =
  /^(?:What|How|Why|Which|Who|Where|When|To what extent|Is|Are|Do|Does|Did|Can|Could|Will|Would|Has|Have)\b/;

/** Points at the asker, or at a sentence that we do not show. */
const POINTS_AWAY =
  /\b(?:we|our|us|this|these|those|it|its|they|them|above|such|department\w*|minister\w*|policy-?makers?|government|police forces?|policing|inspection|inspectors?|the promise|industrial strategy)\b/i;

/** About how an office runs or decides, which no study answers. */
const HOUSEKEEPING =
  /\b(?:should|opportunit\w+|lessons|evidence|data|best|programmes?|schemes?|strateg\w+|priorit\w+|stakeholders?|sector|governance|legislation|regulat\w+|act|frameworks?|methodolog\w+|methods|options|measures need|contact cent\w+|cash ?flow|appetite|feasib\w+|counterfactual|primes|innovation ecosystems?|service delivery|operational)\b/i;

const COUNTRY = /\b(?:UK|Scotland|Scottish|Wales|Welsh|England|English|Northern Ireland)\b/;
/** Every other run of capitals is taken for an office or a program. */
const KNOWN = new Set(['AI', 'COVID', 'DNA', 'EU', 'US', 'CO', 'GDP', 'PFAS', 'UV', 'VR', 'CCS']);

/**
 * Whether a reader who knows nothing about the asker understands the question, and a study
 * could answer it. Most of the list is about the work of one office. It leaves out too much
 * rather than too little.
 */
export function standsAlone(question: string): boolean {
  return (
    question.length >= 45 &&
    question.length <= 200 &&
    ASKS.test(question) &&
    question.indexOf('?') === question.length - 1 &&
    !/\. |\be\.g|\bi\.e|\([a-z]+\)|\/ /.test(question) &&
    !POINTS_AWAY.test(question) &&
    !HOUSEKEEPING.test(question) &&
    !COUNTRY.test(question) &&
    (question.match(/\b[A-Z]{2,}(?=s?\b)/g) ?? []).every((word) => KNOWN.has(word))
  );
}

/** The first line that fits decides. The subjects are those of OpenAlex, or parts of our own. */
const BY_WORDS: readonly (readonly [RegExp, string])[] = [
  [/\b(?:touris\w+|visitors?|sports?|leisure)\b/i, '1409'],
  [/\b(?:arts|culture|cultural|heritage|museums?|music|creative)\b/i, '3316'],
  [/allerg/i, '2723'],
  [
    /\b(?:autis\w+|dementia|disease|patients?|hospital|clinical|obesity|mental health|suicid\w+)\b/i,
    '2739',
  ],
  [/\b(?:pathogen|bacteri\w*|antimicrobial|foodborne|virus\w*)\b/i, '2404'],
  [/\b(?:diets?|nutrition\w*|healthy eating)\b/i, '2916'],
  [/\b(?:food|meat|hygiene)\b/i, '1106'],
  [/\b(?:care homes?|social care|carers?|older people|health)\b/i, '3306'],
  [/\b(?:fish\w*|salmon|marine species|seabirds?|cetaceans?|aquaculture)\b/i, '1104'],
  [/\b(?:marine|ocean\w*|sea|freshwater|coastal|rivers?)\b/i, '2312'],
  [/\b(?:biodiversity|ecosystems?|habitats?|species|nature|woodland)\b/i, '2303'],
  [/\b(?:soils?|crops?|farm\w*|agricultur\w+|livestock)\b/i, '1102'],
  [/\b(?:pollut\w+|air quality|emissions|chemicals?|waste)\b/i, '2310'],
  [/\b(?:climate|flood\w*|net zero|carbon)\b/i, '2306'],
  [/\b(?:AI|artificial intelligence|machine learning|algorithm\w*)\b/i, 'own:ai-in-society'],
  [/\b(?:cyber\w*|encryption)\b/i, '1705'],
  [
    /\b(?:fraud|corrupt\w*|crim\w+|offend\w*|reoffend\w*|prison\w*|courts?|justice|victims?|violence|knife|drugs?|traffick\w+|abuse|exploitation|illicit|laundering)\b/i,
    '3308',
  ],
  [
    /\b(?:school\w*|pupils?|teach\w*|learners?|education\w*|curriculum|apprentic\w+|childcare|early years)\b/i,
    '3304',
  ],
  [/\b(?:banks?|financial|finance|pensions?|insurance)\b/i, '2003'],
  [
    /\b(?:transport|travel|cycling|rail|roads?|vehicles?|aviation|ships?|shipping|vessels?|seafarers?)\b/i,
    '3313',
  ],
  [/\b(?:housing|homeless\w*|homes?|rent\w*|cities|towns|neighbourhoods?|buildings?)\b/i, '3322'],
  [/\b(?:migra\w+|population|demograph\w*)\b/i, '3317'],
  [
    /\b(?:conflict|international|diplom\w+|sanctions|geopolitic\w*|foreign|peace|states)\b/i,
    '3320',
  ],
  [
    /\b(?:media|news|television|broadcast\w*|online|platforms?|misinformation|disinformation)\b/i,
    '3315',
  ],
  [/\b(?:languages?)\b/i, '3310'],
  [/\b(?:employ\w+|workers?|workforce|jobs?|workplace|occupation\w*)\b/i, '1410'],
  [/\b(?:business\w*|firms?|compan(?:y|ies)|suppl(?:y|ier) chains?|innovation)\b/i, '1408'],
  [
    /\b(?:tax\w*|inflation|fiscal|econom\w+|productivity|labour market|wages?|trade|growth|invest\w+)\b/i,
    '2002',
  ],
  [
    /\b(?:famil\w+|child\w*|parents?|young people|communit\w+|social|gender|disab\w+|civil society)\b/i,
    '3312',
  ],
];

/** Where the rest goes. An office that asks about everything has no line. */
const BY_OFFICE: Readonly<Record<string, string>> = {
  'Department for Education': '3304',
  Ofsted: '3304',
  HMT: '2002',
  HMRC: '2002',
  'Department for Work and Pensions': '3312',
  'Ministry of Justice': '3308',
  NCA: '3308',
  'Scottish Government Justice Analytical Services': '3308',
  'Scottish Government Marine Directorate': '2312',
  'Department for Transport': '3313',
  'Active Travel England': '3313',
  'Health and Safety Executive': '3311',
  'Food Standards Agency': '1106',
  'Food Standards Scotland': '1106',
};

/** The code of the subject, or null when nothing says what the question is about. */
export function subfieldOf(question: string, department: string): string | null {
  return BY_WORDS.find(([words]) => words.test(question))?.[1] ?? BY_OFFICE[department] ?? null;
}
