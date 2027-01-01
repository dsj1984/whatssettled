import {
  growthOf,
  inPercent,
  marksOf,
  STEPS,
  scaleText,
  shareAt,
  since,
  topOf,
  WIDTH,
} from '../lib/growth.ts';
import type { History } from '../lib/settled-share.ts';

// The page has the chart of all problems, up to today. This shows the year that a reader points
// at, and puts the domain or the field from the menu in the chart. The address holds which one.

interface Known {
  name: string;
  area: string | null;
  problems: string;
  href: string;
  settledHref: string;
  settled: string;
  parts: { text: string; href: string | null }[];
  history: History;
}

const root = document.getElementById('over-time') as HTMLElement;
const find = <T extends Element>(selector: string) => root.querySelector(selector) as T;
const known: Record<string, Known> = JSON.parse(root.dataset.known ?? '{}');
const earliest = Number(root.dataset.first);
const last = earliest + (known.all?.history.years.length ?? 1) - 1;
const heading = find<HTMLElement>('h2');
const chart = find<HTMLElement>('.overtime-chart');
const parts = find<HTMLElement>('.overtime-parts');

let key = 'all';
/** The first year of the chart. */
let first = earliest;
let top = 100;
let year = last;
/** The year to go back to when the pointer leaves the chart. */
let kept = last;

const keyIn = (hash: string) => {
  const wanted = decodeURIComponent(hash.slice(1));
  return Object.hasOwn(known, wanted) ? wanted : null;
};
const here = () => known[key] as Known;

function drawYear(): void {
  const { history, settled, name } = here();
  const share = shareAt(history, year - earliest);
  const text = year === last ? settled : inPercent(share);
  const x = (year - first) / (last - first);
  find('.overtime-share strong').textContent = text;
  find('.overtime-share .by').textContent = year === last ? '' : ` by ${year}`;
  // The parts are those of today, so another year has only what became of it.
  parts.toggleAttribute('data-past', year !== last);
  find('.overtime-today').textContent = year === last ? '' : `${settled} today`;
  chart.setAttribute('aria-valuenow', String(year));
  chart.setAttribute(
    'aria-valuetext',
    `${year === last ? 'Today' : year}: ${text} settled, ${name}`,
  );
  const line = find('.now');
  line.setAttribute('x1', `${100 * x}%`);
  line.setAttribute('x2', `${100 * x}%`);
  const dot = find('.overtime-axes circle');
  dot.setAttribute('cx', `${100 * x}%`);
  dot.setAttribute('cy', `${100 - (100 * share) / top}%`);
}

function link(to: string, text: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = to;
  a.textContent = text;
  return a;
}

function drawChart(): void {
  const shown = since(here().history, first - earliest);
  top = topOf([shown]);
  const { line, dated, floor } = growthOf(shown, top);
  for (const each of chart.querySelectorAll('.line')) each.setAttribute('d', line);
  chart.querySelector('.past')?.setAttribute('width', String(WIDTH));
  chart.querySelector('.dated')?.setAttribute('d', dated);
  chart.querySelector('.undated')?.setAttribute('y', String(floor));
  for (const [i, text] of [...chart.querySelectorAll('.percent')].entries())
    text.textContent = scaleText(top, STEPS - i);
  const some = chart.querySelector('.year') as SVGTextElement;
  find('.years').replaceChildren(
    ...marksOf(first, last).map((mark) => {
      const text = some.cloneNode() as SVGTextElement;
      text.setAttribute('x', `${(100 * (mark - first)) / (last - first)}%`);
      text.textContent = String(mark);
      return text;
    }),
  );
  chart.setAttribute('aria-valuemin', String(first));
  drawYear();
}

/** Shows the fields of one domain in the menu. */
function openDomain(domain: string): void {
  for (const button of root.querySelectorAll<HTMLElement>('[data-opens]'))
    button.setAttribute('aria-expanded', String(button.dataset.opens === domain));
  for (const list of root.querySelectorAll<HTMLElement>('[data-in]'))
    list.hidden = list.dataset.in !== domain;
}

