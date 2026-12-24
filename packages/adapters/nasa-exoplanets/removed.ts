import { decodeEntities, stripTags } from '@whatssettled/adapter-kit';

/** The two lists on the page of planets that a later paper refuted, by the word the page uses. */
const LISTS = {
  refuted: 'Planet with a published refutation',
  false_pos: 'False Positive Planet',
} as const;

export interface Paper {
  /** As the archive writes it, such as "Geier et al. 2009". */
  readonly name: string;
  readonly url: string;
}

export interface RemovedPlanet {
  /** The first is the name the archive uses. */
  readonly names: readonly string[];
  readonly status: string;
  readonly page: string | null;
  readonly papers: readonly Paper[];
}

const LINK = /<a\b[^>]*?href="([^"]+)"[^>]*>(.*?)<\/a>/gis;
/** Links to planets stay on the archive's own site. All others go to papers. */
const OWN_PAGE = /^\/overview\//;

const plain = (html: string) => decodeEntities(stripTags(html)).replace(/\s+/g, ' ').trim();

function papersIn(html: string): Paper[] {
  return [...html.matchAll(LINK)]
    .filter(([, url = '']) => !OWN_PAGE.test(url))
    .map(([, url = '', name = '']) => ({
      name: plain(name).replace(/^\(|\)$/g, ''),
      url: decodeEntities(url),
    }));
}

/** Splits "HD 1 b, HD 2 b & c" into planets. A lone letter belongs to the star before it. */
function planetsIn(html: string): { names: string[]; page: string | null }[] {
  const pages = new Map(
    [...html.matchAll(LINK)].map(([, url = '', name = '']) => [plain(name), url]),
  );
  const planets: { names: string[]; page: string | null }[] = [];
  let page: string | null = null;
  // Another name for the same planet stands in brackets or after a slash.
  for (const part of plain(html).split(/,|&|\band\b/)) {
    const names = part
      .split(/[()/]/)
      .map((name) => name.replace(/a\.k\.a\.?/, '').trim())
      .filter(Boolean);
    const [name] = names;
    if (!name) continue;
    const before = planets.at(-1)?.names[0];
    if (/^[b-z]$/.test(name) && before) {
      planets.push({ names: [before.replace(/[b-z]$/, name)], page });
      continue;
    }
    page = [...pages].find(([linked]) => linked.startsWith(name))?.[1] ?? null;
    planets.push({ names, page });
  }
  return planets;
}

/** Reads the archive's page about planets it took off its list because of a published paper. */
export function readRemoved(html: string): RemovedPlanet[] {
  return Object.entries(LISTS).flatMap(([anchor, status]) => {
    const start = html.indexOf(`<a name="${anchor}">`);
    const list = html.slice(start, html.indexOf('</ul>', start));
    const items = start === -1 ? [] : [...list.matchAll(/<li>(.*?)<\/li>/gis)];
    if (items.length === 0) throw new Error(`The page has no list called ${anchor}`);
    return items.flatMap(([, item = '']) => {
      const papers = papersIn(item);
      const firstPaper = [...item.matchAll(LINK)].find(([, url = '']) => !OWN_PAGE.test(url));
      const named = item.slice(0, firstPaper?.index ?? item.length).replace(/\(\s*$/, '');
      return planetsIn(named).map(({ names, page }) => ({ names, page, status, papers }));
    });
  });
}
