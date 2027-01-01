import { type AgentJob, type AtWork, MOST_AT_WORK } from '@whatssettled/core/at-work';
import { linesOf } from '../lib/at-work.ts';
import {
  type DrawnRing,
  dotAt,
  drawRings,
  pathOf,
  placesOf,
  QUEUE_AREAS,
  type QueueArea,
  type QueueFile,
  REACH,
  type RingJobs,
  SIZE,
  type Spot,
  sizeOf,
  toDo,
} from '../lib/queue.ts';

// Draws the job queue, and every minute marks the jobs that agents have by then.

const ASK_EVERY = 60_000;
const SVG = 'http://www.w3.org/2000/svg';

const root = document.getElementById('queue') as HTMLElement;
const find = <T extends Element>(selector: string) => root.querySelector(selector) as T;
const svg = find<SVGSVGElement>('svg');
const says = find<HTMLElement>('.queue-job');
/** Beside a mouse, or beside a job that the keyboard reached. On a touch screen `says` has it. */
const tip = find<HTMLElement>('.queue-tip');
/** The dot that a reader points at. */
const spotted = draw('a', { class: 'spot', tabindex: -1 });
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
  const dots = draw('g', { 'aria-hidden': 'true' }, ...rings, spotted, ...marks);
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

/** Brings a part to the front. */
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
}

const areaOfJob = ({ field }: AgentJob): QueueArea => file.fields[field ?? '']?.area ?? 'any';

/** Its problem, or for a search the field where it looks. */
function pageOf({
  problem,
  field,
}: Pick<AgentJob, 'problem' | 'field'>): { href: string; text: string } | null {
  if (problem) return { href: `/p/${problem}`, text: 'Open the question' };
  const name = file.fields[field ?? '']?.name;
  return name ? { href: `/browse/field/${field}`, text: `Open ${name}` } : null;
}

const bold = (text: string) => {
  const each = document.createElement('b');
  each.textContent = text;
  return each;
};

function wordsOf({ ring, area }: Part): (Node | string)[] {
  const rings = ring === null ? file.rings : [file.rings[ring] ?? {}];
  const count = rings.reduce((sum, each) => sum + (area ? (each[area] ?? 0) : sizeOf(each)), 0);
  const places = [
    ring === null ? '' : `ring ${ring + 1}`,
    area ? (areaButtons.find((each) => each.dataset.area === area)?.textContent?.trim() ?? '') : '',
  ];
  return [
    bold(`${count.toLocaleString('en-US')} ${count === 1 ? 'job' : 'jobs'}`),
    ` in ${places.filter(Boolean).join(', ')}`,
  ];
}

function sayPart(): void {
  if (shown.ring === NO_RING || isSame(shown, ALL))
    says.textContent = `${isTouch.matches ? 'Touch' : 'Point at'} any dot to see its question.`;
  else says.replaceChildren(...wordsOf(shown));
}

function wordsOfJob(verb: string, question: string): HTMLElement {
  const text = document.createElement('span');
  text.append(bold(verb), ` ${question}`);
  return text;
}

function showTip(words: (Node | string)[], at: Element): void {
  tip.replaceChildren(...words);
  tip.hidden = false;
  const { left, width, top, bottom } = at.getBoundingClientRect();
  // Beside the drawing it would cover the list.
  const room = svg.getBoundingClientRect();
  const start = left + width / 2 - tip.offsetWidth / 2;
  tip.style.left = `${Math.max(room.left, Math.min(start, room.right - tip.offsetWidth))}px`;
  const isBelow = bottom + tip.offsetHeight + 8 < innerHeight;
  tip.style.top = `${isBelow ? bottom + 4 : top - tip.offsetHeight - 4}px`;
}

/** On a touch screen, the words below the drawing have the link. */
function sayJob(words: Node[], page: ReturnType<typeof pageOf>): void {
  says.replaceChildren(...words);
  if (!page) return;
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
    const words = () => [wordsOfJob(verb, job.question)];
    const tell = () => {
      if (isTouch.matches) return;
      spot(null);
      showTip(words(), each);
    };
    each.addEventListener('pointerenter', tell);
    each.addEventListener('focus', tell);
    each.addEventListener('pointerleave', hideTip);
    each.addEventListener('blur', hideTip);
    each.addEventListener('click', (event) => {
      // The first touch shows the job, and its page is one more touch away.
      if (!isTouch.matches || (event as MouseEvent).detail === 0) return;
      event.preventDefault();
      spot(null);
      sayJob(words(), page);
    });
    return each;
  });
  svg.querySelector('.jobs')?.replaceChildren(...all);
  const row = find<HTMLElement>('.queue-now');
  row.hidden = false;
  const n = row.querySelector('.n');
  if (n) n.textContent = jobs.length < MOST_AT_WORK ? String(jobs.length) : `${MOST_AT_WORK}+`;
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
  sayPart();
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
    if (pointerType !== 'mouse') return;
    show({ ...pressed, ...own });
    sayPart();
  });
  button.addEventListener('pointerleave', () => {
    show(pressed);
    sayPart();
  });
}
for (const button of ringButtons) listen(button, { ring: Number(button.dataset.ring) });
for (const button of areaButtons) listen(button, { area: button.dataset.area as QueueArea });

