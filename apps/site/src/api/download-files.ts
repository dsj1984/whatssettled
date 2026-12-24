import { problemPath, SITE_ORIGIN, type Source } from '@whatssettled/core';
import type { SiteIndex } from '../lib/dataset.ts';
import { activeProblems } from '../lib/lists.ts';
import { headlineOf, leadStatements } from '../lib/status.ts';

/** Every problem in one small file, to search on your own machine. */
export function buildIndexFile(index: SiteIndex) {
  return {
    data_as_of: index.asOf,
    license: 'CC-BY-4.0',
    problems: activeProblems(index).map((problem) => ({
      id: problem.id,
      title: problem.title,
      url: `${SITE_ORIGIN}${problemPath(problem)}`,
      aliases: (index.aliasesByProblem.get(problem.id) ?? []).map(({ alias }) => alias),
      headlines: leadStatements(index, problem.id).map((statement) => {
        const { headline_rule, headline_text } = headlineOf(index, statement);
        return {
          statement: statement.id,
          label: statement.label,
          rule: headline_rule,
          text: headline_text,
        };
      }),
    })),
  };
}

export function licenseFile(origin: string): string {
  return `What's Settled data

Creative Commons Attribution 4.0 International (CC BY 4.0)
https://creativecommons.org/licenses/by/4.0/legalcode

You may share and adapt this data, for any purpose, if you give credit:
"What's Settled, ${origin}", with a link to the page or record you used.

The sources keep their own licenses. SOURCES.md credits them. Each statement
text names its license in the column license_spdx of statement_versions.
`;
}

export function creditsFile(sources: readonly Source[]): string {
  const entries = sources.map(
    ({ name, home_url, attribution, license_spdx, license_note }) =>
      `## ${name}\n\n- Credit: ${attribution}\n- Home: <${home_url}>\n- License: ${[license_spdx ?? 'none stated', license_note].filter(Boolean).join('. ')}\n`,
  );
  return `# Sources\n\n${entries.join('\n')}`;
}
