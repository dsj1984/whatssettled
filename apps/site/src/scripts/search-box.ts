// Lets "/" reach the search box, and adds suggestions the first time it is used.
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
  const busy = event.target instanceof Element && event.target.closest('input, textarea, select');
  if (event.key !== '/' || busy || event.metaKey || event.ctrlKey || event.altKey) return;
  event.preventDefault();
  box?.focus();
  box?.select();
});

export {};
