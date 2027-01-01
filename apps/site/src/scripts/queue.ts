import { type AgentJob, type AtWork, MOST_AT_WORK } from '@whatssettled/core/at-work';
import { linesOf } from '../lib/at-work.ts';
import {
  type DrawnRing,
  drawRings,
  partAt,
  pathOf,
  placesOf,
  QUEUE_AREAS,
  type QueueArea,
  type QueueFile,
  SIZE,
  sizeOf,
} from '../lib/queue.ts';

// Draws the job queue, and every minute marks the jobs that agents have by then.

const ASK_EVERY = 60_000;
const SVG = 'http://www.w3.org/2000/svg';

const root = document.getElementById('queue') as HTMLElement;
const find = <T extends Element>(selector: string) => root.querySelector(selector) as T;
const svg = find<SVGSVGElement>('svg');
const says = find<HTMLElement>('.queue-job');
const ringButtons = [...root.querySelectorAll<HTMLButtonElement>('button[data-ring]')];
const areaButtons = [...root.querySelectorAll<HTMLButtonElement>('button[data-area]')];
const isTouch = matchMedia('(hover: none)');

let file: QueueFile = { rings: [], fields: {} };
let drawn: DrawnRing[] = [];
/** What stands in front: a ring, an area, the part where they meet, or everything. */
interface Part {
  /** NO_RING leaves only the jobs that agents have. */
  ring: number | null;
  area: QueueArea | null;
}
const NO_RING = -1;
const ALL: Part = { ring: null, area: null };
/** The part that stays in front after a press. */
let pressed = ALL;
let shown = ALL;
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
  for (const button of ringButtons) {
    const ring = file.rings[Number(button.dataset.ring)];
    const n = button.querySelector('.n');
    if (n && ring) n.textContent = sizeOf(ring).toLocaleString('en-US');
  }
  const total = file.rings.reduce((sum, ring) => sum + sizeOf(ring), 0);
  find('.queue-total').textContent = total.toLocaleString('en-US');
}

const isSame = (a: Part, b: Part) => a.ring === b.ring && a.area === b.area;

/** Brings a part to the front, and says how many jobs it has. */
function show(part: Part): void {
  shown = part;
  const isAll = isSame(part, ALL);
  const has = (ring: number) => part.ring === null || part.ring === ring;
  for (const each of svg.querySelectorAll<SVGElement>('[data-in]')) {
    const isIn = has(Number(each.dataset.in));
    each.classList.toggle('dim', !isIn);
    each.classList.toggle('front', isIn && !isAll);
  }
  for (const path of svg.querySelectorAll<SVGElement>('.ring path'))
    path.classList.toggle('dim', part.area !== null && path.dataset.area !== part.area);
  for (const button of ringButtons)
    button.classList.toggle('dim', !has(Number(button.dataset.ring)));
  for (const button of areaButtons)
    button.classList.toggle('dim', part.area !== null && button.dataset.area !== part.area);
  sayPart();
}

const areaOfJob = ({ field }: AgentJob): QueueArea => file.fields[field ?? '']?.area ?? 'any';

/** Its problem, or for a search the field where it looks. */
function pageOf({ problem, field }: AgentJob): { href: string; text: string } | null {
  if (problem) return { href: `/p/${problem}`, text: 'Open the question' };
  const name = file.fields[field ?? '']?.name;
  return name ? { href: `/browse/field/${field}`, text: `Open ${name}` } : null;
}

function sayPart(): void {
  const { ring, area } = shown;
  if (ring === NO_RING || isSame(shown, ALL)) {
    const how = isTouch.matches ? 'Touch' : 'Point at';
    const jobs = svg.querySelector('.job')
      ? ', or a marked dot to see what an agent is working on'
      : '';
    says.textContent = `${how} any part to see how many jobs it has${jobs}.`;
    return;
  }
  const rings = ring === null ? file.rings : [file.rings[ring] ?? {}];
  const count = rings.reduce((sum, each) => sum + (area ? (each[area] ?? 0) : sizeOf(each)), 0);
  const lead = document.createElement('b');
  lead.textContent = `${count.toLocaleString('en-US')} ${count === 1 ? 'job' : 'jobs'}`;
  const places = [
    ring === null ? '' : `ring ${ring + 1}`,
    area ? (areaButtons.find((each) => each.dataset.area === area)?.textContent?.trim() ?? '') : '',
  ];
  says.replaceChildren(lead, ` in ${places.filter(Boolean).join(', ')}`);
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
      each.addEventListener('pointerleave', sayPart);
      each.addEventListener('blur', sayPart);
    }
    return each;
  });
  svg.querySelector('.jobs')?.replaceChildren(...all);
  const row = find<HTMLElement>('.queue-now');
  row.hidden = false;
  const n = row.querySelector('.n');
  if (n) n.textContent = jobs.length < MOST_AT_WORK ? String(jobs.length) : `${MOST_AT_WORK}+`;
  sayPart();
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

function press(part: Part): void {
  pressed = part;
  for (const button of ringButtons)
    button.setAttribute('aria-pressed', String(button.dataset.ring === String(part.ring)));
  for (const button of areaButtons)
    button.setAttribute('aria-pressed', String(button.dataset.area === part.area));
  show(part);
}

/** A mouse shows what it points at. A press keeps it, and a second press lets it go. */
function listen(button: HTMLButtonElement, own: Partial<Part>): void {
  button.addEventListener('click', () => {
    const next = { ...pressed, ...own };
    press(
      isSame(next, pressed)
        ? { ...pressed, ...('ring' in own ? { ring: null } : { area: null }) }
        : next,
    );
  });
  button.addEventListener('pointerenter', ({ pointerType }) => {
    if (pointerType === 'mouse') show({ ...pressed, ...own });
  });
  button.addEventListener('pointerleave', () => show(pressed));
}
for (const button of ringButtons) listen(button, { ring: Number(button.dataset.ring) });
for (const button of areaButtons) listen(button, { area: button.dataset.area as QueueArea });

const isJob = ({ target }: Event) => (target as Element).closest('.job') !== null;
function partUnder({ clientX, clientY, target }: MouseEvent): Part {
  const number = (target as Element).closest<SVGElement>('.number');
  if (number) return { ring: Number(number.dataset.in), area: null };
  const { left, top, width } = svg.getBoundingClientRect();
  const scale = SIZE / width;
  return partAt(drawn, (clientX - left) * scale, (clientY - top) * scale) ?? ALL;
}
svg.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || isJob(event)) return;
  const part = partUnder(event);
  const next = isSame(part, ALL) ? pressed : part;
  if (!isSame(next, shown)) show(next);
});
svg.addEventListener('pointerleave', () => show(pressed));
svg.addEventListener('click', (event) => {
  if (isJob(event)) return;
  const part = partUnder(event);
  press(isSame(part, pressed) ? ALL : part);
});

const response = await fetch('/data/queue.json').catch(() => null);
if (response?.ok) {
  file = (await response.json()) as QueueFile;
  drawQueue();
  setInterval(ask, ASK_EVERY);
  document.addEventListener('visibilitychange', ask);
  await ask();
} else root.hidden = true;
