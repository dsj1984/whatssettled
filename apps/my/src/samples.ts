import { type Job, samplesFileSchema } from '@whatssettled/core/jobs';
import type { RemoteDesk } from './desk/desk.ts';
import type { Known, Sample } from './desk/samples.ts';

// Picks jobs with a known answer, by chance, so that nobody can tell from outside which jobs are
// tests. The years come from the site. Left to Solve says how people judged a proof.

const MONTH = 30 * 86_400_000;
const DAY = 86_400_000;
/** Nobody gets the same test twice, so new ones come when somebody has fewer than this left. */
const FEW = 100;
/** But not more often, because it reads a long list from Left to Solve. */
const SOONEST = DAY / 4;
/** Of the proofs, as many that answer their question as ones that do not. */
const PROOFS = 150;
/** Not all, so that a year on a page of ours does not give a test away. */
const YEARS_SHARE = 0.7;

function shuffled<T>(all: readonly T[], random: () => number): T[] {
  return all
    .map((value) => ({ value, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ value }) => value);
}

const VERDICTS: Readonly<Record<string, 'full' | 'no'>> = { open: 'full', misstated: 'no' };
/** What a row of the list starts with. */
const ROW = '{"problem_id":';

/**
 * How people judged the statements of the proofs that Left to Solve accepted. Its list has over
 * 100,000 rows in one answer, so it is read as it arrives and never held as a whole.
 */
export async function readVerdicts(
  body: ReadableStream<Uint8Array>,
): Promise<Map<string, 'full' | 'no'>> {
  const verdicts = new Map<string, 'full' | 'no'>();
  /** Entries with proofs that were judged in two ways teach nothing. */
  const unclear = new Set<string>();
  const read = (row: string) => {
    const id = /^\{"problem_id":"([^"]+)"/.exec(row)?.[1];
    const outcome = /"outcome":"(\w+)"[^{}]*\}/.exec(row.slice(-200))?.[1];
    if (!id || !outcome || outcome === 'step') return;
    const verdict = VERDICTS[outcome];
    if (!verdict || (verdicts.get(id) ?? verdict) !== verdict) unclear.add(id);
    else verdicts.set(id, verdict);
  };
  const decoder = new TextDecoder();
  let rest = '';
  const reader = body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    rest += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const rows = rest.split(ROW);
    rest = done ? '' : ROW + (rows.pop() ?? '');
    // What comes before the first row is the head of the list, or nothing.
    for (const row of rows.slice(1)) read(ROW + row);
    if (done) break;
  }
  for (const id of unclear) verdicts.delete(id);
  return verdicts;
}

export interface SampleSources {
  fetch: typeof fetch;
  samplesUrl: string;
  /** Left to Solve, or its stand-in in tests. */
  statements: string;
  random?: () => number;
}

async function pick(
  { fetch, samplesUrl, statements, random = Math.random }: SampleSources,
  used: ReadonlySet<string>,
) {
  const ask = async (url: string) => {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(120_000),
      headers: { 'User-Agent': 'WhatsSettled/1.0 (+https://whatssettled.com/about)' },
    });
    if (!response.ok || !response.body) throw new Error(`${url} answered ${response.status}`);
    return response;
  };
  const all = samplesFileSchema.parse(await (await ask(samplesUrl)).json());
  const years = all.years.filter(({ job }) => !used.has(job.id));
  const proofs = all.proofs.filter(({ id }) => !used.has(id));
  const samples: Sample[] = shuffled(years, random)
    // The used ones stay, so all together never pass the share.
    .slice(
      0,
      Math.max(0, Math.ceil(YEARS_SHARE * all.years.length) - all.years.length + years.length),
    )
    .map(({ job, year }) => ({ job, known: { year } }));
  let isWhole = true;
  try {
    const { body } = await ask(`${statements}/api/solved`);
    const verdicts = await readVerdicts(body as ReadableStream<Uint8Array>);
    const verdictOf = (job: Job) => (job.kind === 'claim' ? verdicts.get(job.entry) : undefined);
    for (const verdict of ['full', 'no'] as const) {
      const known: Known = { verdict };
      const fitting = shuffled(proofs, random).filter((job) => verdictOf(job) === verdict);
      samples.push(...fitting.slice(0, PROOFS).map((job) => ({ job, known })));
    }
  } catch (error) {
    isWhole = false;
    console.error(`Test proofs: ${error instanceof Error ? error.message : 'unknown'}`);
  }
  return { samples: shuffled(samples, random), isWhole };
}

/** New test jobs once a month, or when somebody runs low. Tried again the next day when a source did not answer. */
export async function refreshSamples(desk: RemoteDesk, sources: SampleSources, now: number) {
  const last = await desk.samplesAt();
  if (last !== null && now - last < MONTH) {
    if (now - last < SOONEST || ((await desk.samplesLeft(now)) ?? FEW) >= FEW) return;
  }
  const { samples, isWhole } = await pick(sources, new Set(await desk.usedSamples()));
  await desk.setSamples(samples, isWhole ? now : now - MONTH + DAY);
  console.log(`Test jobs: ${samples.length}`);
}
