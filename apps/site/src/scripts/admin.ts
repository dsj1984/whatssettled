import {
  addedByDay,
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
  toDay,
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

/** The filters are in the query, and the open tab after the #. */
const keepAddress = (query: URLSearchParams) =>
  history.replaceState(
    null,
    '',
    (query.size > 0 ? `?${query}` : location.pathname) + location.hash,
  );

function showTab(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.tabbed nav a')];
  const open = links.find(({ hash }) => hash === location.hash) ?? links[0];
  for (const link of links) {
    if (link === open) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  for (const part of document.querySelectorAll<HTMLElement>('[data-tab]')) {
    part.hidden = !part.dataset.tab?.split(' ').includes(open?.hash.slice(1) ?? '');
  }
  scrollTo(0, 0);
}

/** The first round number that is at least `most`, for the top of a scale of four steps. */
function roundUp(most: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(most)) - 1);
  return Math.ceil(most / unit / 4) * unit * 4;
}

function startAdded(meta: HealthMeta, columns: HealthColumns): void {
  const menu = find<HTMLSelectElement>('added-field');
  const sorted = meta.fields.toSorted((a, b) => a.name.localeCompare(b.name, 'en'));
  menu.append(...sorted.map(({ id, name }) => new Option(name, id)));
  const wanted = new URLSearchParams(location.search).get('added') ?? '';
  menu.value = meta.fields.some(({ id }) => id === wanted) ? wanted : '';
  const chart = find('added-chart');
  let days = addedByDay(columns, toDay(meta.as_of));

  // The chart starts at nothing, on the day before the first problem came.
  const xOf = (i: number) => (100 * (i + 1)) / days.length;
  function say(i: number): void {
    const at = days[i];
    if (!at) return;
    find('added-total').textContent = count(at.total);
    find('added-day').textContent = `on ${day(at.day)}, ${count(at.added)} added that day`;
    chart.querySelector('.now')?.setAttribute('x1', `${xOf(i)}%`);
    chart.querySelector('.now')?.setAttribute('x2', `${xOf(i)}%`);
    const dot = chart.querySelector('circle');
    dot?.setAttribute('cx', `${xOf(i)}%`);
    dot?.setAttribute('cy', `${100 - (100 * at.total) / roundUp(days.at(-1)?.total ?? 1)}%`);
  }

  function draw(): void {
    const field = meta.fields.findIndex(({ id }) => id === menu.value) + 1;
    days = addedByDay(columns, toDay(meta.as_of), field);
    const top = roundUp(days.at(-1)?.total ?? 1);
    const points = days.map(({ total }, i) => `${xOf(i)} ${100 - (100 * total) / top}`);
    const path = `M0 100L${points.join('L')}`;
    const steps = [0, 1, 2, 3, 4].map((step) => {
      const y = `${100 - 25 * step}%`;
      return `<line class="grid" x2="100%" y1="${y}" y2="${y}"/><text class="percent" x="-10" y="${y}" dy="4">${count((top * step) / 4)}</text>`;
    });
    // At most six dates, so that they never touch on a phone, and always the newest.
    const every = Math.ceil(days.length / 4);
    const dates = days.flatMap(({ day: at }, i) => {
      if ((days.length - 1 - i) % every !== 0) return [];
      const text = new Date(fromDay(at)).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
      const end = i === days.length - 1 ? ' class="today"' : '';
      return [`<text${end} x="${xOf(i)}%" y="100%" dy="22">${text}</text>`];
    });
    chart.innerHTML = `<svg class="growth" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="dated" d="${path}V100Z"/><path class="line" d="${path}"/></svg><svg class="overtime-axes" aria-hidden="true">${steps.join('')}${dates.join('')}<line class="now" y2="100%"/><circle r="6"/></svg>`;
    find('added-days').innerHTML = days
      .filter(({ added }) => added > 0)
      .reverse()
      .slice(0, 3 * DAYS)
      .map(({ day: at, added, total }) =>
        line(day(at), [cell(`<b>+${count(added)}</b>`, 'Added'), cell(count(total), 'Total')]),
      )
      .join('');
    say(days.length - 1);
  }
  const point = ({ clientX }: PointerEvent) => {
    const { left, width } = chart.getBoundingClientRect();
    const i = Math.round(((clientX - left) / width) * days.length) - 1;
    say(Math.min(days.length - 1, Math.max(0, i)));
  };
  chart.addEventListener('pointermove', point);
  chart.addEventListener('pointerdown', point);
  chart.addEventListener('pointerleave', () => say(days.length - 1));
  menu.addEventListener('change', () => {
    const query = new URLSearchParams(location.search);
    if (menu.value) query.set('added', menu.value);
    else query.delete('added');
    keepAddress(query);
    draw();
  });
  draw();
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
    const { value: added } = find<HTMLSelectElement>('added-field');
    if (added) address.set('added', added);
    keepAddress(address);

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
      scrollTo(0, 0);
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
    location.hash = 'pages';
  });
  guarded(update)();
}

function fail(error: unknown): void {
  console.error(error);
  find('admin-status').hidden = false;
  find('admin-status').textContent =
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
  find('admin-status').hidden = true;
  find('health').hidden = false;
  startAdded(meta, columns);
  start(meta, columns, catalog);
  // The page is useful without it, and there is none before the first deploy has written it.
  const days = await read(HISTORY).then((response) => response.json() as Promise<HealthDay[]>);
  drawHistory(days);
}

addEventListener('hashchange', showTab);
showTab();
open().catch(fail);
