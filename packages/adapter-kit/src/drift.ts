/**
 * Notices when a source changes the form of its data. A shape counts, for each
 * path such as `status.state`, how often each type was seen there.
 */
export interface Shape {
  /** How many values were looked at. */
  readonly samples: number;
  readonly paths: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

export interface Drift {
  /** Worth logging. Nothing stops. */
  readonly added: readonly string[];
  /** Holds the run. */
  readonly breaking: readonly string[];
}

/** A field seen less often than this can be absent by chance. */
const COMMON_SHARE = 0.02;
const COMMON_COUNT = 20;

function typeOf(value: unknown): string {
  if (value === null) return 'null';
  return Array.isArray(value) ? 'array' : typeof value;
}

export function shapeOfValues(values: Iterable<unknown>): Shape {
  const paths = new Map<string, Map<string, number>>();
  let samples = 0;

  const visit = (path: string, value: unknown) => {
    const type = typeOf(value);
    const types = paths.get(path) ?? new Map<string, number>();
    paths.set(path, types.set(type, (types.get(type) ?? 0) + 1));
    if (Array.isArray(value)) {
      for (const inner of value) visit(`${path}[]`, inner);
    } else if (value !== null && typeof value === 'object') {
      for (const [key, inner] of Object.entries(value)) {
        visit(path === '' ? key : `${path}.${key}`, inner);
      }
    }
  };

  for (const value of values) {
    samples += 1;
    visit('', value);
  }
  return {
    samples,
    paths: Object.fromEntries([...paths].map(([path, types]) => [path, Object.fromEntries(types)])),
  };
}

export function compareShapes(before: Shape, now: Shape): Drift {
  const added: string[] = [];
  const breaking: string[] = [];

  for (const [path, types] of Object.entries(now.paths)) {
    const known = before.paths[path];
    if (!known) {
      added.push(path);
      continue;
    }
    for (const type of Object.keys(types)) {
      if (known[type] !== undefined) continue;
      if (type === 'null') added.push(`${path} can now be null`);
      else if (Object.keys(known).every((each) => each === 'null')) added.push(`${path}: ${type}`);
      else breaking.push(`${path} was ${Object.keys(known).join(' or ')} and is now also ${type}`);
    }
  }
  for (const [path, types] of Object.entries(before.paths)) {
    if (now.paths[path]) continue;
    const seen = Object.values(types).reduce((sum, count) => sum + count, 0);
    const common = seen >= COMMON_COUNT || seen === before.samples;
    if (common && seen >= before.samples * COMMON_SHARE) breaking.push(`${path} is missing`);
  }
  return { added, breaking };
}
