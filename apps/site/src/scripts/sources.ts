import { HEALTH_TEXT, type Health, LEVEL_OF, LEVELS, summaryOf } from '../lib/source-health.ts';

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const words = find<HTMLInputElement>('source-words');
const subject = find<HTMLSelectElement>('source-subject');
const kind = find<HTMLSelectElement>('source-kind');
const sort = find<HTMLSelectElement>('source-sort');
const clear = find<HTMLButtonElement>('source-clear');
const body = find('source-rows');
const tabs = [...document.querySelectorAll<HTMLButtonElement>('#source-tools [data-level]')];

/** Without accents and capitals, so that "erdos" finds "Erdős". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// The page is static, so only the reader's clock can tell that a source has become late
// since the page was made. source-health.ts has the rule.
const marks = [...body.querySelectorAll<HTMLElement>('[data-health]')];
for (const mark of marks) {
  const { lateAt } = mark.dataset;
  if (!lateAt || Date.parse(lateAt) > Date.now()) continue;
  mark.dataset.health = 'late' satisfies Health;
  mark.textContent = HEALTH_TEXT.late;
  const light = mark.parentElement?.querySelector<HTMLElement>('.light');
  if (light) light.dataset.light = LEVEL_OF.late ?? '';
}
find('summary').textContent = summaryOf(marks.map((mark) => mark.dataset.health as Health));

const ORDER = LEVELS.map(({ level }) => level).reverse();
const rows = [...body.querySelectorAll('tr')].map((row) => {
  const { kind, subjects = '', words = '', new: fresh = '', records } = row.dataset;
  const mark = row.querySelector<HTMLElement>('[data-health]');
  const level = LEVEL_OF[mark?.dataset.health as Health] ?? '';
  return {
    row,
    kind,
    level,
    subjects: subjects.split(' '),
    text: plain(`${row.textContent} ${words}`),
    fresh,
    records: Number(records),
    // A source that we stopped reading comes after the healthy ones.
    trouble: level ? ORDER.indexOf(level) : ORDER.length,
  };
});
type Row = (typeof rows)[number];

const SORTS: Record<string, (a: Row, b: Row) => number> = {
  health: (a, b) => a.trouble - b.trouble,
  new: (a, b) => b.fresh.localeCompare(a.fresh),
  records: (a, b) => b.records - a.records,
};

let level = '';

function show(): void {
  const wanted = plain(words.value).split(/\s+/).filter(Boolean);
  const others = rows.filter(
    (each) =>
      (!subject.value || each.subjects.includes(subject.value)) &&
      (!kind.value || each.kind === kind.value) &&
      wanted.every((word) => each.text.includes(word)),
  );
  // Each tab says how many it would show beside the other filters.
  for (const tab of tabs) {
    const own = tab.dataset.level ?? '';
    tab.setAttribute('aria-pressed', String(own === level));
    const n = tab.querySelector('.n');
    if (n) n.textContent = String(others.filter((each) => !own || each.level === own).length);
  }
  const shown = new Set(others.filter((each) => !level || each.level === level));
  for (const each of rows) each.row.hidden = !shown.has(each);
  const filtered = shown.size < rows.length;
  find('source-count').textContent = filtered
    ? `${shown.size} of ${rows.length} sources`
    : `${rows.length} sources`;
  find('source-none').hidden = shown.size > 0;
  clear.hidden = !(level || wanted.length || subject.value || kind.value);
}

function order(): void {
  const by = SORTS[sort.value];
  body.append(...(by ? rows.toSorted(by) : rows).map(({ row }) => row));
}

/** The address holds what is chosen, so that a reader can share or keep it. */
function remember(): void {
  const query = new URLSearchParams();
  const chosen = { q: words.value.trim(), health: level, field: subject.value };
  for (const [name, value] of Object.entries({ ...chosen, kind: kind.value, sort: sort.value }))
    if (value) query.set(name, value);
  history.replaceState(null, '', query.size > 0 ? `?${query}` : location.pathname);
}

function update(): void {
  show();
  remember();
}

const query = new URLSearchParams(location.search);
/** Leaves a menu at "All" when the address names something that it does not have. */
function choose(menu: HTMLSelectElement, name: string): void {
  const value = query.get(name) ?? '';
  if ([...menu.options].some((option) => option.value === value)) menu.value = value;
}
// Some browsers fill in what was chosen before a reload. The address decides.
words.value = query.get('q') ?? '';
choose(subject, 'field');
choose(kind, 'kind');
choose(sort, 'sort');
level = LEVELS.find((each) => each.level === query.get('health'))?.level ?? '';
order();
show();

words.addEventListener('input', update);
subject.addEventListener('change', update);
kind.addEventListener('change', update);
sort.addEventListener('change', () => {
  order();
  remember();
});
for (const tab of tabs) {
  tab.addEventListener('click', () => {
    level = tab.dataset.level ?? '';
    update();
  });
}
clear.addEventListener('click', () => {
  words.value = subject.value = kind.value = level = '';
  update();
  words.focus();
});
