import { USERS, type Volunteer, type VolunteerWork, workPath } from '@whatssettled/core/volunteers';
import { toDay } from '../admin/files.ts';
import {
  AIS,
  COLUMNS,
  type Column,
  doneOf,
  outcomeOf,
  sortUsers,
  USER_STATUS,
  usersFor,
} from '../admin/users.ts';
import { count, escapeHtml } from '../explore/view.ts';
import {
  cell,
  day,
  fillFromAddress,
  find,
  keepInAddress,
  line,
  read,
  valuesOf,
} from './admin-dom.ts';

/** As many as the portal sends at a time. */
const PAGE = 50;
const dayOf = (time: number) => (time ? day(toDay(new Date(time).toISOString())) : '–');

/** Who volunteers and what they did. It comes from the portal each time, and is in no file. */
export async function startUsers(): Promise<Volunteer[]> {
  const users = (await (await read(USERS)).json()) as Volunteer[];
  const form = find<HTMLFormElement>('users-tools');
  const turn = find<HTMLButtonElement>('users-turn');
  const one = find('user-work');
  fillFromAddress(form);
  let isTurned = new URLSearchParams(location.search).get('turned') === 'yes';
  let page = 1;
  let asked = 0;

  const sortBy = () => (valuesOf(form).by || 'answers') as Column;

  function draw(): void {
    const { user: text, job: kind, ai, status } = valuesOf(form);
    const by = sortBy();
    const rows = sortUsers(usersFor(users, { text, kind, ai, status }), by, isTurned);
    keepInAddress({ ...valuesOf(form), turned: isTurned ? 'yes' : '' });
    turn.setAttribute('aria-pressed', String(isTurned));
    for (const button of document.querySelectorAll<HTMLElement>('#users-head [data-by]')) {
      const column = COLUMNS.find((each) => each.by === button.dataset.by);
      const head = button.closest('th');
      if (column?.by !== by) head?.removeAttribute('aria-sort');
      else head?.setAttribute('aria-sort', column.isDown === isTurned ? 'ascending' : 'descending');
    }
    const answers = rows.reduce((n, row) => n + row.answers, 0);
    find('users-count').textContent =
      `${count(rows.length)} ${rows.length === 1 ? 'user' : 'users'}, ${count(answers)} ${answers === 1 ? 'answer' : 'answers'}`;
    const number = (n: number, label: string) => cell(count(n), label, n === 0);
    find('users-rows').innerHTML = rows
      .map((row) => {
        const apps = row.apps.join(', ');
        return line(
          `<button type="button" class="as-link" data-user="${escapeHtml(row.user.id)}">${escapeHtml(row.name)}</button>${apps ? `<small class="dim">${escapeHtml(apps)}</small>` : ''}`,
          [
            cell(USER_STATUS[row.status], 'Status'),
            cell(`<b>${count(row.answers)}</b>`, 'Answers', row.answers === 0),
            number(row.confirmed, 'Confirmed'),
            number(row.not_confirmed, 'Not confirmed'),
            number(row.waiting, 'Waiting'),
            cell(
              row.tests ? `${count(row.tests_right)} of ${count(row.tests)}` : '–',
              'Tests right',
              row.tests === 0,
            ),
            number(row.results, 'Results'),
            cell(dayOf(row.last_at), 'Last answer'),
            cell(dayOf(row.joined_at), 'Joined'),
          ],
        );
      })
      .join('');
  }

  /** The list, or the work of the one person that the address names. */
  async function open(): Promise<void> {
    asked += 1;
    const own = asked;
    const id = new URLSearchParams(location.search).get('of');
    const user = users.find((each) => each.id === id);
    find('users-list').hidden = Boolean(user);
    one.hidden = !user;
    if (!user) return;
    const work = (await (await read(workPath(user.id, page))).json()) as VolunteerWork[];
    if (own !== asked) return;
    const total = user.work.reduce((sum, { n }) => sum + n, 0);
    const pages = Math.max(1, Math.ceil(total / PAGE));
    find('user-name').textContent = usersFor([user], {})[0]?.name ?? '';
    find('user-rows').innerHTML = work
      .map((each) =>
        line(
          each.problem
            ? `<a href="/p/${escapeHtml(each.problem)}">${escapeHtml(each.title)}</a> <span class="dim">${escapeHtml(each.problem)}</span>`
            : escapeHtml(each.title),
          [
            cell(doneOf(each), 'Job'),
            cell(escapeHtml(each.model ?? AIS[each.company] ?? each.company), 'AI'),
            cell(outcomeOf(each), 'Outcome'),
            cell(dayOf(each.sent_at), 'Sent'),
          ],
        ),
      )
      .join('');
    find('user-page').textContent =
      total === 0 ? 'No answers yet' : `Page ${count(page)} of ${count(pages)}`;
    find<HTMLButtonElement>('user-before').disabled = page === 1;
    find<HTMLButtonElement>('user-after').disabled = page >= pages;
  }
  const go = (id: string, to = 1) => {
    keepInAddress({ of: id });
    page = to;
    open().catch(failUsers);
    scrollTo(0, 0);
  };

  form.addEventListener('input', draw);
  form.addEventListener('submit', (event) => event.preventDefault());
  // The fields are empty only after this event.
  form.addEventListener('reset', () => {
    isTurned = false;
    setTimeout(draw);
  });
  turn.addEventListener('click', () => {
    isTurned = !isTurned;
    draw();
  });
  find('users-head').addEventListener('click', ({ target }) => {
    const { by } = (target as HTMLElement).dataset;
    if (!by) return;
    isTurned = by === sortBy() && !isTurned;
    (form.elements.namedItem('by') as HTMLSelectElement).value = by === 'answers' ? '' : by;
    draw();
  });
  find('users-rows').addEventListener('click', ({ target }) => {
    const { user } = (target as HTMLElement).dataset;
    if (user) go(user);
  });
  find('user-back').addEventListener('click', () => go(''));
  const chosen = () => new URLSearchParams(location.search).get('of') ?? '';
  find('user-before').addEventListener('click', () => go(chosen(), page - 1));
  find('user-after').addEventListener('click', () => go(chosen(), page + 1));

  draw();
  await open();
  find('users-status').hidden = true;
  return users;
}

export function failUsers(error: unknown): void {
  console.error(error);
  find('users-status').hidden = false;
  find('users-status').textContent = 'The users could not be loaded. Reload the page.';
}
