import { manifest } from './manifest.ts';

/** The countries behind the first two letters of the names in the table. */
export const COUNTRIES: Readonly<Record<string, string>> = {
  ar: 'Argentina',
  bm: 'Burma',
  ca: 'Canada',
  ch: 'China',
  dj: 'Djibouti',
  eg: 'Egypt',
  ei: 'Ireland',
  fi: 'Finland',
  gr: 'Greece',
  ho: 'Honduras',
  it: 'Italy',
  ja: 'Japan',
  kz: 'Kazakhstan',
  lu: 'Luxembourg',
  mo: 'Morocco',
  mu: 'Oman',
  nu: 'Nicaragua',
  pm: 'Panama',
  qa: 'Qatar',
  rw: 'Rwanda',
  sw: 'Sweden',
  tz: 'Tanzania',
  uy: 'Uruguay',
  vm: 'Vietnam',
  wi: 'Western Sahara',
  ym: 'Yemen',
  zi: 'Zimbabwe',
};

/** The pictures that Robert Bosch turned into points. Joining them in one line draws the picture. */
export const DRAWINGS: Readonly<Record<string, string>> = {
  'mona-lisa100K': 'the Mona Lisa',
  vangogh120K: 'a self-portrait of Van Gogh',
  venus140K: 'Botticelli’s Birth of Venus',
  pareja160K: 'Velázquez’s portrait of Juan de Pareja',
  courbet180K: 'Courbet’s The Desperate Man',
  earring200K: 'Vermeer’s Girl with a Pearl Earring',
};

interface Tour {
  readonly title: string;
  readonly page: string;
  readonly stops: number;
  readonly shortest: string;
  readonly isSolved: boolean;
  readonly solved_in: string | null;
}

/**
 * Tours with a page of their own and no line in a table, copied on 2026-12-26. All but the last
 * are proved to be the shortest, so they need no upkeep.
 */
export const OWN_PAGES: Readonly<Record<string, Tour>> = {
  uk24727: {
    title: 'What is the shortest walk to 24,727 pubs in the United Kingdom and back?',
    page: 'pubs/index.html',
    stops: 24_727,
    shortest: '45,495,239 meters',
    isSolved: true,
    solved_in: '2016',
  },
  uk49687: {
    title: 'What is the shortest walk to 49,687 pubs in the United Kingdom and back?',
    page: 'uk/index.html',
    stops: 49_687,
    shortest: '63,739,687 meters',
    isSolved: true,
    solved_in: '2018',
  },
  us49603: {
    title: 'What is the shortest walk to 49,603 historic sites in the United States and back?',
    page: 'us/index.html',
    stops: 49_603,
    shortest: '350,201,525 meters',
    isSolved: true,
    solved_in: '2016',
  },
  nl57912: {
    title: 'What is the shortest bicycle ride to 57,912 monuments in the Netherlands and back?',
    page: 'nl/index.html',
    stops: 57_912,
    shortest: '20,253,062 meters',
    isSolved: true,
    solved_in: '2021',
  },
  korea81998: {
    title: 'What is the quickest walk to 81,998 bars in South Korea and back?',
    page: 'korea/index.html',
    stops: 81_998,
    shortest: '15,386,177 seconds, which is 178 days',
    isSolved: true,
    solved_in: '2025',
  },
  college647: {
    title: 'What is the shortest road trip to 647 colleges in the United States and back?',
    page: 'college/index.html',
    stops: 647,
    shortest: '47,149,705 meters',
    isSolved: true,
    solved_in: '2015',
  },
  pla85900: {
    title: 'What is the shortest round trip through 85,900 points on a computer chip?',
    page: 'pla85900/index.html',
    stops: 85_900,
    shortest: '142,382,641 units',
    isSolved: true,
    solved_in: '2006',
  },
  world: {
    title: 'What is the shortest round trip through 1,904,711 places around the world?',
    page: 'world/index.html',
    stops: 1_904_711,
    shortest: '7,515,755,912 meters',
    isSolved: false,
    solved_in: null,
  },
};

export const addressOf = (page: string) => manifest.homeUrl + page;
