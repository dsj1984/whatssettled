import type { AreaSlug } from '../lib/area-names.ts';

// One line drawing for each area. global.css uses them as masks, so the color of the
// area fills them. Decoration only: nothing on a page is said by a pattern alone.

const SIZE = 400;
const MIDDLE = SIZE / 2;
const n = (value: number) => String(Math.round(value * 10) / 10);
const circle = (x: number, y: number, r: number) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`;

/** The whole numbers in a spiral, with the primes larger. Its diagonals are the ones Ulam saw. */
function spiral(): string {
  const STEP = 13;
  const isPrime = (value: number) => {
    for (let i = 2; i * i <= value; i++) if (value % i === 0) return false;
    return value > 1;
  };
  const dots = { small: '', large: '' };
  let [x, y, dx, dy] = [0, 0, 1, 0];
  let [side, along, turns] = [1, 0, 0];
  for (let value = 1; value <= 841; value++) {
    dots[isPrime(value) ? 'large' : 'small'] += `M${MIDDLE + x * STEP} ${MIDDLE + y * STEP}h0`;
    x += dx;
    y += dy;
    along += 1;
    if (along < side) continue;
    [along, dx, dy] = [0, dy, -dx];
    turns += 1;
    if (turns % 2 === 0) side += 1;
  }
  return `<g fill="none" stroke="#000" stroke-linecap="round"><path stroke-width="2.2" d="${dots.small}"/><path stroke-width="8.4" d="${dots.large}"/></g>`;
}

/** Orbits around one star, seen at an angle. */
function orbits(): string {
  const TILT = -24;
  const RINGS = 9;
  const radius = (ring: number) => ({ x: 40 + ring * 18, y: 16 + ring * 7.6 });
  const planets = [
    [2, 30],
    [4, 200],
    [6, 310],
    [8, 120],
  ] as const;
  const rings = Array.from({ length: RINGS }, (_, i) => {
    const { x, y } = radius(i);
    return `<ellipse cx="${MIDDLE}" cy="${MIDDLE}" rx="${n(x)}" ry="${n(y)}"/>`;
  });
  const bodies = planets.map(([ring, degrees], i) => {
    const { x, y } = radius(ring);
    const angle = (degrees * Math.PI) / 180;
    return circle(MIDDLE + x * Math.cos(angle), MIDDLE + y * Math.sin(angle), 5 + i * 1.6);
  });
  return `<g transform="rotate(${TILT} ${MIDDLE} ${MIDDLE})"><g fill="none" stroke="#000" stroke-width="1.6">${rings.join('')}</g>${circle(MIDDLE, MIDDLE, 13)}${bodies.join('')}</g>`;
}

/** Two strands that wind around each other. */
function strands(): string {
  const WIDTH = 80;
  const at = (y: number) => WIDTH * Math.sin((y / SIZE) * 3 * Math.PI);
  const ys = Array.from({ length: 41 }, (_, i) => i * 10);
  const strand = (side: 1 | -1) =>
    ys.map((y, i) => `${i ? 'L' : 'M'}${n(MIDDLE + side * at(y))} ${y}`).join('');
  const rungs = ys.filter((y) => y % 20 === 10).map((y) => [MIDDLE - at(y), MIDDLE + at(y), y]);
  const lines = rungs.map(([a = 0, b = 0, y = 0]) => `M${n(a)} ${y}H${n(b)}`).join('');
  const ends = rungs.map(([a = 0, b = 0, y = 0]) => circle(a, y, 5.5) + circle(b, y, 5.5));
  return `<g transform="rotate(38 ${MIDDLE} ${MIDDLE})"><path fill="none" stroke="#000" stroke-width="1.8" d="${strand(1)}${strand(-1)}${lines}"/>${ends.join('')}</g>`;
}

/** People and their ties: every point is joined to those nearest to it. */
function ties(): string {
  let seed = 7;
  // The same picture each time, so that the committed file can be checked.
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const points = Array.from({ length: 46 }, () => ({
    x: 20 + random() * 360,
    y: 20 + random() * 360,
    r: 2.5 + random() * random() * 11,
  }));
  const joined = new Set<string>();
  points.forEach((point, i) => {
    points
      .map((other, j) => ({ j, away: Math.hypot(point.x - other.x, point.y - other.y) }))
      .sort((a, b) => a.away - b.away)
      .slice(1, 4)
      .forEach(({ j }) => {
        joined.add([i, j].sort((a, b) => a - b).join());
      });
  });
  const lines = [...joined].map((pair) => {
    const [a, b] = pair.split(',').map((i) => points[Number(i)]);
    return a && b ? `M${n(a.x)} ${n(a.y)}L${n(b.x)} ${n(b.y)}` : '';
  });
  return `<path fill="none" stroke="#000" stroke-width="1.3" d="${lines.join('')}"/>${points.map(({ x, y, r }) => circle(x, y, r)).join('')}`;
}

const DRAWINGS: Record<AreaSlug, () => string> = {
  math: spiral,
  physical: orbits,
  life: strands,
  society: ties,
};

/** The files in src/styles/patterns/, by name. */
export function drawPatterns(): Map<string, string> {
  return new Map(
    Object.entries(DRAWINGS).map(([area, draw]) => [
      `${area}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}">${draw()}</svg>\n`,
    ]),
  );
}
