import { SITE_ORIGIN } from '@whatssettled/core/text';
import { escapeHtml } from '../explore/view.ts';

/** What TeX would read as a command. The braces of a title are shown and do not group. */
const TEX: Readonly<Record<string, string>> = {
  '\\': '\\textbackslash{}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
};
const toTex = (text: string) =>
  text.replace(/[\\~^{}#$%&_]/g, (letter) => TEX[letter] ?? `\\${letter}`);

interface Cited {
  id: string;
  title: string;
}

/** The address with only the ID in it, which stays the same when a title changes. */
const addressOf = ({ id }: Cited) => `${SITE_ORIGIN}/p/${id}`;

/** An entry for a list of references. The date says which state of the data was read. */
export function bibtex(problem: Cited, asOf: string): string {
  const day = asOf.slice(0, 10);
  return `@misc{whatssettled-${problem.id},
  author = {{What's Settled}},
  title = {{${toTex(problem.title)}}},
  year = {${day.slice(0, 4)}},
  note = {Entry ${problem.id}, data of ${day}},
  url = {${addressOf(problem)}}
}`;
}

/** The HTML that shows the badge of a problem on another site. */
export function embedCode(problem: Cited): string {
  const address = addressOf(problem);
  const badge = `${SITE_ORIGIN}/api/v1/problems/${problem.id}/badge.svg`;
  const alt = escapeHtml(`${problem.title}: status on What’s Settled`);
  return `<a href="${address}"><img src="${badge}" alt="${alt}" height="28"></a>`;
}
