import type { Catalog } from '../explore/catalog.ts';
import { type ExploreState, hrefOf, parseState, SORTS } from '../explore/state.ts';
import {
  chipsHtml,
  count,
  crumbHtml,
  familyFacets,
  fieldFacets,
  pagerHtml,
  resultsFor,
  rowHtml,
  statusFacets,
  withFacets,
} from '../explore/view.ts';

// Turns the lists into one place to search and filter. The page arrives with its
// list in place, so nothing loads until the reader asks for something else.

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no #${id}`);
  return found as T;
}

const root = element('explore');
const title = element('explore-title');
const note = element('explore-note');
const crumb = element('explore-crumb');
const families = element('facet-group');
const input = element<HTMLInputElement>('q');
const status = element('explore-count');
const chips = element('explore-chips');
const sort = element<HTMLSelectElement>('explore-sort');
const rows = element('explore-rows');
const empty = element('explore-empty');
const failed = element('explore-failed');
const pager = element('explore-pages');
const settled = element('explore-settled');
const near = element('explore-near');
const words = element('explore-words');
/** After this long the old list would look like the answer to the new question. */
const LATE_MS = 200;

/** On a phone the families are one row that scrolls, so bring the chosen one into it. */
function showChosen(): void {
  const chosen = families.querySelector<HTMLElement>('[aria-current]');
  if (chosen) families.scrollLeft = chosen.offsetLeft - families.offsetLeft - 16;
}

let catalog: Promise<Catalog> | undefined;
let newest = 0;

function open(): Promise<Catalog> {
  catalog ??= import('../explore/catalog.ts').then((module) => module.Catalog.open());
  catalog.catch(() => {
    catalog = undefined;
  });
  return catalog;
}

async function show(url: URL): Promise<void> {
  const turn = ++newest;
  root.setAttribute('aria-busy', 'true');
  const asked = url.searchParams.get('q')?.trim();
  if (asked) title.textContent = resultsFor(asked);
  const late = setTimeout(() => {
    if (turn !== newest) return;
    root.dataset.late = '';
    status.textContent = asked ? 'Searching…' : 'Loading…';
  }, LATE_MS);
  try {
    let all = await open();
    let state = parseState(url, new Set(all.meta.fields.map((f) => f.id)));
    let result: Awaited<ReturnType<Catalog['explore']>>;
    try {
      result = await all.explore(state);
    } catch {
      // The site was updated while this page was open. Read the new catalog once.
      catalog = undefined;
      all = await open();
      result = await all.explore(state);
    }
    const rings = await all.rings(state, settled.id);
    // A newer question replaced this one.
    if (turn !== newest) return;
    state = { ...state, page: result.page };
    const { name, text } = result.heading;
    title.textContent = name;
    settled.replaceChildren(...rings);
    note.textContent = text;
    note.hidden = !text;
    document.title = `${name} | What’s Settled`;
    status.textContent =
      result.isNear || (result.total === 0 && state.q)
        ? `No problem matches “${state.q}”${result.isNear ? '' : ' with these filters'}. That does not mean it is open or unknown.`
        : `${count(result.total)} ${result.total === 1 ? 'problem' : 'problems'}`;
    chips.innerHTML = chipsHtml(state, result.fields, result.ring, result.kind, result.evidence);
    const search = state.q ? await import('../explore/searching.ts') : null;
    if (turn !== newest) return;
    rows.innerHTML = result.rows.map(rowHtml).join('');
    // From the last one, so that a line put in does not move the places of the others.
    for (const { after, slug, total } of result.folds.toReversed()) {
      rows.children[after]?.insertAdjacentHTML(
        'afterend',
        search?.foldHtml(state, slug, total) ?? '',
      );
    }
    // Filters could only take away from nothing.
    root.toggleAttribute('data-none', result.isNear && result.total === 0);
    near.hidden = !result.isNear || result.total === 0;
    words.innerHTML = search?.wordsHtml(result.words) ?? '';
    element('explore-try').hidden = result.words.length === 0;
    const pages = pagerHtml(result.page, result.pages, (page) => hrefOf({ ...state, page }));
    pager.innerHTML = pages && `<nav aria-label="Pages">${pages}</nav>`;
    empty.hidden = result.total > 0 || state.q !== '';
    const area = result.fields.find((f) => f.id === state.field)?.area;
    if (area) document.body.dataset.area = area;
    else delete document.body.dataset.area;
    crumb.innerHTML = crumbHtml(state, result.fields);
    families.innerHTML = familyFacets(state, result.emptyStatuses);
    showChosen();
    element('facet-status').innerHTML = statusFacets(state, result.emptyStatuses);
    element('facet-with').innerHTML = withFacets(state);
    const more = root.querySelector<HTMLDetailsElement>('.more')?.open ?? false;
    element('facet-field').innerHTML = fieldFacets(state, result.fields);
    const again = root.querySelector<HTMLDetailsElement>('.more');
    if (again) again.open = more;
    sort.value = state.sort;
    failed.hidden = true;
  } catch (error) {
    if (turn !== newest) return;
    console.error(error);
    rows.replaceChildren();
    pager.replaceChildren();
    status.textContent = '';
    failed.hidden = false;
  } finally {
    clearTimeout(late);
    if (turn === newest) {
      root.removeAttribute('aria-busy');
      root.dataset.ready = '';
      delete root.dataset.waiting;
      delete root.dataset.late;
    }
  }
}

