// Says what a mark means when a reader points at it, taps it or reaches it with the keyboard.
// `marks.ts` loads it.
// The words of a status are on its drawing, which every page has once. See ICON_SHEET.
const GAP = 8;
/** Time to move the pointer onto the words, which must not vanish on the way (WCAG 1.4.13). */
const LEAVE_MS = 200;

const box = document.createElement('div');
box.id = 'tip';
box.setAttribute('role', 'tooltip');
box.hidden = true;
document.body.append(box);

let owner: Element | null = null;
let leaving: ReturnType<typeof setTimeout> | undefined;

const within = (target: EventTarget | null, selector: string) =>
  target instanceof Element ? target.closest<HTMLElement>(selector) : null;

function wordsOf(mark: Element): string | undefined {
  const own = mark.closest<HTMLElement>('[data-tip]')?.dataset.tip;
  const drawing = mark.querySelector('use')?.getAttribute('href')?.slice(1);
  return own ?? (drawing && document.getElementById(drawing)?.dataset.tip) ?? undefined;
}

function hide(): void {
  clearTimeout(leaving);
  box.hidden = true;
  owner?.removeAttribute('aria-describedby');
  owner = null;
}

function show(mark: Element | null | undefined): void {
  const words = mark && wordsOf(mark);
  if (!words) return;
  hide();
  const [first = '', note] = words.split('\n');
  const name = document.createElement(note ? 'b' : 'span');
  name.textContent = first;
  box.replaceChildren(name, note ? `${note}.` : '');
  box.hidden = false;
  owner = mark.closest('.tip, a, summary');
  owner?.setAttribute('aria-describedby', box.id);
  const at = mark.getBoundingClientRect();
  const wide = document.documentElement.clientWidth;
  const left = at.left + at.width / 2 - box.offsetWidth / 2;
  const below = at.bottom + GAP + box.offsetHeight < innerHeight;
  box.style.left = `${scrollX + Math.max(GAP, Math.min(left, wide - box.offsetWidth - GAP))}px`;
  box.style.top = `${scrollY + (below ? at.bottom + GAP : at.top - GAP - box.offsetHeight)}px`;
}

function point({ target, pointerType }: PointerEvent): void {
  if (pointerType === 'touch') return;
  const mark = within(target, '.tip')?.querySelector('.mk') ?? within(target, '.mk');
  if (mark) show(mark);
  else if (within(target, '#tip')) clearTimeout(leaving);
  else if (!box.hidden && !owner?.matches(':focus-visible')) {
    clearTimeout(leaving);
    leaving = setTimeout(hide, LEAVE_MS);
  }
}

function focus({ target }: Event): void {
  const reached = within(target, '.tip, a, summary');
  // The menus of the filters say it in words below each name.
  const mark =
    reached?.matches(':focus-visible') && !reached.closest('.filter')
      ? reached.querySelector('.mk')
      : null;
  if (mark) show(mark);
  else hide();
}

function tap({ target }: Event): void {
  show(within(target, '.tip')?.querySelector('.mk') ?? within(target, 'summary .mk'));
}

export function explain(event: Event): void {
  if (event.type === 'click') tap(event);
  else if (event.type === 'focusin') focus(event);
  else point(event as PointerEvent);
}

export function listen(): void {
  document.addEventListener('pointerover', point);
  document.addEventListener('focusin', focus);
  document.addEventListener('click', tap);
  document.addEventListener('pointerdown', ({ target }) => {
    if (!within(target, '#tip, .tip')) hide();
  });
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') hide();
  });
}
