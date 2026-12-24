import type { Catalog } from '../explore/catalog.ts';
import { areaDot, iconSvg, type Row } from '../explore/view.ts';
import { STATUS_GROUPS } from '../lib/status-groups.ts';

// Offers problems below the search box while the reader types.

const MOST = 6;
/** Fields offered to search in alone. */
const MOST_FIELDS = 2;
/** Fewer letters match too much to help, and would load the most. */
const SHORTEST = 3;

let catalog: Promise<Catalog> | undefined;
let newest = 0;
let chosen = -1;

function open(): Promise<Catalog> {
  // Most visits never search, so the code loads when the box is first used.
  catalog ??= import('../explore/catalog.ts').then((module) => module.Catalog.open());
  catalog.catch(() => {
    catalog = undefined;
  });
  return catalog;
}

function option(text: string, path: string, row?: Row): HTMLLIElement {
  const item = document.createElement('li');
  item.role = 'option';
  item.dataset.path = path;
  const name = document.createElement('span');
  name.className = 'grow';
  name.textContent = text;
  if (row) {
    item.innerHTML = areaDot(row.area);
    const field = document.createElement('small');
    field.textContent = row.fields[0] ?? '';
    name.append(field);
  }
  item.append(name);
  const group = STATUS_GROUPS[row?.statuses[0] ?? -1];
  if (row && group) {
    const state = document.createElement('span');
    state.className = 'state';
    state.innerHTML = iconSvg(group.slug);
    state.append(row.statuses.length > 1 ? `${group.short}, in part` : group.short);
    item.append(state);
  }
  return item;
}

export function attach(box: HTMLInputElement, options: HTMLElement): void {
  const close = () => {
    newest++;
    options.hidden = true;
    box.setAttribute('aria-expanded', 'false');
    choose(-1);
  };
  const choose = (place: number) => {
    chosen = place;
    box.removeAttribute('aria-activedescendant');
    [...options.children].forEach((item, i) => {
      item.setAttribute('aria-selected', String(i === place));
      if (i === place) box.setAttribute('aria-activedescendant', item.id);
    });
  };
  const suggest = async () => {
    const turn = ++newest;
    const query = box.value.trim();
    if (query.length < SHORTEST) return close();
    const all = await open();
    const found = await all.search(query);
    const rows = await all.rows(found.subarray(0, MOST));
    if (turn !== newest) return;
    if (rows.length === 0) return close();
    const items = rows.map((row) => option(row.title, row.path, row));
    const address = `/search?q=${encodeURIComponent(query)}`;
    const sciences = [...new Set(rows.flatMap((row) => row.science ?? []))];
    // A word such as "memory" means different things in different fields.
    if (sciences.length > 1) {
      for (const id of sciences.slice(0, MOST_FIELDS)) {
        const field = all.meta.fields.find((f) => f.id === id);
        if (field) items.push(option(`Only in ${field.name}`, `${address}&field=${id}`));
      }
    }
    if (found.length > MOST) {
      const every = `See all ${found.length.toLocaleString('en-US')} results`;
      items.push(option(every, address));
    }
    items.forEach((item, i) => {
      item.id = `suggestion-${i}`;
    });
    options.replaceChildren(...items);
    options.hidden = false;
    box.setAttribute('aria-expanded', 'true');
    choose(-1);
  };

  box.addEventListener('input', () => void suggest().catch(close));
  box.addEventListener('blur', close);
  box.addEventListener('keydown', (event) => {
    const total = options.hidden ? 0 : options.children.length;
    if (event.key === 'Escape' && total > 0) {
      event.preventDefault();
      close();
    } else if (event.key === 'ArrowDown' && total > 0) {
      event.preventDefault();
      choose((chosen + 1) % total);
    } else if (event.key === 'ArrowUp' && total > 0) {
      event.preventDefault();
      choose((chosen <= 0 ? total : chosen) - 1);
    } else if (event.key === 'Enter' && total > 0 && chosen >= 0) {
      event.preventDefault();
      follow(options.children[chosen]);
    }
  });
  const follow = (item: Element | undefined) => {
    // Paths come from our own catalog. Anything else is not followed.
    const path = item instanceof HTMLElement ? item.dataset.path : undefined;
    if (path && /^\/(p|search)\b/.test(path)) location.assign(new URL(path, location.origin));
  };
  // Before the box loses the focus, which closes the list.
  options.addEventListener('mousedown', (event) => event.preventDefault());
  options.addEventListener('click', (event) => {
    const item = event.target instanceof Element ? event.target.closest('li') : null;
    if (item) follow(item);
  });
  // The reader may have typed while this was loading. Otherwise it only warms up.
  void suggest().catch(close);
  void open().catch(() => {});
}
