import { growthOf, inPercent, STEPS, scaleText, shareAt, WIDTH } from '../lib/growth.ts';
import type { History } from '../lib/settled-share.ts';

// The page has the chart of today. This moves every chart through the years, and puts the
// domain or the field that a reader opens in the large one. The address holds which one.

interface Known {
  name: string;
  area: string | null;
  up: string | null;
  problems: string;
  href: string;
  settled: string;
  parts: { text: string; href: string | null }[];
  history: History;
}

const root = document.getElementById('over-time') as HTMLElement;
const find = <T extends Element>(selector: string) => root.querySelector(selector) as T;
const known: Record<string, Known> = JSON.parse(root.dataset.known ?? '{}');
const first = Number(root.dataset.first);
const range = find<HTMLInputElement>('input');
const button = find<HTMLButtonElement>('button');
const heading = find<HTMLElement>('h2');
const chart = find<SVGSVGElement>('.overtime-chart');
const parts = find<HTMLElement>('.overtime-parts');
const groups = [...root.querySelectorAll<HTMLElement>('.overtime-group')];
const last = Number(range.max);
const isCalm = matchMedia('(prefers-reduced-motion: reduce)');

let key = 'all';
let top = Number(groups[0]?.dataset.top);
let year = last;
/** The year to go back to when the pointer leaves the chart. */
let kept = last;
let frame = 0;

const keyIn = (hash: string) => {
  const wanted = decodeURIComponent(hash.slice(1));
  return Object.hasOwn(known, wanted) ? wanted : null;
};
const here = () => known[key] as Known;
const groupOf = (of: string) =>
  groups.find((group) => group.dataset.of === of) ??
  groups.find((group) => group.dataset.of === known[of]?.up);
const textAt = ({ history, settled }: Known) =>
  year === last ? settled : inPercent(shareAt(history, year - first));

function drawYear(): void {
  const now = here();
  const x = (year - first) / (last - first);
  const shown = Math.floor(year);
  const words = shown === last ? 'settled today' : `settled by ${shown}`;
  find('.overtime-share strong').textContent = textAt(now);
  find('.overtime-share span').textContent = words;
  range.value = String(shown);
  range.setAttribute(
    'aria-valuetext',
    `${shown === last ? 'Today' : shown}: ${textAt(now)} settled, ${now.name}`,
  );
  const line = find('.now');
  line.setAttribute('x1', `${100 * x}%`);
  line.setAttribute('x2', `${100 * x}%`);
  const dot = find('.overtime-axes circle');
  dot.setAttribute('cx', `${100 * x}%`);
  dot.setAttribute('cy', `${100 - (100 * shareAt(now.history, year - first)) / top}%`);
  for (const past of root.querySelectorAll(
    '.overtime-chart .past, .overtime-group:not(.shut) .past',
  ))
    past.setAttribute('width', String(x * WIDTH));
  for (const tile of root.querySelectorAll<HTMLElement>('.overtime-group:not(.shut) [data-key]')) {
    const each = known[tile.dataset.key ?? ''];
    const percent = tile.querySelector('.overtime-percent b');
    if (each && percent) percent.textContent = textAt(each);
  }
}

function link(to: string, text: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = to;
  a.textContent = text;
  return a;
}

function open(next: string): void {
  key = next;
  const now = here();
  const group = groupOf(key);
  top = Number(group?.dataset.top);
  for (const each of groups) each.classList.toggle('shut', each !== group);
  for (const a of root.querySelectorAll('.overtime-tile .title')) {
    if (a.getAttribute('href') === `#${key}`) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
  if (now.area) root.dataset.area = now.area;
  else delete root.dataset.area;

  const path: string[] = [];
  for (let up = now.up; up; up = known[up]?.up ?? null) path.unshift(up);
  find('.overtime-up').replaceChildren(
    ...path.flatMap((up, i) => [i > 0 ? ' / ' : '', link(`#${up}`, known[up]?.name ?? '')]),
  );
  heading.textContent = now.name;
  find<HTMLElement>('.overtime-plain').hidden = key !== 'all';
  find('.overtime-says .overtime-count').replaceChildren(link(now.href, now.problems));
  for (const [i, li] of [...parts.querySelectorAll('li')].entries()) {
    const part = now.parts[i];
    if (!part) continue;
    const words = part.href ? link(part.href, part.text) : document.createElement('span');
    words.textContent = part.text;
    words.classList.toggle('text', !part.href);
    li.lastElementChild?.replaceWith(words);
  }

  const { line, dated, floor } = growthOf(now.history, top);
  for (const each of chart.querySelectorAll('.line')) each.setAttribute('d', line);
  chart.querySelector('.dated')?.setAttribute('d', dated);
  chart.querySelector('.undated')?.setAttribute('y', String(floor));
  for (const [i, text] of [...chart.querySelectorAll('.percent')].entries())
    text.textContent = scaleText(top, STEPS - i);
  drawYear();
}

function stop(): void {
  if (!frame) return;
  cancelAnimationFrame(frame);
  frame = 0;
  year = kept = Math.floor(year);
  button.setAttribute('aria-label', 'Play');
  drawYear();
}

/** Four years a second. Without motion it goes from one year to the next. */
function play(): void {
  const start = year >= last ? first : year;
  let began = 0;
  const step = (time: number) => {
    began ||= time;
    const at = Math.min(last, start + (time - began) / 250);
    year = isCalm.matches ? Math.floor(at) : at;
    if (at >= last) return stop();
    drawYear();
    frame = requestAnimationFrame(step);
  };
  button.setAttribute('aria-label', 'Pause');
  frame = requestAnimationFrame(step);
}

button.addEventListener('click', () => (frame ? stop() : play()));
range.addEventListener('input', () => {
  const chosen = Number(range.value);
  stop();
  year = kept = chosen;
  drawYear();
});

function point(event: PointerEvent, keep: boolean): void {
  const { left, width } = chart.getBoundingClientRect();
  const at = Math.min(1, Math.max(0, (event.clientX - left) / width));
  stop();
  year = first + Math.round(at * (last - first));
  if (keep) kept = year;
  drawYear();
}
chart.addEventListener('pointerdown', (event) => point(event, true));
chart.addEventListener('pointermove', (event) => {
  // A page that scrolls below a resting pointer also sends this.
  if (event.movementX === 0 && event.movementY === 0) return;
  const isMouse = event.pointerType === 'mouse';
  if (isMouse && frame) return;
  point(event, !isMouse || event.buttons === 1);
});
chart.addEventListener('pointerleave', () => {
  if (frame) return;
  year = kept;
  drawYear();
});

function show(next: string, wantsFocus: boolean): void {
  open(next);
  root.scrollIntoView();
  if (wantsFocus) heading.focus({ preventScroll: true });
}

// The table further down has links to the domains, too.
document.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  const a = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
  const next = a && keyIn(a.hash);
  if (!next) return;
  event.preventDefault();
  if (next !== key) history.pushState(null, '', next === 'all' ? location.pathname : `#${next}`);
  show(next, true);
});
addEventListener('popstate', () => open(keyIn(location.hash) ?? 'all'));

// Without this script the address of a domain leads to its small charts, and here to the large one.
for (const group of groups) group.removeAttribute('id');
const asked = keyIn(location.hash);
if (asked) show(asked, false);
else open('all');
