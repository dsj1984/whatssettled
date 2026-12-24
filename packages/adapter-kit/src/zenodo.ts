import type { HttpClient } from './http.ts';
import type { RawItem } from './types.ts';

const ORIGIN = 'https://zenodo.org';

interface Deposit {
  /** Number of the newest version. */
  readonly record: string;
  /** The page of that version, as readers see it. */
  readonly page: string;
}

/**
 * The newest version of a deposit. Zenodo's `robots.txt` closes its API except for
 * a record's files, so the number comes from the page that readers see.
 */
async function newestRecord(deposit: string, http: HttpClient): Promise<Deposit> {
  const { body } = await http.get(`${ORIGIN}/records/${deposit}`);
  const record = /<link rel="canonical" href="https:\/\/zenodo\.org\/records\/(\d+)"/.exec(body);
  if (!record?.[1]) throw new Error(`Zenodo names no newest version of ${deposit}`);
  return { record: record[1], page: body };
}

/** The one file whose name fits. Some deposits put the version into the name. */
function fileOn({ record, page }: Deposit, pattern: RegExp): string {
  const names = new Set(
    [...page.matchAll(/\/files\/([\w.-]+)/g)].flatMap(([, name = '']) =>
      pattern.test(name) ? [name] : [],
    ),
  );
  const [name] = names;
  if (name === undefined || names.size > 1) {
    throw new Error(`Zenodo record ${record} has ${names.size} files like ${pattern}, not one`);
  }
  return name;
}

/** Fetches one file of the newest version of a deposit. `deposit` is the number for all versions. */
export function zenodoFile(deposit: string, file: string | RegExp) {
  return {
    probe: async ({ http }: { http: HttpClient }) => (await newestRecord(deposit, http)).record,
    async *fetch({ http }: { http: HttpClient }): AsyncIterable<RawItem> {
      const newest = await newestRecord(deposit, http);
      const { record } = newest;
      const name = typeof file === 'string' ? file : fileOn(newest, file);
      const { body } = await http.get(`${ORIGIN}/api/records/${record}/files/${name}/content`);
      yield {
        name,
        url: `${ORIGIN}/records/${record}`,
        body,
        context: { commit: record },
      };
    },
  };
}
