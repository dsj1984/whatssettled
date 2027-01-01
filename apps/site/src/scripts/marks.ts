// Loads what explains the marks when a reader first reaches for one, so that no page waits for it.
const KINDS = ['pointerover', 'focusin', 'click'] as const;
let latest: Event | undefined;

function reach(event: Event): void {
  const { target } = event;
  if (!(target instanceof Element)) return;
  if (!target.closest('.tip, .mk') && !(event.type === 'focusin' && target.querySelector('.mk')))
    return;
  const loading = latest !== undefined;
  latest = event;
  if (loading) return;
  import('./tips.ts').then(({ explain, listen }) => {
    for (const kind of KINDS) document.removeEventListener(kind, reach);
    listen();
    if (latest) explain(latest);
  });
}

for (const kind of KINDS) document.addEventListener(kind, reach);
// A tap on the mark of a part explains it. The rest of the line opens the part.
document.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('summary .mk'))
    event.preventDefault();
});
