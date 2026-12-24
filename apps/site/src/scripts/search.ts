import { normalizeAlias } from '@whatssettled/core/text';
import { rankResults, type SearchItem } from '../lib/search-rank.ts';

interface Pagefind {
  init(): Promise<void>;
  debouncedSearch(query: string): Promise<{
    results: { data(): Promise<{ meta: Record<string, string> }> }[];
  } | null>;
}

const LIMIT = 20;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The search page has no #${id}`);
  return found as T;
}

const input = element<HTMLInputElement>('q');
const title = element('search-title');
const status = element('search-status');
const results = element('search-results');
const failed = element('search-failed');
const template = element<HTMLTemplateElement>('search-result');

let engine: Promise<Pagefind> | undefined;

function loadEngine(): Promise<Pagefind> {
  engine ??= (async () => {
    // Pagefind writes this file after the build, so the bundler must not look for it.
    const path = '/pagefind/pagefind.js';
    const pagefind: Pagefind = await import(/* @vite-ignore */ path);
    await pagefind.init();
    return pagefind;
  })();
  return engine;
}

function render(item: SearchItem): DocumentFragment {
  const row = template.content.cloneNode(true) as DocumentFragment;
  const part = (name: string) => row.querySelector<HTMLElement>(`[data-part=${name}]`);
  const link = row.querySelector('a');
  if (link) {
    link.href = item.path;
    link.textContent = item.title;
  }
  const question = part('question');
  if (item.question) question?.append(item.question);
  else question?.remove();
  for (const { label, text } of item.headlines) {
    const line = document.createElement('p');
    line.className = 'small';
    if (label) {
      const name = document.createElement('b');
      name.textContent = `${label}: `;
      line.append(name);
    }
    line.append(text);
    part('headlines')?.append(line);
  }
  if (!item.disagreement) part('disagreement')?.remove();
  const also = item.alsoCalled.length > 0 ? `. Also called ${item.alsoCalled.join(', ')}` : '';
  part('meta')?.append(`${[item.fields, item.id].filter(Boolean).join('. ')}${also}`);
  return row;
}

async function search(raw: string): Promise<void> {
  const shown = raw.trim();
  failed.hidden = true;
  title.textContent = shown ? `Results for “${shown}”` : 'Search';
  document.title = `${shown ? `Search: ${shown}` : 'Search'} | What’s Settled`;
  if (!shown) {
    results.replaceChildren();
    status.textContent = '';
    return;
  }
  try {
    if (!engine) status.textContent = 'Loading the index…';
    const pagefind = await loadEngine();
    // Null means that a newer search replaced this one.
    const found = await pagefind.debouncedSearch(normalizeAlias(shown));
    if (!found || input.value.trim() !== shown) return;
    const pages = await Promise.all(found.results.slice(0, LIMIT).map((r) => r.data()));
    const items = pages.flatMap(({ meta }) =>
      meta.item ? [JSON.parse(meta.item) as SearchItem] : [],
    );
    results.replaceChildren(...rankResults(items, normalizeAlias(shown)).map(render));
    const total = found.results.length;
    status.textContent =
      total === 0
        ? `No problem matches “${shown}”. That does not mean it is open or unknown.`
        : `${total} ${total === 1 ? 'problem' : 'problems'}${total > LIMIT ? `. The first ${LIMIT} are shown` : ''}.`;
  } catch (error) {
    console.error(error);
    engine = undefined;
    results.replaceChildren();
    status.textContent = '';
    failed.hidden = false;
  }
}

input.value = new URLSearchParams(location.search).get('q') ?? '';
input.addEventListener('input', () => {
  const url = new URL(location.href);
  if (input.value.trim()) url.searchParams.set('q', input.value.trim());
  else url.searchParams.delete('q');
  history.replaceState(null, '', url);
  void search(input.value);
});
input.form?.addEventListener('submit', (event) => {
  event.preventDefault();
  void search(input.value);
});
void search(input.value);
