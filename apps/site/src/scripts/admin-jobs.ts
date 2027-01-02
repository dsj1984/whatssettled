import type { JobKind } from '@whatssettled/core/jobs';
import {
  type AiWork,
  JOBS,
  type JobCount,
  type JobSettings,
  type JobsOverview,
  SETTINGS,
} from '@whatssettled/core/volunteers';
import { toDay } from '../admin/files.ts';
import {
  APPS,
  getsOf,
  nowOf,
  PARTS_OF,
  type Part,
  readyOf,
  WHY,
  withOrder,
  withPart,
  withSwitch,
} from '../admin/job-settings.ts';
import { daysOf } from '../admin/jobs.ts';
import { KINDS } from '../admin/users.ts';
import { count } from '../explore/view.ts';
import { startBurndown } from './admin-burndown.ts';
import { bar, cell, day, find, keepInAddress, line, read } from './admin-dom.ts';

const DAYS = 90;
const time = (at: number) =>
  new Date(at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
const some = (n: number, label: string) => cell(n === 0 ? '–' : count(n), label, n === 0);

/** What the portal said last. */
let settings: JobSettings;
/** The AI whose choices are open. */
let changing = '';

const ORDER = [
  ['first', 'First'],
  ['', 'Normal'],
  ['last', 'Last'],
] as const;

function drawKinds(kinds: readonly JobCount[]): void {
  const sum = (of: (one: JobCount) => number) => kinds.reduce((total, each) => total + of(each), 0);
  const all = {
    left: sum(({ left }) => left),
    waits: {
      first: sum(({ waits }) => waits.first),
      ai: sum(({ waits }) => waits.ai),
      person: sum(({ waits }) => waits.person),
    },
    done: sum(({ done }) => done),
  };
  find('jobs-summary').textContent =
    `${count(all.left)} jobs are left. ${count(all.waits.ai + all.waits.person)} of them have an answer and wait for a check.`;
  const disputed = sum((each) => each.disputed);
  find('jobs-disputed').textContent =
    disputed > 0 ? `${count(disputed)} more stopped because the answers do not agree.` : '';
  const numbers = ({ waits, done, left }: Pick<JobCount, 'waits' | 'done' | 'left'>) => [
    some(waits.first, 'First answer'),
    some(waits.ai, 'Another AI'),
    some(waits.person, 'Another person'),
    cell(count(done) + bar(done, done + left), 'Done'),
  ];
  find('jobs-kinds').innerHTML = kinds
    .map((each) => {
      const { kind } = each;
      const name = KINDS[kind];
      const options = ORDER.map(
        ([value, text]) =>
          `<option value="${value}"${(settings.order[kind] ?? '') === value ? ' selected' : ''}>${text}</option>`,
      ).join('');
      return line(name, [
        ...numbers(each),
        cell(
          `<select data-order="${kind}" aria-label="Order of ${name.toLowerCase()}" autocomplete="off">${options}</select>`,
          'Order',
        ),
        cell(
          `<input type="checkbox" role="switch" class="switch" data-on="${kind}" aria-label="Hand out ${name.toLowerCase()}" autocomplete="off"${settings.off.includes(kind) ? '' : ' checked'}>`,
          'On',
        ),
      ]);
    })
    .join('');
  find('jobs-all').innerHTML = line('All', [...numbers(all), '<td role="cell" colspan="2"></td>']);
}

function choices(company: string): string {
  const withheld = settings.withheld[company];
  const row = (part: Part, name: string) =>
    `<fieldset><legend>${name}</legend>${PARTS_OF[part]
      .map(
        (kind) =>
          `<label><input type="checkbox" data-part="${part}" data-kind="${kind}" autocomplete="off"${withheld?.[part].includes(kind) ? '' : ' checked'}> ${KINDS[kind]}</label>`,
      )
      .join('')}</fieldset>`;
  const why = withheld?.checks.length ? WHY[company] : undefined;
  return `<tr role="row" class="choices"><td role="cell" colspan="6"><div>${row('answers', 'Answers')}${row('checks', 'Checks')}${why ? `<p class="fine dim">${why}</p>` : ''}</div></td></tr>`;
}

function drawAis(ais: readonly AiWork[]): void {
  find('jobs-ais').innerHTML = ais
    .map((each) => {
      const { company, answers, last_at } = each;
      const name = APPS[company] ?? company;
      const now = nowOf(each);
      const isOpen = company === changing;
      return (
        line(name, [
          cell(now || (last_at ? `Last answer ${time(last_at)}` : '–'), 'Now', !now),
          some(answers, 'Last 24 hours'),
          cell(readyOf(each) || '–', 'Ready for yours', !readyOf(each)),
          cell(getsOf(settings, company), 'Gets'),
          cell(
            `<button type="button" class="as-link" data-change="${company}" aria-expanded="${isOpen}" aria-label="${isOpen ? 'Close' : 'Change'} what ${name} gets">${isOpen ? 'Close' : 'Change'}</button>`,
            '',
          ),
        ]) + (isOpen ? choices(company) : '')
      );
    })
    .join('');
}

function startSettings(overview: JobsOverview): void {
  let { kinds, ais } = overview;
  settings = overview.settings;
  const draw = () => {
    drawKinds(kinds);
    drawAis(ais);
  };
  /** Draws from what was really saved, and keeps the focus where it was. */
  const again = (focus: string) => {
    draw();
    find('jobs-body').querySelector<HTMLElement>(focus)?.focus();
  };
  const says = find('jobs-saved');
  async function save(next: JobSettings, focus: string): Promise<void> {
    says.textContent = 'Saving…';
    find('jobs-body').inert = true;
    try {
      const answer = await fetch(SETTINGS, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      if (!answer.ok) throw new Error(`${SETTINGS}: ${answer.status}`);
      settings = (await answer.json()) as JobSettings;
      says.textContent = 'Saved.';
      // What is ready for each AI depends on it.
      ({ kinds, ais } = (await (await read(JOBS)).json()) as JobsOverview);
    } catch (error) {
      console.error(error);
      if (says.textContent !== 'Saved.') {
        says.textContent = 'This was not saved. Reload the page and try again.';
      }
    }
    find('jobs-body').inert = false;
    again(focus);
  }
  find('jobs-body').addEventListener('change', ({ target }) => {
    if (target instanceof HTMLSelectElement && target.dataset.order) {
      const kind = target.dataset.order as JobKind;
      save(withOrder(settings, kind, target.value), `[data-order="${kind}"]`);
    }
    if (!(target instanceof HTMLInputElement)) return;
    const { on, part, kind } = target.dataset;
    if (on) save(withSwitch(settings, on as JobKind, target.checked), `[data-on="${on}"]`);
    if (part && kind) {
      save(
        withPart(settings, changing, part as Part, kind as JobKind, target.checked),
        `[data-part="${part}"][data-kind="${kind}"]`,
      );
    }
  });
  find('jobs-ais').addEventListener('click', ({ target }) => {
    const company = target instanceof HTMLElement ? target.dataset.change : undefined;
    if (!company) return;
    changing = company === changing ? '' : company;
    again(`[data-change="${company}"]`);
  });
  draw();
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

function startDays(overview: JobsOverview): void {
  const menu = find<HTMLSelectElement>('jobs-kind');
  menu.value = new URLSearchParams(location.search).get('kind') ?? '';
  if (menu.selectedIndex < 0) menu.value = '';
  const drawCharts = startBurndown(overview);
  const draw = () => {
    drawCharts(menu.value);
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

async function open(): Promise<void> {
  const overview = (await (await read(JOBS)).json()) as JobsOverview;
  startSettings(overview);
  startDays(overview);
  startParts();
  if (overview.synced_at) {
    find('jobs-dates').textContent = `List of jobs from ${time(overview.synced_at)}`;
  }
  find('jobs-status').hidden = true;
  find('jobs-body').hidden = false;
}

/** The jobs for volunteers' agents. Asked from the portal each time, like the users. */
export function startJobs(): void {
  open().catch((error: unknown) => {
    console.error(error);
    find('jobs-status').textContent = 'The jobs could not be loaded. Reload the page.';
  });
}
