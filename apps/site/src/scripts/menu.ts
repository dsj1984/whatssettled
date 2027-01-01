// The menus open without a script. This closes them the ways a reader expects.
const opened = () =>
  document.querySelectorAll<HTMLDetailsElement>(':is(.menu, .filter > details)[open]');

function closeOthers(target: EventTarget | null): void {
  for (const menu of opened()) if (!menu.contains(target as Node)) menu.open = false;
}

// On a phone each area's fields are folded. On a wide screen the buttons are not shown.
const areas = document.querySelectorAll<HTMLButtonElement>('.fold-area');
for (const area of areas) {
  area.ariaExpanded = 'false';
  area.addEventListener('click', () => {
    area.ariaExpanded = area.ariaExpanded === 'true' ? 'false' : 'true';
  });
}

document.addEventListener('click', ({ target }) => closeOthers(target));
document.addEventListener('focusin', ({ target }) => closeOthers(target));
document.addEventListener('keydown', ({ key }) => {
  if (key !== 'Escape') return;
  for (const menu of opened()) {
    menu.open = false;
    menu.querySelector('summary')?.focus();
  }
});

export {};
