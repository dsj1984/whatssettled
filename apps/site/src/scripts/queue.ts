import { type AgentJob, type AtWork, MOST_AT_WORK } from '@whatssettled/core/at-work';
import { linesOf } from '../lib/at-work.ts';
import {
  type DrawnRing,
  drawRings,
  pathOf,
  placesOf,
  QUEUE_AREAS,
  type QueueArea,
  type QueueFile,
  sizeOf,
} from '../lib/queue.ts';

// Draws the job queue, and every minute marks the jobs that agents have by then.

const ASK_EVERY = 60_000;
const SVG = 'http://www.w3.org/2000/svg';

const root = document.getElementById('queue') as HTMLElement;
const find = <T extends Element>(selector: string) => root.querySelector(selector) as T;
const svg = find<SVGSVGElement>('svg');
const says = find<HTMLElement>('.queue-job');
const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-ring]')];
const isTouch = matchMedia('(hover: none)');

let file: QueueFile = { rings: [], fields: {} };
let drawn: DrawnRing[] = [];
/** The ring that stays in front after a press. */
let pressed: number | null = null;
let before = '';

function draw<K extends keyof SVGElementTagNameMap>(
  name: K,
  values: Record<string, string | number>,
  ...children: (Node | string)[]
): SVGElementTagNameMap[K] {
  const each = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(values)) each.setAttribute(key, String(value));
  each.append(...children);
  return each;
}

function drawQueue(): void {
  drawn = drawRings(file.rings);
  const rings = drawn.map(({ dots, width }, i) =>
    draw(
      'g',
      { class: 'ring', 'data-in': i, 'stroke-width': width.toFixed(2) },
      ...QUEUE_AREAS.map((area) =>
        draw('path', { 'data-area': area, d: pathOf(dots.filter((dot) => dot.area === area)) }),
      ),
    ),
  );
  const marks = drawn.map(({ dots, mark }, i) =>
    draw(
      'g',
      { class: 'number', 'data-in': i, transform: `translate(320 ${mark.toFixed(1)})` },
      ...(dots.length > 0
        ? [draw('circle', {}), draw('text', { dy: '.35em' }, String(i + 1))]
        : []),
    ),
  );
  const dots = draw('g', { 'aria-hidden': 'true' }, ...rings, ...marks);
  svg.replaceChildren(dots, draw('g', { class: 'jobs' }));
  for (const [i, button] of buttons.entries()) {
    const n = button.querySelector('.n');
    if (n) n.textContent = sizeOf(file.rings[i] ?? {}).toLocaleString('en-US');
  }
  const total = file.rings.reduce((sum, ring) => sum + sizeOf(ring), 0);
  find('.queue-total').textContent = total.toLocaleString('en-US');
}

/** Brings one ring to the front. Without one, all stand as they are. */
function showRing(ring: number | null): void {
  for (const part of svg.querySelectorAll<SVGElement>('[data-in]'))
    part.classList.toggle('dim', ring !== null && part.dataset.in !== String(ring));
  for (const [i, button] of buttons.entries())
    button.classList.toggle('dim', ring !== null && i !== ring);
}

const areaOfJob = ({ field }: AgentJob): QueueArea => file.fields[field ?? '']?.area ?? 'any';

/** Its problem, or for a search the field where it looks. */
function pageOf({ problem, field }: AgentJob): { href: string; text: string } | null {
  if (problem) return { href: `/p/${problem}`, text: 'Open the question' };
  const name = file.fields[field ?? '']?.name;
  return name ? { href: `/browse/field/${field}`, text: `Open ${name}` } : null;
}

function sayNothing(): void {
  const isIdle = svg.querySelector('.job') === null;
  says.textContent = isIdle
    ? ''
    : isTouch.matches
      ? 'Touch a marked dot to see what an agent is working on.'
      : 'Point at a marked dot to see the job. Click it to open its page.';
}

function say(verb: string, job: AgentJob): void {
  const lead = document.createElement('b');
  lead.textContent = verb;
  says.replaceChildren(lead, ` ${job.question}`);
  const page = pageOf(job);
  if (!page || !isTouch.matches) return;
  const link = document.createElement('a');
  link.href = page.href;
  link.textContent = page.text;
  says.append(link);
}

function showJobs({ jobs }: AtWork): void {
  const now = JSON.stringify(jobs);
  // Drawn again only when something changed, or a reader would lose the dot they point at.
  if (now === before) return;
  before = now;
  const verbs = new Map(
    linesOf({ agents: 1, fields: {}, jobs, last: null }).map((line) => [line.job, line.verb]),
  );
  const all = placesOf(jobs, drawn, areaOfJob).map(({ x, y, area, job }) => {
    const verb = verbs.get(job) ?? '';
    const page = pageOf(job);
    const each = draw(
      page ? 'a' : 'g',
      {
        class: 'job',
        'data-area': area,
        transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
        'aria-label': `${verb} ${job.question}`,
        ...(page ? { href: page.href } : { role: 'img' }),
      },
      ...['reach', 'wave', 'edge', 'core'].map((name) => draw('circle', { class: name })),
    );
    each.addEventListener('pointerenter', () => say(verb, job));
    each.addEventListener('focus', () => say(verb, job));
    each.addEventListener('click', (event) => {
      // The first touch shows the job, and its page is one more touch away.
      if (!isTouch.matches || (event as MouseEvent).detail === 0) return;
      event.preventDefault();
      say(verb, job);
    });
    if (!isTouch.matches) {
      each.addEventListener('pointerleave', sayNothing);
      each.addEventListener('blur', sayNothing);
    }
    return each;
  });
  svg.querySelector('.jobs')?.replaceChildren(...all);
  const row = find<HTMLElement>('.queue-now');
  row.hidden = false;
  const n = row.querySelector('.n');
  if (n) n.textContent = jobs.length < MOST_AT_WORK ? String(jobs.length) : `${MOST_AT_WORK}+`;
  sayNothing();
}

/** Without an answer nobody knows how many there are, so the line goes until one comes. */
function hideCount(): void {
  if (!before) find<HTMLElement>('.queue-now').hidden = true;
}

async function ask(): Promise<void> {
  if (document.hidden || !root.dataset.now) return;
  try {
    const response = await fetch(root.dataset.now, { credentials: 'omit' });
    if (response.ok) showJobs((await response.json()) as AtWork);
    else hideCount();
  } catch {
    // The drawing stays as it is. The next try is in a minute.
    hideCount();
  }
}

for (const [i, button] of buttons.entries()) {
  button.addEventListener('click', () => {
    pressed = pressed === i ? null : i;
    for (const [other, each] of buttons.entries())
      each.setAttribute('aria-pressed', String(other === pressed));
    showRing(pressed);
  });
  button.addEventListener('pointerenter', ({ pointerType }) => {
    if (pointerType === 'mouse') showRing(i);
  });
  button.addEventListener('pointerleave', () => showRing(pressed));
}

const response = await fetch('/data/queue.json').catch(() => null);
if (response?.ok) {
  file = (await response.json()) as QueueFile;
  drawQueue();
  setInterval(ask, ASK_EVERY);
  document.addEventListener('visibilitychange', ask);
  await ask();
} else root.hidden = true;
