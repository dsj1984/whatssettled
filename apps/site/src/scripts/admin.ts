import {
  addTo,
  emptyTally,
  fromDay,
  HEALTH_COLUMNS,
  HEALTH_META,
  type HealthColumns,
  type HealthDay,
  type HealthMeta,
  HISTORY,
  needs,
  type Read,
  reader,
  type Tally,
  talliesOf,
  unpackHealth,
} from '../admin/files.ts';
import { Catalog } from '../explore/catalog.ts';
import { count, escapeHtml } from '../explore/view.ts';
import { type HealthState, missingParts, PAGE_TYPES, PARTS } from '../lib/page-health.ts';

const PAGE = 50;
const DAYS = 30;
const LIGHTS: Record<HealthState, [light: string, name: string]> = {
  complete: ['green', 'Complete'],
  partial: ['yellow', 'Partly'],
  bare: ['red', 'Nothing yet'],
};

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = find<HTMLFormElement>('health-tools');
const partName = new Map(PARTS.map(({ part, name }) => [part, name] as const));

function percent(n: number, of: number): string {
  if (of === 0) return '–';
  const share = (100 * n) / of;
  // 99.97% is not all of them, and one page is not none.
  if (n < of && share > 99.9) return '>99.9%';
  if (n > 0 && share < 0.1) return '<0.1%';
  return `${share.toFixed(share < 10 && n > 0 ? 1 : 0)}%`;
}
const day = (n: number) =>
  n === 0
    ? '–'
    : new Date(fromDay(n)).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

/** `cells` are HTML already. `label` names a cell on a phone, where the head is hidden. */
const cell = (html: string, label: string, dim = false) =>
  `<td role="cell" data-l="${escapeHtml(label)}"${dim ? ' class="dim"' : ''}>${html}</td>`;
const line = (head: string, cells: readonly string[]) =>
  `<tr role="row"><th role="rowheader" scope="row">${head}</th>${cells.join('')}</tr>`;
/** The percentage leads, because it is what can be compared between rows of any size. */
const share = (n: number, of: number) =>
  `<span class="health-share"><b>${percent(n, of)}</b> <span class="dim">${count(n)}</span></span>`;
/** An attribute sets the width, because the content security policy allows no inline style. */
const bar = (n: number, of: number) =>
  `<svg class="health-bar" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true"><rect width="${of === 0 ? 0 : (100 * n) / of}" height="1"/></svg>`;

async function read(path: string): Promise<Response> {
  const response = await fetch(path);
  // An expired sign-in leads to another site, which the browser refuses to follow, or to a page.
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
}

async function columnsOf(total: number): Promise<HealthColumns> {
  const { body } = await read(HEALTH_COLUMNS);
  const stream = body?.pipeThrough(new DecompressionStream('gzip'));
  return unpackHealth(await new Response(stream).arrayBuffer(), total);
}

function drawTypes(columns: HealthColumns): void {
  const tallies = talliesOf(columns);
  find('health-types').innerHTML = PAGE_TYPES.map(({ type, name }) => {
    const { pages, complete, parts } = tallies[type];
    return line(name, [
      cell(count(pages), 'Pages'),
      cell(share(complete, pages) + bar(complete, pages), 'Complete'),
      ...PARTS.map(({ part, name: label }) =>
        needs(type, part)
          ? cell(share(parts[part], pages) + bar(parts[part], pages), label)
          : cell(share(parts[part], pages), label, true),
      ),
    ]);
  }).join('');
  const all = Object.values(tallies);
  const sum = (key: 'pages' | 'complete' | 'held') => all.reduce((n, tally) => n + tally[key], 0);
  const { question } = tallies;
  find('health-summary').textContent =
    `${count(question.complete)} of ${count(question.pages)} question pages are complete (${percent(question.complete, question.pages)}), and ${count(sum('complete'))} of all ${count(sum('pages'))}. ${count(sum('held'))} wait for a medical reader before AI may write for them.`;
}