function open(next: string): void {
  key = next;
  year = kept = last;
  const now = here();
  if (now.area) {
    root.dataset.area = now.area;
    openDomain(now.area);
  } else delete root.dataset.area;
  const isAll = key === 'all';
  find('#facet-field .filter').classList.toggle('on', !isAll);
  find<HTMLElement>('#facet-field summary .vh').hidden = isAll;
  find('#facet-field .what').textContent = isAll ? 'Field' : now.name;
  find<HTMLElement>('.off').hidden = isAll;
  for (const a of root.querySelectorAll('.options a')) {
    if (a.getAttribute('href') === `#${key}`) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
  heading.textContent = now.name;
  const all = find<HTMLAnchorElement>('.of');
  all.href = now.href;
  all.textContent = now.problems;
  find('.in').textContent = isAll ? '' : ` in ${now.name}`;
  find<HTMLAnchorElement>('.settled-now').href = now.settledHref;
  for (const [i, li] of [...parts.querySelectorAll('li')].entries()) {
    const part = now.parts[i];
    if (!part) continue;
    const words = part.href ? link(part.href, part.text) : document.createElement('span');
    words.textContent = part.text;
    words.classList.toggle('text', !part.href);
    li.lastElementChild?.replaceWith(words);
  }
  drawChart();
}

function startAt(start: number): void {
  first = start;
  year = kept = last;
  find('.since').textContent = `Since ${start}`;
  for (const button of root.querySelectorAll<HTMLElement>('[data-since]')) {
    if (Number(button.dataset.since) === start) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
  drawChart();
}

function point(event: PointerEvent, keep: boolean): void {
  const { left, width } = chart.getBoundingClientRect();
  const at = Math.min(1, Math.max(0, (event.clientX - left) / width));
  year = first + Math.round(at * (last - first));
  if (keep) kept = year;
  drawYear();
}
chart.addEventListener('pointerdown', (event) => point(event, event.pointerType !== 'mouse'));
chart.addEventListener('pointermove', (event) => {
  // A page that scrolls below a resting pointer also sends this.
  if (event.movementX === 0 && event.movementY === 0) return;
  point(event, event.pointerType !== 'mouse');
});
chart.addEventListener('pointerleave', () => {
  year = kept;
  drawYear();
});
chart.addEventListener('keydown', (event) => {
  const to = {
    ArrowLeft: year - 1,
    ArrowDown: year - 1,
    ArrowRight: year + 1,
    ArrowUp: year + 1,
    Home: first,
    End: last,
  }[event.key];
  if (to === undefined) return;
  event.preventDefault();
  year = kept = Math.min(last, Math.max(first, to));
  drawYear();
});

function closeMenu(menu: HTMLDetailsElement | null | undefined): void {
  if (!menu) return;
  menu.open = false;
  menu.querySelector('summary')?.focus({ preventScroll: true });
}

root.addEventListener('click', (event) => {
  const target = event.target as Element;
  const button = target.closest<HTMLButtonElement>('button');
  if (button?.dataset.opens) return openDomain(button.dataset.opens);
  if (button?.dataset.since) startAt(Number(button.dataset.since));
  if (button) return closeMenu(button.closest('details'));
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  const a = target.closest<HTMLAnchorElement>('a[href^="#"]');
  const next = a && keyIn(a.hash);
  if (!next) return;
  event.preventDefault();
  if (next !== key) history.pushState(null, '', next === 'all' ? location.pathname : `#${next}`);
  open(next);
  closeMenu(a.closest('.filter')?.querySelector('details'));
});
addEventListener('popstate', () => open(keyIn(location.hash) ?? 'all'));

// Only with this script can a reader move through the years.
for (const [name, value] of Object.entries({
  role: 'slider',
  tabindex: '0',
  'aria-label': 'Year',
  'aria-valuemax': String(last),
}))
  chart.setAttribute(name, value);
open(keyIn(location.hash) ?? 'all');
