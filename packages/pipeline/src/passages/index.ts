import { decodeEntities, type HttpClient, HttpError, htmlToText } from '@whatssettled/adapter-kit';
import { CALLS_OPEN, namesIllness, type ReviewPaper } from '@whatssettled/core';
import { z } from 'zod';

// Finds review articles that call something open, and copies the places where they do. It reads
// the search of Europe PMC and the open bucket of PubMed Central, and no model. Volunteers' agents
// then say whether a question there deserves a page.

const SEARCH = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
const TEXTS = 'https://pmc-oa-opendata.s3.amazonaws.com';
/** Older questions may have been answered since. */
const FROM_YEAR = 2017;
const MOST_PASSAGES = 5;
/** Sentences on each side of the one that calls something open. */
const AROUND = 2;
const LONGEST = 1500;
/** In a trial one in four of the papers with such words had a question for us, and few others. */
const PHRASES = [
  'open question',
  'open questions',
  'outstanding questions',
  'unanswered questions',
  'unresolved questions',
  'remains an open',
  'remains unclear',
  'remains unknown',
];
/** Papers on care, which follow the rules for medicine. Titles say so more surely than texts. */
const IS_CLINICAL =
  /\b(?:therap\w*|treatments?|patients?|clinical\w*|disorders?|aphasia|alcohol|trauma\w*|stroke|pain|diseases?|rehabilitation|symptoms?|psychopatholog\w*)\b/i;
/** The journals to search for each field. To read another field, name its journals here. */
export const JOURNALS: Readonly<Record<string, readonly string[]>> = {
  psychology: [
    'Front Psychol',
    'Psychon Bull Rev',
    'Mem Cognit',
    'Cogn Res Princ Implic',
    'Atten Percept Psychophys',
    'Behav Sci (Basel)',
    'Curr Psychol',
    'Educ Psychol Rev',
    'Psychol Res',
    'Cogn Process',
    'J Cogn',
    'Pers Soc Psychol Rev',
    'Perspect Psychol Sci',
    'Soc Personal Psychol Compass',
    'Child Dev Perspect',
    'Affect Sci',
    'Cogn Sci',
    'Br J Psychol',
    'Dev Sci',
    'Br J Soc Psychol',
  ],
};

const foundSchema = z.object({
  nextCursorMark: z.string().optional(),
  resultList: z.object({
    result: z.array(
      z.object({
        pmcid: z.string().optional(),
        doi: z.string().optional(),
        title: z.string().optional(),
        authorString: z.string().optional(),
        firstPublicationDate: z.string().optional(),
      }),
    ),
  }),
});
type Found = z.infer<typeof foundSchema>['resultList']['result'][number];

export function searchOf(journals: readonly string[], toYear: number): string {
  const any = (words: readonly string[], field = '') =>
    `(${words.map((word) => `${field}"${word}"`).join(' OR ')})`;
  return [
    'PUB_TYPE:"review" AND OPEN_ACCESS:y AND LICENSE:"cc by"',
    `PUB_YEAR:[${FROM_YEAR} TO ${toYear}]`,
    any(journals, 'JOURNAL:'),
    any(PHRASES),
  ].join(' AND ');
}

/** `Wu H, Cai ZG.` becomes `Wu and Cai`. */
export function shortAuthors(list: string): string {
  const names = list
    .replace(/\.$/, '')
    .split(', ')
    .map((name) => name.replace(/ [A-Z-]+$/, ''));
  return names.length > 2 ? `${names[0]} et al.` : names.join(' and ');
}

const sentencesOf = (text: string) => text.split(/(?<=[.?!]["”)]?)\s+(?=[A-Z“"(])/);

/** The sentences that call something open, each with those around it. Two that meet are one. */
export function passagesOf(xml: string): string[] {
  const body = /<body\b.*<\/body>/s.exec(xml)?.[0] ?? '';
  const words = body.replace(
    /<(table-wrap|fig|disp-formula|tex-math|supplementary-material)\b[^>]*>.*?<\/\1>/gs,
    ' ',
  );
  const passages: string[] = [];
  for (const [paragraph] of words.matchAll(/<p\b[^>]*>.*?<\/p>/gs)) {
    const sentences = sentencesOf(htmlToText(paragraph));
    const near = new Set<number>();
    for (const [at, sentence] of sentences.entries()) {
      if (!CALLS_OPEN.test(sentence)) continue;
      for (let n = at - AROUND; n <= at + AROUND; n++) near.add(n);
    }
    const passage = sentences.filter((_, at) => near.has(at)).join(' ');
    if (passage && passage.length <= LONGEST && !namesIllness(passage)) passages.push(passage);
  }
  // "Open question" says it more surely than "unclear", which is often about one study.
  const isSure = (passage: string) => /\bopen (?:\w+ ){0,2}question|unanswered/i.test(passage);
  return passages.sort((a, b) => Number(isSure(b)) - Number(isSure(a))).slice(0, MOST_PASSAGES);
}

/** The paper with its passages, or null when it has none for us. */
export function reviewOf(
  { pmcid, doi, title, authorString, firstPublicationDate }: Found,
  xml: string,
): ReviewPaper | null {
  const version = /creativecommons\.org\/licenses\/by\/(\d\.\d)/.exec(xml)?.[1];
  const abstract = /<abstract\b[^>]*>.*?<\/abstract>/s.exec(xml)?.[0];
  const passages = passagesOf(xml);
  if (!pmcid || !doi || !title || !authorString || !firstPublicationDate) return null;
  if (!version || !abstract || passages.length === 0) return null;
  const name = htmlToText(decodeEntities(title)).replace(/\.$/, '');
  if (namesIllness(name) || IS_CLINICAL.test(name)) return null;
  return {
    id: pmcid,
    doi,
    title: name,
    authors: shortAuthors(authorString),
    published: firstPublicationDate,
    license: `CC-BY-${version}`,
    summary: htmlToText(abstract.replace(/<title\b[^>]*>.*?<\/title>/gs, ' ')),
    passages,
  };
}

interface Tools {
  /** For the search, which asks for ten seconds between two requests. */
  search: HttpClient;
  texts: HttpClient;
  log: (line: string) => void;
}

/** Adds up to `most` papers to those that a field has. */
export async function findReviews(
  { search, texts, log }: Tools,
  field: string,
  known: ReadonlySet<string>,
  most: number,
  toYear: number,
): Promise<ReviewPaper[]> {
  const journals = JOURNALS[field];
  if (!journals) throw new Error(`Name the journals of ${field} in passages/index.ts first`);
  const papers: ReviewPaper[] = [];
  let cursor: string | undefined = '*';
  while (cursor && papers.length < most) {
    const query = new URLSearchParams({
      query: searchOf(journals, toYear),
      cursorMark: cursor,
      format: 'json',
      resultType: 'lite',
      pageSize: '100',
    });
    const { body } = await search.get(`${SEARCH}?${query}`);
    const { nextCursorMark, resultList } = foundSchema.parse(JSON.parse(body));
    for (const found of resultList.result) {
      if (papers.length === most) break;
      if (!found.pmcid || known.has(found.pmcid)) continue;
      try {
        const { body: xml } = await texts.get(`${TEXTS}/${found.pmcid}.1/${found.pmcid}.1.xml`);
        const paper = reviewOf(found, xml);
        if (paper) papers.push(paper);
      } catch (error) {
        if (!(error instanceof HttpError) || error.status !== 404) throw error;
        log(`${found.pmcid} has no text in the bucket`);
      }
    }
    cursor = nextCursorMark === cursor ? undefined : nextCursorMark;
  }
  return papers;
}
