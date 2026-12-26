import { type Context, Hono } from 'hono';
import { hrefOf, parseState } from '../explore/state.ts';
import { type Assets, readAsset, readFromPack } from '../packs/read.ts';
import { FILLED_LISTS, type FilledList, LISTS_META, type ListsMeta } from './stored.ts';

interface ListBindings {
  ASSETS: Assets;
}

const metas = new WeakMap<Assets, Promise<ListsMeta>>();
/** It cannot change while this version of the Worker runs, so it is read once. */
function metaOf(assets: Assets): Promise<ListsMeta> {
  let meta = metas.get(assets);
  if (!meta) {
    meta = readAsset(assets, LISTS_META).then((response) => response.json() as Promise<ListsMeta>);
    metas.set(assets, meta);
    // A failed read must not stay.
    meta.catch(() => metas.delete(assets));
  }
  return meta;
}

/** What this file uses of a class that only the Worker's runtime has. */
interface PageElement {
  setInnerContent(content: string, options?: { html: boolean }): unknown;
  setAttribute(name: string, value: string): unknown;
  removeAttribute(name: string): unknown;
}
interface Rewriter {
  on(selector: string, handlers: { element(element: PageElement): void }): Rewriter;
  transform(page: Response): Response;
}
const { HTMLRewriter } = globalThis as unknown as { HTMLRewriter: new () => Rewriter };

/** What the page says instead of a list that nobody drew. */
const NO_LIST = {
  text: { 'explore-title': 'Problems', 'explore-count': '' },
  html: { 'explore-rows': '', 'explore-pages': '' },
};

/**
 * Puts a list into the page of all problems. Without a list it takes the rows away, because all
 * problems under a filter would read as its answer. The scripts of the page then load the right ones.
 */
function fill(page: Response, list: FilledList | null): Response {
  const rewriter = new HTMLRewriter();
  const on = (selector: string, element: (element: PageElement) => void) =>
    rewriter.on(selector, { element });
  const { text, html } = list ?? NO_LIST;
  for (const [id, content] of Object.entries(text)) {
    on(`#${id}`, (element) => element.setInnerContent(content));
  }
  for (const [id, content] of Object.entries(html)) {
    on(`#${id}`, (element) => element.setInnerContent(content, { html: true }));
  }
  if (list) {
    const title = `${list.text['explore-title']} | What’s Settled`;
    on('head > title', (element) => element.setInnerContent(title));
    on('#explore', (element) => element.setAttribute('data-filled', ''));
    if (list.text['explore-note']) on('#explore-note', (e) => e.removeAttribute('hidden'));
    if (!list.html['explore-rows']) on('#explore-empty', (e) => e.removeAttribute('hidden'));
  }
  return rewriter.transform(page);
}

async function browse(c: Context<{ Bindings: ListBindings }>): Promise<Response> {
  const { ASSETS } = c.env;
  const url = new URL(c.req.url);
  if (!url.search) return ASSETS.fetch(c.req.raw);
  const { build, packs, fields } = await metaOf(ASSETS);
  const address = hrefOf(parseState(url, new Set(fields)));
  // The query holds no filter, such as one that somebody added to count visits.
  if (address === '/browse') return ASSETS.fetch(c.req.raw);
  // One filter, or a search. Both have a page of their own.
  if (!address.startsWith('/browse?')) return c.redirect(address, 302);

  const page = await readAsset(ASSETS, '/browse');
  const etag = `W/"${build}-${page.headers.get('ETag')?.replace(/^W\/|"/g, '') ?? ''}"`;
  const known = c.req.header('If-None-Match')?.split(',') ?? [];
  const headers = new Headers(page.headers);
  headers.set('ETag', etag);
  headers.delete('Content-Length');
  if (known.some((tag) => tag.trim() === etag)) return new Response(null, { status: 304, headers });
  const list = await readFromPack<FilledList>(ASSETS, FILLED_LISTS, packs, address);
  return new Response(fill(page, list).body, { headers });
}

/** `/browse` with a query, which would otherwise be the file of all problems whatever it asks for. */
export const filledLists = new Hono<{ Bindings: ListBindings }>();
filledLists.get('/browse', browse);
