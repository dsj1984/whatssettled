import { type HttpClient, HttpError } from '@whatssettled/adapter-kit';
import { z } from 'zod';

const API = 'https://api.github.com';
/** What the judge gets of a README. */
const MAX_README = 6_000;
const MAX_FILES = 60;

const repositorySchema = z.object({
  full_name: z.string(),
  description: z.string().nullable(),
  stargazers_count: z.int(),
  pushed_at: z.iso.datetime(),
  archived: z.boolean(),
  fork: z.boolean(),
  license: z.object({ spdx_id: z.string().nullable() }).nullable(),
});
const searchSchema = z.object({ items: z.array(repositorySchema) });
const filesSchema = z.array(z.object({ name: z.string(), type: z.string() }));

export type Repository = z.infer<typeof repositorySchema>;

/** Reads public repositories, and nothing else. A token only raises the limit on requests. */
export class GitHub {
  readonly #http: HttpClient;
  readonly #headers: Record<string, string>;

  constructor(http: HttpClient, token?: string) {
    this.#http = http;
    this.#headers = {
      'x-github-api-version': '2022-11-28',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    };
  }

  async #json(path: string): Promise<unknown> {
    const accept = 'application/vnd.github+json';
    const { body } = await this.#http.get(`${API}${path}`, { ...this.#headers, accept });
    return JSON.parse(body);
  }

  async search(query: string, count: number): Promise<Repository[]> {
    const parameters = new URLSearchParams({
      q: query,
      sort: 'stars',
      per_page: String(count),
    });
    return searchSchema.parse(await this.#json(`/search/repositories?${parameters}`)).items;
  }

  /** Null when it is gone or private. */
  async repository(name: string): Promise<Repository | null> {
    return orNull(async () => repositorySchema.parse(await this.#json(`/repos/${name}`)));
  }

  /** The description, the names of the files and the start of the README. */
  async describe({ full_name, description }: Repository): Promise<string> {
    const files = await orNull(async () =>
      filesSchema.parse(await this.#json(`/repos/${full_name}/contents`)),
    );
    const readme = await orNull(() =>
      this.#http.get(`${API}/repos/${full_name}/readme`, {
        ...this.#headers,
        accept: 'application/vnd.github.raw+json',
      }),
    );
    const names = (files ?? []).map(({ name, type }) => (type === 'dir' ? `${name}/` : name));
    return [
      `Description: ${description ?? 'none'}`,
      `Files: ${names.slice(0, MAX_FILES).join(', ') || 'none'}`,
      `README:\n${(readme?.body ?? 'none').slice(0, MAX_README)}`,
    ].join('\n\n');
  }
}

async function orNull<T>(read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof HttpError && [403, 404, 409, 451].includes(error.status)) return null;
    throw error;
  }
}
