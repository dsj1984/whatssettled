// "#all" opens every section, and a link to one statement or claim opens the
// section that holds it. The stylesheet does the first without this script. The
// script also tells screen readers that the sections are open.
function setAll(open: boolean): void {
  for (const details of document.querySelectorAll<HTMLDetailsElement>('main details'))
    details.open = open;
}

function reveal(event?: HashChangeEvent): void {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id === 'all') setAll(true);
  else if (id === 'expert' && event?.oldURL.endsWith('#all')) setAll(false);
  const target = id ? document.getElementById(id) : null;
  for (let up = target; up; up = up.parentElement) {
    if (up instanceof HTMLDetailsElement) up.open = true;
  }
  target?.scrollIntoView();
}

addEventListener('hashchange', reveal);
reveal();
