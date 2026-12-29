import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import {
  type VolunteerAnswersFile,
  volunteerAnswersFileSchema,
} from '@whatssettled/core/volunteer-answers';

// Saves what volunteers' agents agreed on, for the build. The portal is a site of its own, so when
// it does not answer, the build uses what the last build published.

const PORTAL = 'https://my.whatssettled.com/results.json';
const LAST = 'https://whatssettled.com/data/volunteers.json';

/** Fewer than this can come and go. From here on, losing half looks like a fault. */
const MANY = 20;

type Read = (url: string) => Promise<VolunteerAnswersFile | null>;

const readOnline: Read = async (url) => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`it answered ${response.status}`);
    return volunteerAnswersFileSchema.parse(await response.json());
  } catch (error) {
    const why = error instanceof Error ? (error.message.split('\n')[0] ?? '') : 'unknown';
    console.warn(`::warning::${url} could not be read: ${why}`);
    return null;
  }
};

export async function volunteerAnswers(read: Read = readOnline): Promise<VolunteerAnswersFile> {
  const [now, last] = [await read(PORTAL), await read(LAST)];
  if (!now) return last ?? { license: 'CC BY 4.0', results: [] };
  const before = last?.results.length ?? 0;
  if (last && before >= MANY && now.results.length < before / 2) {
    console.warn(`::warning::The portal has ${now.results.length} answers and had ${before}`);
    return last;
  }
  return now;
}

if (import.meta.main) {
  const [file] = process.argv.slice(2);
  if (!file) {
    console.error('Usage: node scripts/fetch-volunteers.ts <file>');
    process.exit(1);
  }
  const answers = await volunteerAnswers();
  await mkdir(dirname(resolve(file)), { recursive: true });
  await writeFile(resolve(file), JSON.stringify(answers));
  console.log(`Volunteers agreed on ${answers.results.length} answers`);
}
