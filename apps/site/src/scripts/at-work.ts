import type { AtWork } from '@whatssettled/core/at-work';
import { countOf, dotsFor, type Line, linesOf } from '../lib/at-work.ts';

// How many volunteers' agents work now, on what, and in which area. The page is static, so this
// asks the portal. The line takes no room until an agent works, and then slides open.

const ASK_EVERY = 60_000;
const NEXT_EVERY = 6_000;
const SVG = 'http://www.w3.org/2000/svg';

const box = document.querySelector<HTMLElement>('#at-work');
const button = box?.querySelector('button');
const still = matchMedia('(prefers-reduced-motion: reduce)');
let lines: Line[] = [];
let shown = 0;

function showLine() {
  const line = lines[shown % lines.length];
  const doing = box?.querySelector('.doing');
  if (!doing) return;
  if (!line) return doing.replaceChildren();
  const { problem } = line.job;
  const link = document.createElement(problem ? 'a' : 'span');
  if (problem) link.setAttribute('href', `/p/${problem}`);
  link.textContent = line.job.question;
  link.title = line.job.question;
  link.classList.add('job-title');
  const verb = document.createElement('span');
  verb.textContent = `${line.verb} `;
  // A phone has room for the question alone, unless the words say that nobody is on it now.
  verb.className = line.isOver ? '' : 'verb';
  const words = document.createElement('span');
  words.append(verb, link);
  doing.replaceChildren(words);
}

/** Dots that circle the ring of an area, one for each agent there while they are few. */
function showDots(fields: AtWork['fields']) {
  const byCard = new Map<Element, number>();
  for (const [field, agents] of Object.entries(fields)) {
    const card = document
      .querySelector(`.areas a[href="/browse/field/${CSS.escape(field)}"]`)
      ?.closest('.ring-card');
    if (card) byCard.set(card, (byCard.get(card) ?? 0) + agents);
  }
  for (const card of document.querySelectorAll('.areas .ring-card')) {
    const dots = dotsFor(byCard.get(card) ?? 0);
    const old = card.querySelector<SVGElement>('.orbit');
    // Drawn again only when the number changes, or the dots would jump back every minute.
    if (Number(old?.dataset.dots ?? 0) === dots) continue;
    old?.remove();
    if (dots === 0) continue;
    const orbit = document.createElementNS(SVG, 'g');
    orbit.classList.add('orbit');
    orbit.dataset.dots = String(dots);
    const circle = (cx: number, cy: number, r: number, name: string) => {
      const each = document.createElementNS(SVG, 'circle');
      for (const [key, value] of Object.entries({ cx, cy, r }))
        each.setAttribute(key, value.toFixed(1));
      each.classList.add(name);
      orbit.append(each);
    };
    circle(100, 100, 112, 'path');
    for (let i = 0; i < dots; i++) {
      const turn = (2 * Math.PI * i) / dots;
      circle(100 + 112 * Math.cos(turn), 100 + 112 * Math.sin(turn), dots > 3 ? 5 : 8, 'agent');
    }
    card.querySelector('svg.share')?.append(orbit);
  }
}

const moves = () => !still.matches && button?.getAttribute('aria-pressed') !== 'true';

function show(work: AtWork) {
  if (!box) return;
  showDots(work.fields);
  if (work.agents === 0) {
    box.dataset.state = 'closed';
    return;
  }
  const before = lines[shown % lines.length]?.job;
  lines = linesOf(work);
  // Stay on the question that somebody may be reading.
  const same = lines.findIndex(
    ({ job }) => job.question === before?.question && job.kind === before.kind,
  );
  shown = Math.max(0, same);
  const count = box.querySelector('b');
  if (count) count.textContent = countOf(work.agents);
  box.querySelectorAll('.discs i').forEach((disc, i) => {
    disc.classList.toggle('on', i < work.agents);
  });
  if (same < 0) showLine();
  if (button) button.hidden = still.matches;
  box.dataset.state = 'open';
}

async function ask() {
  if (document.hidden || !box?.dataset.from) return;
  try {
    const response = await fetch(box.dataset.from, { credentials: 'omit' });
    if (response.ok) show((await response.json()) as AtWork);
  } catch {
    // Without an answer the page stays as it is. The next try is in a minute.
  }
}

button?.addEventListener('click', () => {
  const isPaused = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', String(isPaused));
  document.querySelector('main')?.toggleAttribute('data-still', isPaused);
});
setInterval(() => {
  const isInUse = box?.matches(':hover, :focus-within');
  if (lines.length < 2 || document.hidden || isInUse || !moves()) return;
  shown = (shown + 1) % lines.length;
  showLine();
}, NEXT_EVERY);
setInterval(ask, ASK_EVERY);
document.addEventListener('visibilitychange', ask);
void ask();
