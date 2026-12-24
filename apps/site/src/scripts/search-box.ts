// Lets Ctrl+K or Command+K reach the search box, and adds suggestions the first time it is used.
// Most visits never search, so they do not load that code.
const box = document.querySelector<HTMLInputElement>('#q');
const list = document.getElementById('suggestions');

async function load(): Promise<void> {
  const { attach } = await import('./suggest.ts');
  if (box && list) attach(box, list);
}

if (box && list) {
  box.setAttribute('role', 'combobox');
  box.setAttribute('aria-autocomplete', 'list');
  box.setAttribute('aria-controls', list.id);
  box.setAttribute('aria-expanded', 'false');
  // Without suggestions the form still works, so a failure needs no message.
  box.addEventListener('focus', () => void load().catch(() => {}), { once: true });
}

document.addEventListener('keydown', (event) => {
  // With a modifier key, because a single character sets off by accident for people
  // who speak to their computer (WCAG 2.1.4).
  const combined = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey;
  if (!box || !combined || event.key.toLowerCase() !== 'k') return;
  event.preventDefault();
  box.focus();
  box.select();
});

export {};
