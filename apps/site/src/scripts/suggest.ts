import type { Catalog } from '../explore/catalog.ts';
import { areaDot, iconSvg, type Row } from '../explore/view.ts';

// Offers a few lists below the empty search box, and problems while the reader types.

const MOST = 6;
/** Fields offered to search in alone. */
const MOST_FIELDS = 2;
/** Fewer letters match too much to help, and would load the most. */
const SHORTEST = 3;

/** Ways in for a reader who has nothing to type yet. Shown under the empty box. */
const VIEWS = [
  { icon: 'settled', text: 'Recently settled', path: '/browse?ring=recent' },
  { icon: 'disputed', text: 'Disputed or mixed', path: '/browse/group/disputed' },
  { icon: 'a-disagreement', text: 'Sources disagree', path: '/disagreements' },
  { icon: 'a-prize', text: 'Has a prize', path: '/browse/with/a-prize' },
  { icon: 'good-for-ai', text: 'Good for AI', path: '/browse/with/good-for-ai' },
] as const;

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
  if (row) {
    const state = document.createElement('span');
    state.className = 'state';
    state.innerHTML = iconSvg(row.state.icon);
    state.append(row.state.text);
    item.append(state);
  }
  return item;
}

function view({ icon, text, path }: (typeof VIEWS)[number]): HTMLLIElement {
  const item = option(text, path);
  item.insertAdjacentHTML('afterbegin', iconSvg(icon));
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
    if (query === '') return offer(VIEWS.map(view));
    if (query.length < SHORTEST) return close();
    const all = await open();
    const exact = await all.search(query);
    const isNear = exact.length === 0;
    const found = isNear ? (await all.closest(query)).rows : exact;
    const rows = await all.rows(found.subarray(0, MOST));
    if (turn !== newest) return;
    if (rows.length === 0) return close();
    const items = rows.map((row) => option(row.title, row.path, row));
    const address = `/search?q=${encodeURIComponent(query)}`;
    const sciences = [...new Set(rows.flatMap((row) => row.science ?? []))];
    // A word such as "memory" means different things in different fields.
    if (sciences.length > 1 && !isNear) {
      for (const id of sciences.slice(0, MOST_FIELDS)) {
        const field = all.meta.fields.find((f) => f.id === id);
        if (field) items.push(option(`Only in ${field.name}`, `${address}&field=${id}`));
      }
    }
    if (isNear) items.push(option('No exact match. See the closest ones', address));
    else if (found.length > MOST) {
      const every = `See all ${found.length.toLocaleString('en-US')} results`;
      items.push(option(every, address));
    }
    offer(items);
  };
  const offer = (items: HTMLLIElement[]) => {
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
    if (path && /^\/(p|search|browse|disagreements)\b/.test(path))
      location.assign(new URL(path, location.origin));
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
