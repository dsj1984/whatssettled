import type { JobsOverview } from '@whatssettled/core/volunteers';
import { type Point, pointsOf } from '../admin/jobs.ts';
import { count } from '../explore/view.ts';
import { find, roundUp } from './admin-dom.ts';

// The two charts of open and done jobs. What one points at, the other shows too.

const DAY = 86_400_000;
const CHARTS = ['jobs-stacked', 'jobs-open'];

/** Draws both for one kind, or for all. */
export function startBurndown(overview: JobsOverview): (kind: string) => void {
  const now = Date.now();
  let points: Point[] = [];
  const all = ({ open, done }: Point) => open + done;
  const open = (point: Point) => point.open;
  const xOf = ({ at }: Point) => {
    const from = points[0]?.at ?? at;
    return now === from ? 100 : (100 * (at - from)) / (now - from);
  };
  const topOf = (edge: (point: Point) => number) => roundUp(Math.max(1, ...points.map(edge)));

  function say(point: Point | undefined): void {
    if (!point) return;
    find('jobs-open-n').textContent = count(point.open);
    find('jobs-done-n').textContent = count(point.done);
    find('jobs-all-n').textContent = count(all(point));
    find('jobs-at').textContent = new Date(point.at).toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    const x = `${xOf(point)}%`;
    for (const id of CHARTS) {
      const mark = find(id).querySelector('.now');
      mark?.setAttribute('x1', x);
      mark?.setAttribute('x2', x);
    }
    const dot = find('jobs-open').querySelector('circle');
    dot?.setAttribute('cx', x);
    dot?.setAttribute('cy', `${100 - (100 * point.open) / topOf(open)}%`);
  }

  function dates(): string {
    const from = Math.ceil((points[0]?.at ?? now) / DAY);
    const last = Math.floor(now / DAY);
    // At most five, so that they never touch on a phone.
    const every = Math.ceil((last - from + 1) / 5);
    const texts: string[] = [];
    for (let n = last; n >= from; n -= every) {
      const at = n * DAY;
      const x = xOf({ at, open: 0, done: 0 });
      const text = new Date(at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
      texts.push(`<text x="${x}%" y="100%" dy="22">${text}</text>`);
    }
    return texts.join('');
  }

  function fill(id: string, top: number, paths: string, dot = ''): void {
    const steps = [0, 1, 2, 3, 4].map((step) => {
      const y = `${100 - 25 * step}%`;
      return `<line class="grid" x2="100%" y1="${y}" y2="${y}"/><text class="percent" x="-10" y="${y}" dy="4">${count((top * step) / 4)}</text>`;
    });
    find(id).innerHTML =
      `<svg class="growth" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${paths}</svg><svg class="overtime-axes" aria-hidden="true">${steps.join('')}${dates()}<line class="now" y2="100%"/>${dot}</svg>`;
  }

  for (const id of CHARTS) {
    const chart = find(id);
    const point = ({ clientX }: PointerEvent) => {
      const { left, width } = chart.getBoundingClientRect();
      const x = (100 * (clientX - left)) / width;
      const far = (each: Point) => Math.abs(xOf(each) - x);
      say(points.reduce((best, each) => (far(each) < far(best) ? each : best)));
    };
    chart.addEventListener('pointermove', point);
    chart.addEventListener('pointerdown', point);
    chart.addEventListener('pointerleave', () => say(points.at(-1)));
  }

  return (kind) => {
    points = pointsOf(overview, kind, now);
    const edge = (of: (point: Point) => number, top: number) =>
      points.map((point) => `${xOf(point)} ${100 - (100 * of(point)) / top}`);
    const area = (of: (point: Point) => number, top: number) =>
      `M${edge(of, top).join('L')}V100H0Z`;
    const top = topOf(all);
    fill(
      'jobs-stacked',
      top,
      `<path class="done-jobs" d="${area(all, top)}"/><path class="open-jobs" d="${area(open, top)}"/><path class="gap" d="M${edge(open, top).join('L')}"/>`,
    );
    const own = topOf(open);
    fill(
      'jobs-open',
      own,
      `<path class="line" d="M${edge(open, own).join('L')}"/>`,
      '<circle r="6"/>',
    );
    say(points.at(-1));
  };
}