async function go(change: Partial<ExploreState>, replace = false): Promise<void> {
  const fields = await open().then(
    (all) => new Set(all.meta.fields.map((f) => f.id)),
    () => new Set<string>(),
  );
  const next = hrefOf({ ...parseState(new URL(location.href), fields), page: 1, ...change });
  if (replace) history.replaceState(null, '', next);
  else history.pushState(null, '', next);
  await show(new URL(location.href));
}

root.addEventListener('click', (event) => {
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  // A link in a drawing has no address as text, so read what the page says.
  const href = link?.getAttribute('href') ?? '';
  const plain = event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey);
  if (!link || !plain || !/^\/(browse|search)([/?]|$)/.test(href)) {
    return;
  }
  event.preventDefault();
  const facet = link.closest<HTMLElement>('[id^="facet-"]');
  const place = facet ? [...facet.querySelectorAll('a')].indexOf(link) : -1;
  history.pushState(null, '', href);
  const url = new URL(location.href);
  input.value = url.searchParams.get('q') ?? '';
  void show(url).then(() => {
    // The list was drawn again, so give the keyboard its place back.
    if (facet) facet.querySelectorAll('a')[place]?.focus({ preventScroll: true });
    else if (pager.contains(link) || !document.contains(link)) {
      title.focus({ preventScroll: true });
      root.scrollIntoView();
    }
  });
});

let typing: ReturnType<typeof setTimeout> | undefined;
input.addEventListener('input', () => {
  clearTimeout(typing);
  const q = input.value.trim();
  // One or two letters match too much. Enter still searches for them.
  if (q.length === 1 || q.length === 2) return;
  typing = setTimeout(() => void go({ q }, true), 120);
});
input.form?.addEventListener('submit', (event) => {
  event.preventDefault();
  clearTimeout(typing);
  void go({ q: input.value.trim() }, true);
});
sort.addEventListener('change', () => {
  void go({ sort: SORTS.find((s) => s.slug === sort.value)?.slug ?? 'suggested' });
});
addEventListener('popstate', () => {
  input.value = new URLSearchParams(location.search).get('q') ?? '';
  void show(new URL(location.href));
});

title.tabIndex = -1;
showChosen();
sort.closest('label')?.removeAttribute('hidden');
input.value = new URLSearchParams(location.search).get('q') ?? '';
// The file of a list already shows what a plain address asks for.
if (location.search) {
  // It holds another list than the address asks for, so do not show that one meanwhile.
  root.dataset.waiting = '';
  if (input.value) title.textContent = resultsFor(input.value);
  rows.replaceChildren();
  pager.replaceChildren();
  settled.replaceChildren();
  status.textContent = '';
  void show(new URL(location.href));
} else if (location.pathname === '/search') input.focus();