function drawHistory(history: readonly HealthDay[]): void {
  // One day shows no change.
  if (history.length < 2) return;
  const complete = (at: HealthDay, type?: string) =>
    PAGE_TYPES.filter((each) => !type || each.type === type).reduce(
      (n, each) => n + at.tallies[each.type].complete,
      0,
    );
  const rows = history.map((at, i) => {
    const before = history[i - 1];
    const change = (label: string, type?: string) => {
      const now = complete(at, type);
      const more = before ? now - complete(before, type) : 0;
      const sign = more > 0 ? '+' : '−';
      const text = more === 0 ? '' : ` <span class="dim">${sign}${count(Math.abs(more))}</span>`;
      return cell(`${count(now)}${text}`, label);
    };
    return line(day(Math.floor(Date.parse(at.date) / 86_400_000)), [
      ...PAGE_TYPES.map(({ type, name }) => change(name, type)),
      change('All'),
    ]);
  });
  find('health-days').innerHTML = rows.slice(-DAYS).reverse().join('');
  find('health-history').hidden = false;
}

const chosen = () =>
  Object.fromEntries(
    [...new FormData(form)].map(([name, value]) => [name, String(value).trim()]),
  ) as Record<string, string>;

function start(meta: HealthMeta, columns: HealthColumns, catalog: Catalog): void {
  const healthOf = reader(columns);
  const groups = {
    field: { names: meta.fields, places: columns.field },
    source: { names: meta.sources, places: columns.source },
  };
  for (const [name, { names }] of Object.entries(groups)) {
    const menu = form.elements.namedItem(name) as HTMLSelectElement;
    const sorted = names.toSorted((a, b) => a.name.localeCompare(b.name, 'en'));
    menu.append(...sorted.map((each) => new Option(each.name, each.id)));
  }

  const query = new URLSearchParams(location.search);
  for (const [name, value] of query) {
    const input = form.elements.namedItem(name);
    if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) {
      input.value = value;
      // A menu shows nothing at all when the address names something that it does not have.
      if (input.value !== value) input.value = '';
    }
  }

  let page = 0;
  let shown: number[] = [];
  /** An answer that comes after a newer question is dropped. */
  let asked = 0;

  const inState = (health: Read, state: string | undefined) => {
    if (state === 'held') return health.isHeld && health.state !== 'complete';
    if (state === 'outdated') return health.isOutdated;
    return !state || health.state === state;
  };

  function drawGroup(name: 'field' | 'source'): void {
    const { names, places } = groups[name];
    const tallies = new Map<number, Tally>();
    for (const row of shown) {
      const place = places[row] ?? 0;
      const tally = tallies.get(place) ?? emptyTally();
      tallies.set(place, tally);
      addTo(tally, healthOf(row));
    }
    find(`health-by-${name}`).innerHTML = [...tallies]
      .sort(([, a], [, b]) => b.pages - a.pages)
      .map(([place, tally]) => {
        const group = names[place - 1];
        const head = group
          ? `<button type="button" class="as-link" data-group="${name}" data-id="${escapeHtml(group.id)}">${escapeHtml(group.name)}</button>`
          : 'None';
        return line(head, [
          cell(count(tally.pages), 'Pages'),
          cell(share(tally.complete, tally.pages), 'Complete'),
          cell(share(tally.partial, tally.pages), 'Partly'),
          cell(share(tally.bare, tally.pages), 'Nothing yet'),
        ]);
      })
      .join('');
  }

  async function drawRows(): Promise<void> {
    const own = asked;
    const pages = Math.max(1, Math.ceil(shown.length / PAGE));
    const places = shown.slice(page * PAGE, (page + 1) * PAGE);
    const rows = await catalog.rows(places);
    if (own !== asked) return;
    find('health-rows').innerHTML = rows
      .map((row, i) => {
        const place = places[i] ?? 0;
        const health = healthOf(place);
        const [light, name] = LIGHTS[health.state];
        const missing: string[] = missingParts(health).map((part) => partName.get(part) ?? part);
        if (health.isOutdated) missing.push('Text out of date');
        const source = meta.sources[(columns.source[place] ?? 0) - 1]?.name ?? 'Our own words';
        const held =
          health.isHeld && health.state !== 'complete'
            ? '<small class="dim">Waits for a medical reader</small>'
            : '';
        return line(
          `<a href="${escapeHtml(row.path)}">${escapeHtml(row.title)}</a> <span class="dim">${escapeHtml(row.id)}</span>`,
          [
            cell(
              `<span class="health"><span class="light" data-light="${light}"></span>${name}</span>${held}`,
              'Health',
            ),
            cell(escapeHtml(missing.join(', ')) || '–', 'Missing'),
            cell(escapeHtml(source), 'Source'),
            cell(day(columns.updated[place] ?? 0), 'Updated'),
            cell(day(columns.checked[place] ?? 0), 'Checked'),
          ],
        );
      })
      .join('');
    find('health-page').textContent = `Page ${count(page + 1)} of ${count(pages)}`;
    find<HTMLButtonElement>('health-before').disabled = page === 0;
    find<HTMLButtonElement>('health-after').disabled = page + 1 >= pages;
  }

  async function update(): Promise<void> {
    asked += 1;
    const own = asked;
    const { q, type, state, missing, field, source, sort } = chosen();
    const rest = Object.entries(chosen()).filter(([, value]) => value);
    const address = new URLSearchParams(rest);
    history.replaceState(null, '', address.size > 0 ? `?${address}` : location.pathname);

    const fieldPlace = meta.fields.findIndex(({ id }) => id === field) + 1;
    const sourcePlace = meta.sources.findIndex(({ id }) => id === source) + 1;
    const found = q
      ? (await catalog.search(q)).rows
      : Array.from({ length: meta.total }, (_, i) => i);
    if (own !== asked) return;
    shown = Array.from(found).filter((row) => {
      const health = healthOf(row);
      return (
        (!type || health.type === type) &&
        inState(health, state) &&
        (!missing || missingParts(health).some((part) => part === missing)) &&
        (!fieldPlace || columns.field[row] === fieldPlace) &&
        (!sourcePlace || columns.source[row] === sourcePlace)
      );
    });
    const { updated, checked } = columns;
    const by = (a: number, b: number, days: Uint16Array) => (days[a] ?? 0) - (days[b] ?? 0);
    if (sort === 'oldest') shown.sort((a, b) => by(a, b, updated));
    if (sort === 'newest') shown.sort((a, b) => by(b, a, updated));
    if (sort === 'unchecked') {
      // A page without a source that we read has no such date, and nothing to check.
      shown = shown.filter((row) => checked[row]).sort((a, b) => by(a, b, checked));
    }
    page = 0;
    find('health-count').textContent =
      `${count(shown.length)} ${shown.length === 1 ? 'page' : 'pages'}`;
    drawGroup('field');
    drawGroup('source');
    await drawRows();
  }

  const guarded = (work: () => Promise<void>) => () => {
    work().catch(fail);
  };
  const turn = (by: number) =>
    guarded(async () => {
      page += by;
      asked += 1;
      await drawRows();
      find('h-list').scrollIntoView();
    });
  form.addEventListener('input', guarded(update));
  form.addEventListener('submit', (event) => event.preventDefault());
  // The fields are empty only after this event.
  form.addEventListener('reset', () => setTimeout(guarded(update)));
  find('health-before').addEventListener('click', turn(-1));
  find('health-after').addEventListener('click', turn(1));
  find('health').addEventListener('click', ({ target }) => {
    const { group, id } = (target as HTMLElement).dataset;
    if (!group || id === undefined) return;
    (form.elements.namedItem(group) as HTMLSelectElement).value = id;
    guarded(update)();
    find('h-list').scrollIntoView();
  });
  guarded(update)();
}

function fail(error: unknown): void {
  console.error(error);
  find('health-summary').textContent =
    'The record could not be loaded. Reload the page, which also signs you in again.';
}

async function open(): Promise<void> {
  const [catalog, meta] = await Promise.all([
    Catalog.open(),
    read(HEALTH_META).then((response) => response.json() as Promise<HealthMeta>),
  ]);
  // Both follow the same order only when one build made them.
  if (catalog.meta.base !== meta.catalog) throw new Error('A deploy is under way');
  const columns = await columnsOf(meta.total);
  drawTypes(columns);
  const asOf = new Date(meta.as_of);
  find('health-dates').textContent =
    `Data of ${asOf.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}`;
  find('health').hidden = false;
  start(meta, columns, catalog);
  // The page is useful without it, and there is none before the first deploy has written it.
  const days = await read(HISTORY).then((response) => response.json() as Promise<HealthDay[]>);
  drawHistory(days);
}

open().catch(fail);
