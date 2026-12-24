import type { HttpClient } from './http.ts';
import type { RawItem } from './types.ts';

const ORIGIN = 'https://zenodo.org';

/**
 * The newest version of a deposit. Zenodo's `robots.txt` closes its API except for
 * a record's files, so the number comes from the page that readers see.
 */
async function newestVersion(
  deposit: string,
  http: HttpClient,
): Promise<{ record: string; page: string }> {
  const { body } = await http.get(`${ORIGIN}/records/${deposit}`);
  const record = /<link rel="canonical" href="https:\/\/zenodo\.org\/records\/(\d+)"/.exec(body);
  if (!record?.[1]) throw new Error(`Zenodo names no newest version of ${deposit}`);
  return { record: record[1], page: body };
}

/** The name of the one file that matches, for a deposit that puts its version in the name. */
function fileOn(page: string, record: string, pattern: RegExp): string {
  const links = page.matchAll(/\/records\/(\d+)\/files\/([\w.-]+)/g);
  const names = new Set<string>();
  for (const [, from, name = ''] of links) {
    if (from === record && pattern.test(name)) names.add(name);
  }
  const [name, ...others] = names;
  if (name === undefined || others.length > 0) {
    throw new Error(`Zenodo record ${record} has ${names.size} files like ${pattern}`);
  }
  return name;
}

/** Fetches one file of the newest version of a deposit. `deposit` is the number for all versions. */
export function zenodoFile(deposit: string, wanted: string | RegExp) {
  return {
    probe: async ({ http }: { http: HttpClient }) => (await newestVersion(deposit, http)).record,
    async *fetch({ http }: { http: HttpClient }): AsyncIterable<RawItem> {
      const { record, page } = await newestVersion(deposit, http);
      const file = typeof wanted === 'string' ? wanted : fileOn(page, record, wanted);
      const { body } = await http.get(`${ORIGIN}/api/records/${record}/files/${file}/content`);
      yield {
        name: file,
        url: `${ORIGIN}/records/${record}`,
        body,
        context: { commit: record },
      };
    },
  };
}
