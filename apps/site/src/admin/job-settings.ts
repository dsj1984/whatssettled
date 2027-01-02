import { JOB_KINDS, type JobKind } from '@whatssettled/core/jobs';
import { type AiWork, CHECKED_KINDS, type JobSettings } from '@whatssettled/core/volunteers';
import { count } from '../explore/view.ts';
import { KINDS } from './users.ts';

/** The app that volunteers run, by its company. */
export const APPS: Record<string, string> = {
  openai: 'Codex',
  anthropic: 'Claude',
  meta: 'Muse',
  xai: 'Grok',
  google: 'Gemini',
  other: 'Other AIs',
};

/** Why it does not get everything, until somebody changes that. */
export const WHY: Record<string, string> = {
  google: 'It passed 10 of the first 11 explanations it checked, where others passed about half.',
  meta: 'It passed all of 42 explanations of which Codex refused 15.',
  xai: 'We have not seen yet how strict it checks.',
};

export type Part = 'answers' | 'checks';
export const PARTS_OF: Record<Part, readonly JobKind[]> = {
  answers: JOB_KINDS,
  checks: CHECKED_KINDS,
};

const list = new Intl.ListFormat('en');
const lower = (kinds: readonly JobKind[]) =>
  list.format(kinds.map((kind) => KINDS[kind].toLowerCase()));

/** Such as "No checks". */
export function getsOf({ withheld }: JobSettings, company: string): string {
  const { answers = [], checks = [] } = withheld[company] ?? {};
  if (answers.length === JOB_KINDS.length && checks.length === CHECKED_KINDS.length) {
    return 'Nothing';
  }
  const parts = [
    answers.length > 0 && `no ${lower(answers)}`,
    checks.length === CHECKED_KINDS.length
      ? 'no checks'
      : checks.length > 0 && `no checks of ${lower(checks)}`,
  ].filter((part) => part !== false);
  const text = parts.join('; ');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Everything';
}

/** The settings with one kind of work given to a company, or held back from it. */
export function withPart(
  settings: JobSettings,
  company: string,
  part: Part,
  kind: JobKind,
  gets: boolean,
): JobSettings {
  const before = settings.withheld[company] ?? { answers: [], checks: [] };
  const others = before[part].filter((each) => each !== kind);
  const after = { ...before, [part]: gets ? others : [...others, kind] };
  return { ...settings, withheld: { ...settings.withheld, [company]: after } };
}

export function withSwitch(settings: JobSettings, kind: JobKind, isOn: boolean): JobSettings {
  const others = settings.off.filter((each) => each !== kind);
  return { ...settings, off: isOn ? others : [...others, kind] };
}

export function withOrder(settings: JobSettings, kind: JobKind, place: string): JobSettings {
  const { [kind]: _, ...order } = settings.order;
  return {
    ...settings,
    order: place === 'first' || place === 'last' ? { ...order, [kind]: place } : order,
  };
}

/** Such as "Checks: 6 sources. Answers: 2 news". */
export function nowOf({ now }: AiWork): string {
  const part = (name: string, isCheck: boolean) => {
    const jobs = now.filter(({ is_check }) => is_check === isCheck);
    const text = list.format(
      jobs.map(({ kind, n }) => {
        const name = lower([kind]);
        return `${count(n)} ${n === 1 && kind !== 'news' ? name.replace(/s$/, '') : name}`;
      }),
    );
    return jobs.length > 0 ? [`${name} ${text}`] : [];
  };
  return [...part('Checking', true), ...part('Answering', false)].join('. ');
}

export function readyOf({ ready: { first, checks } }: AiWork): string {
  return [
    checks > 0 && `${count(checks)} ${checks === 1 ? 'check' : 'checks'}`,
    first > 0 && `${count(first)} first ${first === 1 ? 'answer' : 'answers'}`,
  ]
    .filter(Boolean)
    .join(', ');
}
