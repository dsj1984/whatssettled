import { fromDay } from '../admin/files.ts';
import { escapeHtml } from '../explore/view.ts';

// What the parts of /admin share.

export const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export const day = (n: number) =>
  n === 0
    ? '–'
    : new Date(fromDay(n)).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

/** `html` is HTML already. `label` names a cell on a phone, where the head is hidden. Empty for none. */
export const cell = (html: string, label: string, dim = false) =>
  `<td role="cell"${label ? ` data-l="${escapeHtml(label)}"` : ''}${dim ? ' class="dim"' : ''}>${html}</td>`;
export const line = (head: string, cells: readonly string[]) =>
  `<tr role="row"><th role="rowheader" scope="row">${head}</th>${cells.join('')}</tr>`;

/** An attribute sets the width, because the content security policy allows no inline style. */
export const bar = (n: number, of: number) =>
  `<svg class="health-bar" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true"><rect width="${of === 0 ? 0 : (100 * n) / of}" height="1"/></svg>`;

/** The first round number that is at least `most`, for the top of a scale of four steps. */
export function roundUp(most: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(most)) - 1);
  return Math.ceil(most / unit / 4) * unit * 4;
}

export async function read(path: string): Promise<Response> {
  const response = await fetch(path);
  // An expired sign-in leads to another site, which the browser refuses to follow, or to a page.
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
}

/** Each part keeps its filters in the query, and leaves those of the others. */
export function keepInAddress(values: Record<string, string>): void {
  const query = new URLSearchParams(location.search);
  for (const [name, value] of Object.entries(values)) {
    if (value) query.set(name, value);
    else query.delete(name);
  }
  // The open tab is after the #.
  const path = query.size > 0 ? `?${query}` : location.pathname;
  history.replaceState(null, '', path + location.hash);
}

export const valuesOf = (form: HTMLFormElement) =>
  Object.fromEntries(
    [...new FormData(form)].map(([name, value]) => [name, String(value).trim()]),
  ) as Record<string, string>;

export function fillFromAddress(form: HTMLFormElement): void {
  for (const [name, value] of new URLSearchParams(location.search)) {
    const input = form.elements.namedItem(name);
    if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) {
      input.value = value;
      // A menu shows nothing at all when the address names something that it does not have.
      if (input.value !== value) input.value = '';
    }
  }
}
