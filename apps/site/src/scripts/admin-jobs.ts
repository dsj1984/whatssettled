import {
  JOBS,
  type JobCount,
  type JobsOverview,
  type Volunteer,
} from '@whatssettled/core/volunteers';
import { toDay } from '../admin/files.ts';
import { daysOf } from '../admin/jobs.ts';
import { AIS, KINDS, nameOf } from '../admin/users.ts';
import { count, escapeHtml } from '../explore/view.ts';
import { bar, cell, day, find, keepInAddress, line, read } from './admin-dom.ts';

const DAYS = 90;
const time = (at: number) =>
  new Date(at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

function drawKinds(kinds: readonly JobCount[]): void {
  const sum = (key: Exclude<keyof JobCount, 'kind'>) =>
    kinds.reduce((total, each) => total + each[key], 0);
  const all = {
    left: sum('left'),
    begun: sum('begun'),
    out: sum('out'),
    done: sum('done'),
    disputed: sum('disputed'),
  };
  find('jobs-summary').textContent =
    `${count(all.left)} jobs are left, ${count(all.out)} of them are being worked on now, and ${count(all.done)} are done.`;
  const row = (name: string, { left, begun, out, done, disputed }: Omit<JobCount, 'kind'>) =>
    line(name, [
      cell(`<b>${count(left)}</b>`, 'Left'),
      cell(count(out), 'Being worked on', out === 0),
      cell(count(begun), 'Need another answer', begun === 0),
      cell(count(done) + bar(done, done + left), 'Done'),
      cell(count(disputed), 'No agreement', disputed === 0),
    ]);
  find('jobs-kinds').innerHTML = kinds.map((each) => row(KINDS[each.kind], each)).join('');
  find('jobs-all').innerHTML = row('All', all);
}

function startParts(): void {
  const buttons = [...find('jobs-tabs').querySelectorAll('button')];
  const show = (part: string | undefined) => {
    const open = buttons.find(({ dataset }) => dataset.part === part) ?? buttons[0];
    for (const button of buttons) button.setAttribute('aria-pressed', String(button === open));
    for (const each of document.querySelectorAll<HTMLElement>('[data-jobs]')) {
      each.hidden = each.dataset.jobs !== open?.dataset.part;
    }
  };
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const part = button.dataset.part ?? '';
      keepInAddress({ jobs: part === 'queue' ? '' : part });
      show(part);
    });
  }
  show(new URLSearchParams(location.search).get('jobs') ?? undefined);
}

function drawOut({ out }: JobsOverview, users: readonly Volunteer[]): void {
  find('jobs-nobody').hidden = out.length > 0;
  find('jobs-at-work').hidden = out.length === 0;
  find('jobs-out').innerHTML = out
    .map(({ user, app, company, kind, n, until }) => {
      const one = users.find(({ id }) => id === user);
      return line(escapeHtml(one ? nameOf(one) : 'Unknown'), [
        cell(escapeHtml(app ?? `${AIS[company] ?? company}, by copy and paste`), 'App'),
        cell(KINDS[kind], 'Job'),
        cell(`<b>${count(n)}</b>`, 'Jobs'),
        cell(time(until), 'Held until'),
      ]);
    })
    .join('');
}

function startDays(overview: JobsOverview): void {
  const menu = find<HTMLSelectElement>('jobs-kind');
  menu.value = new URLSearchParams(location.search).get('kind') ?? '';
  if (menu.selectedIndex < 0) menu.value = '';
  const draw = () => {
    const days = daysOf(overview, menu.value).slice(0, DAYS);
    const most = Math.max(0, ...days.map(({ answers }) => answers));
    find('jobs-days').innerHTML = days
      .map(({ date, answers, done, left }) =>
        line(day(toDay(date)), [
          cell(`<b>${count(answers)}</b>${bar(answers, most)}`, 'Answers'),
          cell(count(done), 'Done', done === 0),
          cell(left === null ? '–' : count(left), 'Left', left === null),
        ]),
      )
      .join('');
  };
  menu.addEventListener('change', () => {
    keepInAddress({ kind: menu.value });
    draw();
  });
  draw();
}

async function open(users: Promise<Volunteer[]>): Promise<void> {
  const overview = (await (await read(JOBS)).json()) as JobsOverview;
  drawKinds(overview.kinds);
  startDays(overview);
  startParts();
  if (overview.synced_at) {
    find('jobs-dates').textContent = `List of jobs from ${time(overview.synced_at)}`;
  }
  // Without the names, the numbers are still of use.
  drawOut(overview, await users.catch(() => []));
  find('jobs-status').hidden = true;
  find('jobs-body').hidden = false;
}

/** The jobs for volunteers' agents. Asked from the portal each time, like the users. */
export function startJobs(users: Promise<Volunteer[]>): void {
  open(users).catch((error: unknown) => {
    console.error(error);
    find('jobs-status').textContent = 'The jobs could not be loaded. Reload the page.';
  });
}
