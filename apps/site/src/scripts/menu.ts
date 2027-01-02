// The menus open without a script. This closes them the ways a reader expects.
const opened = () =>
  document.querySelectorAll<HTMLDetailsElement>(':is(.menu, .filter > details)[open]');

function closeOthers(target: EventTarget | null): void {
  for (const each of opened()) if (!each.contains(target as Node)) each.open = false;
}

// On a phone each area's fields are folded. On a wide screen the buttons are not shown.
const areas = document.querySelectorAll<HTMLButtonElement>('.fold-area');
for (const area of areas) {
  area.ariaExpanded = 'false';
  area.addEventListener('click', () => {
    area.ariaExpanded = area.ariaExpanded === 'true' ? 'false' : 'true';
  });
}

// A link elsewhere on the page that opens the menu of fields. It is an ordinary link to the
// list of problems for a new tab and without a script.
const menu = document.querySelector<HTMLDetailsElement>('#menu');
let opener: HTMLElement | null = null;
menu?.addEventListener('toggle', () => {
  if (!menu.open) opener = null;
});

document.addEventListener('click', (event) => {
  const { target, ctrlKey, metaKey, shiftKey } = event;
  const link = (target as Element).closest<HTMLElement>('[data-opens-menu]');
  if (!link || !menu || ctrlKey || metaKey || shiftKey) return closeOthers(target);
  event.preventDefault();
  menu.open = true;
  opener = link;
  // The first field, or on a phone the first area.
  const fields = [
    ...menu.querySelectorAll<HTMLElement>('.mega-areas > [data-area] :is(button, a)'),
  ];
  fields.find((each) => each.getClientRects().length > 0)?.focus();
});
document.addEventListener('focusin', ({ target }) => closeOthers(target));
document.addEventListener('keydown', ({ key }) => {
  if (key !== 'Escape') return;
  for (const each of opened()) {
    each.open = false;
    ((each === menu && opener) || each.querySelector('summary'))?.focus();
  }
});

export {};
