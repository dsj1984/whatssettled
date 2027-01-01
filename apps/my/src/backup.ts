import { COPIED, type CopiedTable } from './desk/copies.ts';
import type { RemoteDesk } from './desk/desk.ts';
import type { Row } from './desk/store.ts';

// A copy of the desk for each day, in a private bucket, so that volunteers' work outlives a fault
// of ours or the loss of the object that holds it. The runbook credentials-and-backups.md says how
// to put one back.

/** The part of an R2 bucket that is used here. */
export interface Bucket {
  put: (key: string, value: string) => Promise<unknown>;
  get: (key: string) => Promise<{ text: () => Promise<string> } | null>;
  list: (ask: { cursor?: string }) => Promise<{
    objects: { key: string }[];
    truncated: boolean;
    cursor?: string;
  }>;
  delete: (keys: string[]) => Promise<void>;
}

const DAY = 86_400_000;
/** The privacy policy promises that backups are gone after 30 days. */
const KEPT_DAYS = 28;

const dateOf = (time: number) => new Date(time).toISOString().slice(0, 10);
const doneKey = (date: string) => `${date}/done.json`;
export type Done = Record<CopiedTable, { rows: number; files: number }>;
export const fileKey = (date: string, table: CopiedTable, file: number) =>
  `${date}/${table}-${file}.json`;

/** Makes the copy of today if there is none yet. The list of files goes last: it says that all are there. */
export async function backUp(desk: RemoteDesk, bucket: Bucket, now: number): Promise<boolean> {
  const date = dateOf(now);
  if (await bucket.get(doneKey(date))) return false;
  const done = {} as Done;
  for (const table of COPIED) {
    let [rows, files] = [0, 0];
    let after: number | null = 0;
    while (after !== null) {
      const page = await desk.copyPage(table, after);
      await bucket.put(fileKey(date, table, files), JSON.stringify(page.rows));
      rows += page.rows.length;
      files += 1;
      after = page.next;
    }
    done[table] = { rows, files };
  }
  await bucket.put(doneKey(date), JSON.stringify(done));
  await desk.noteBackup(now);

  const oldest = dateOf(now - KEPT_DAYS * DAY);
  let cursor: string | undefined;
  const old: string[] = [];
  do {
    const list = await bucket.list(cursor ? { cursor } : {});
    old.push(...list.objects.map(({ key }) => key).filter((key) => key.slice(0, 10) < oldest));
    cursor = list.truncated ? list.cursor : undefined;
  } while (cursor);
  for (let at = 0; at < old.length; at += 1000) await bucket.delete(old.slice(at, at + 1000));
  return true;
}

/** Fills an empty desk from the copy of a day. Throws, and can be tried again, if a part is missing. */
export async function restore(
  desk: Pick<RemoteDesk, 'putBack'>,
  bucket: Pick<Bucket, 'get'>,
  date: string,
): Promise<Done> {
  const read = async <T>(key: string): Promise<T> => {
    const file = await bucket.get(key);
    if (!file) throw new Error(`The backup has no ${key}`);
    return JSON.parse(await file.text()) as T;
  };
  const done = await read<Done>(doneKey(date));
  for (const table of COPIED) {
    const { rows, files } = done[table];
    const parts = await Promise.all(
      Array.from({ length: files }, (_, file) => read<Row[]>(fileKey(date, table, file))),
    );
    const found = parts.reduce((sum, part) => sum + part.length, 0);
    if (found !== rows) throw new Error(`The backup has ${found} of ${rows} rows of ${table}`);
    // People in one step, because the desk takes nothing more once it has some.
    for (const part of table === 'users' ? [parts.flat()] : parts) await desk.putBack(table, part);
  }
  return done;
}
