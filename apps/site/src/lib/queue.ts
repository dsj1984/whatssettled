import type { AgentJob } from '@whatssettled/core/at-work';
import type { JobKind } from '@whatssettled/core/jobs';
import { AREA_NAMES, type AreaSlug } from './area-names.ts';

// The drawing of the job queue on Progress: one dot for each job, in a ring for each priority.
// The first ring is in the middle. The browser draws it, because 10,000 dots make a heavy page.

/** A few jobs belong to no field. */
export type QueueArea = AreaSlug | 'any';
/** How many jobs of one priority each area has. */
export type Ring = Partial<Record<QueueArea, number>>;

/** /data/queue.json */
export interface QueueFile {
  /** The first is done first. */
  rings: Ring[];
  /** Every whole field, by ID. */
  fields: Record<string, { name: string; area: AreaSlug }>;
}

/** Its kind, problem, question and field, as in `AgentJob`. */
export type WaitingJob = [
  kind: JobKind,
  problem: string | null,
  question: string,
  field: string | null,
];
/** /data/queue-1.json and so on: the jobs behind the dots of one ring, in the order of the dots. */
export type RingJobs = Partial<Record<QueueArea, WaitingJob[]>>;

export const QUEUE_AREAS = [...Object.keys(AREA_NAMES), 'any'] as QueueArea[];
/** The width and height of the drawing. */
export const SIZE = 640;
const MIDDLE = SIZE / 2;
/** Between two rings. */
const GAP = 11;
/** So near a dot, a pointer means it. */
export const REACH = GAP + 3;
/** How much room a dot has in each ring. What goes first is larger. */
const ROOM = [3.4, 1.25, 0.95, 0.8];
/** Turns from one dot to the next, so that they lie evenly, as the seeds of a sunflower. */
const TURN = Math.PI * (3 - Math.sqrt(5));

export interface Dot {
  x: number;
  y: number;
  area: QueueArea;
}

export interface DrawnRing {
  dots: Dot[];
  /** How wide one dot is. */
  width: number;
  /** Where its number stands, on the line from the middle to the top. */
  mark: number;
}

const roomOf = (place: number) => ROOM[place] ?? 0.8;
export const sizeOf = (ring: Ring) => Object.values(ring).reduce((sum, n) => sum + n, 0);

/** Areas lie side by side in each ring, as in a pie. */
export function drawRings(rings: readonly Ring[]): DrawnRing[] {
  const room = rings.reduce((sum, ring, i) => sum + sizeOf(ring) * roomOf(i), 0);
  if (room === 0) return [];
  const unit = (MIDDLE - GAP * (rings.length - 1) - 3) ** 2 / room;
  let used = 0;
  let nth = 0;
  return rings.map((ring, i) => {
    const each = roomOf(i) * unit;
    const radius = (n: number) => Math.sqrt(used + n * each) + GAP * i;
    const count = sizeOf(ring);
    const places = Array.from({ length: count }, (_, n) => ({
      r: radius(n + 0.5),
      turn: (nth++ * TURN) % (2 * Math.PI),
    })).sort((a, b) => a.turn - b.turn);
    const areas = QUEUE_AREAS.flatMap((area) => Array<QueueArea>(ring[area] ?? 0).fill(area));
    const dots = places.map(({ r, turn }, n) => ({
      x: MIDDLE + r * Math.sin(turn),
      y: MIDDLE - r * Math.cos(turn),
      area: areas[n] ?? 'any',
    }));
    // The number of the first ring stands on its edge, where it hides no dots.
    const mark = MIDDLE - (i === 0 ? radius(count) + GAP / 2 : (radius(0) + radius(count)) / 2);
    used += count * each;
    return { dots, width: Math.sqrt(each) * 1.3, mark };
  });
}

/** All dots of one color, as one path of points with round ends. */
export const pathOf = (dots: readonly Dot[]): string =>
  dots.map(({ x, y }) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join('');

export interface Spot extends Dot {
  ring: number;
  /** Its place among the dots of its area in this ring, as in `RingJobs`. */
  nth: number;
}

/** The dot nearest to a point, if one is near. */
export function dotAt(rings: readonly DrawnRing[], x: number, y: number): Spot | null {
  let least = REACH;
  let nearest: { ring: number; at: number } | null = null;
  for (const [ring, { dots }] of rings.entries()) {
    for (const [at, dot] of dots.entries()) {
      const far = Math.hypot(dot.x - x, dot.y - y);
      if (far < least) {
        least = far;
        nearest = { ring, at };
      }
    }
  }
  const dots = rings[nearest?.ring ?? 0]?.dots ?? [];
  const dot = dots[nearest?.at ?? 0];
  if (!nearest || !dot) return null;
  const nth = nearest.at - dots.findIndex(({ area }) => area === dot.area);
  return { ...dot, ring: nearest.ring, nth };
}

/** What an agent does for a job in line. */
const TO_DO: Record<JobKind, string> = {
  claim: 'Check a proof for',
  year: 'Find the year of',
  news: 'Look for news on',
  explain: 'Explain',
  source: 'Look for a list of questions:',
  passage: 'Look for open questions in',
};
export const toDo = (kind: JobKind): string => TO_DO[kind];

/**
 * The ring that a kind of job usually is in. It follows from the kind alone: the real place of a
 * job would tell which ones are tests, because those have none.
 */
const usualRing = ({ kind }: AgentJob) => (kind === 'source' || kind === 'news' ? 0 : 1);

const hash = (text: string) => {
  let sum = 7;
  for (const letter of text) sum = (sum * 31 + (letter.codePointAt(0) ?? 0)) % 1_000_003;
  return sum;
};

/** So far apart, in the units of the drawing, that a finger hits only one. */
const APART = 46;
/** In a full place they may come as close as this, without covering each other. */
const CLOSE = 26;

/**
 * A dot for each job that an agent has, in the color of its area. The oldest takes its dot first,
 * so that a new job moves none. Where no dot of its color is free, a job takes any other, because
 * one without a dot would stand out.
 */
export function placesOf(
  jobs: readonly AgentJob[],
  rings: readonly DrawnRing[],
  areaOfJob: (job: AgentJob) => QueueArea,
): (Dot & { job: AgentJob })[] {
  const taken: (Dot & { job: AgentJob })[] = [];
  const freeIn = (dots: readonly Dot[], start: number, apart: number) => {
    const at = start % Math.max(1, dots.length);
    return [...dots.slice(at), ...dots.slice(0, at)].find(({ x, y }) =>
      taken.every((other) => Math.hypot(other.x - x, other.y - y) >= apart),
    );
  };
  for (const job of jobs.toReversed()) {
    const area = areaOfJob(job);
    const start = hash(job.kind + job.question);
    const from = usualRing(job);
    const all = [...rings.slice(from), ...rings.slice(0, from)].map(({ dots }) => dots);
    const [own = [], ...others] = all.map((dots) => dots.filter((dot) => dot.area === area));
    const dot =
      freeIn(own, start, APART) ??
      freeIn(own, start, CLOSE) ??
      freeIn(others.flat(), start, APART) ??
      freeIn(all.flat(), start, APART) ??
      freeIn(all.flat(), start, 0);
    if (dot) taken.push({ ...dot, area, job });
  }
  return taken;
}
