// The filters stand beside a list on a wide screen, and fold away on a narrow one.
const filters = document.getElementById('filters');
const wide = matchMedia('(min-width: 60rem)');

function fit(): void {
  if (filters instanceof HTMLDetailsElement) filters.open = wide.matches;
}

wide.addEventListener('change', fit);
fit();

export {};
