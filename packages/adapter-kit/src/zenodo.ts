import type { HttpClient } from './http.ts';
import type { RawItem } from './types.ts';

const ORIGIN = 'https://zenodo.org';

/**
 * The newest version of a deposit. Zenodo's `robots.txt` closes its API except for
 * a record's files, so the number comes from the page that readers see.
 */
async function newestRecord(deposit: string, http: HttpClient): Promise<string> {
  const { body } = await http.get(`${ORIGIN}/records/${deposit}`);
  const record = /<link rel="canonical" href="https:\/\/zenodo\.org\/records\/(\d+)"/.exec(body);
  if (!record?.[1]) throw new Error(`Zenodo names no newest version of ${deposit}`);
  return record[1];
}

/** Fetches one file of the newest version of a deposit. `deposit` is the number for all versions. */
export function zenodoFile(deposit: string, file: string) {
  return {
    probe: ({ http }: { http: HttpClient }) => newestRecord(deposit, http),
    async *fetch({ http }: { http: HttpClient }): AsyncIterable<RawItem> {
      const record = await newestRecord(deposit, http);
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