const lists = new Map<number, RingJobs>();
/** Asked for once a reader points at the ring, because all the questions make a heavy page. */
const asked = new Set<number>();
async function load(ring: number): Promise<void> {
  if (asked.has(ring)) return;
  asked.add(ring);
  const answer = await fetch(`/data/queue-${ring + 1}.json`).catch(() => null);
  if (!answer?.ok) return;
  lists.set(ring, (await answer.json()) as RingJobs);
  if (near?.ring === ring) tellSpot(near);
}

let near: Spot | null = null;
const isNear = (other: Spot | null) => near?.x === other?.x && near?.y === other?.y;

function hideTip(): void {
  tip.hidden = true;
}

/** Marks a dot and brings its part to the front, or goes back to the part that was pressed. */
function spot(next: Spot | null): void {
  near = next;
  hideTip();
  spotted.replaceChildren();
  spotted.removeAttribute('href');
  show(next ? { ring: next.ring, area: next.area } : pressed);
  if (!next) return;
  spotted.dataset.area = next.area;
  spotted.setAttribute('transform', `translate(${next.x} ${next.y})`);
  const width = drawn[next.ring]?.width ?? 0;
  spotted.append(
    draw('circle', { class: 'near', r: REACH }),
    draw('circle', { class: 'dot', r: (width / 2 + 2.5).toFixed(1) }),
  );
  tellSpot(next);
  void load(next.ring);
}

/** Its question, or the size of its part until the questions are there. */
function tellSpot({ ring, area, nth }: Spot): void {
  const part = wordsOf({ ring, area });
  const job = lists.get(ring)?.[area]?.[nth];
  if (!job) {
    if (isTouch.matches) says.replaceChildren(...part);
    else showTip(part, spotted);
    return;
  }
  const [kind, problem, question, field] = job;
  const page = pageOf({ problem, field });
  const words = [wordsOfJob(toDo(kind), question)];
  if (page) spotted.setAttribute('href', page.href);
  if (isTouch.matches) sayJob(words, page);
  else showTip(words, spotted);
}

const within = ({ target }: Event, selector: string) =>
  (target as Element).closest<SVGElement>(selector);
function dotUnder({ clientX, clientY }: MouseEvent): Spot | null {
  const { left, top, width } = svg.getBoundingClientRect();
  const scale = SIZE / width;
  return dotAt(drawn, (clientX - left) * scale, (clientY - top) * scale);
}
svg.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || within(event, '.job')) return;
  const number = within(event, '.number');
  if (number) {
    spot(null);
    const part = { ring: Number(number.dataset.in), area: null };
    show(part);
    showTip(wordsOf(part), number);
    return;
  }
  const next = dotUnder(event);
  if (!isNear(next) || tip.hidden) spot(next);
});
svg.addEventListener('pointerleave', ({ pointerType }) => {
  if (pointerType === 'mouse') spot(null);
});
svg.addEventListener('click', (event) => {
  if (within(event, '.job')) return;
  const number = within(event, '.number');
  if (number) {
    const part = { ring: Number(number.dataset.in), area: null };
    press(isSame(part, pressed) ? ALL : part);
    return;
  }
  // With a mouse, the dot is a link.
  if (!isTouch.matches) {
    if (!near) press(ALL);
    return;
  }
  event.preventDefault();
  const next = dotUnder(event);
  const isAgain = isNear(next);
  spot(isAgain ? null : next);
  if (!near) press(ALL);
});
addEventListener('scroll', hideTip, { passive: true });
addEventListener('keydown', ({ key }) => {
  if (key === 'Escape') hideTip();
});

const response = await fetch('/data/queue.json').catch(() => null);
if (response?.ok) {
  file = (await response.json()) as QueueFile;
  drawQueue();
  sayPart();
  setInterval(ask, ASK_EVERY);
  document.addEventListener('visibilitychange', ask);
  await ask();
} else root.hidden = true;
