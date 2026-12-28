import type { RecordStore } from '@whatssettled/core/record-store';
import { describeMoney } from '../books.ts';
import { tellOwner } from '../limits.ts';
import { createAnthropicModel } from '../model.ts';
import type { Charge } from '../money.ts';
import type { ReferenceReader } from '../references.ts';
import { type PartState, partState } from './state.ts';
import { PartWriter } from './writer.ts';

export const PARTS_USAGE = `  pnpm explain parts run [--limit n] [--wait minutes]   writes a sentence for the parts of at most n more problems
  pnpm explain parts plan                          how many parts have none. Costs nothing
  pnpm explain parts status                        what was written, given up on and spent
  pnpm explain parts withdraw <statement>          takes a sentence off its page for good`;

interface Context {
  readonly store: RecordStore;
  readonly root: string;
  readonly reader: Pick<ReferenceReader, 'readSourceFile'>;
  readonly limit: number | null;
  readonly otherCharges: () => readonly Charge[];
  readonly keepGoing: (advance: () => Promise<boolean>) => Promise<void>;
}

function describeStatus(written: number, state: PartState): string {
  const spent = state.batches.reduce((sum, batch) => sum + (batch.settled?.usd ?? 0), 0);
  const active = state.items.reduce((sum, item) => sum + item.parts.length, 0);
  return [
    `Sentences on pages: ${written}. In progress: ${active}`,
    `Spent: $${spent.toFixed(3)}`,
    `Given up on: ${state.dropped.length}`,
    ...state.dropped.map((each) => `  ${each.statement_id}: ${each.reasons.join(' | ')}`),
  ].join('\n');
}

export async function partsCommand(
  command: string | undefined,
  subject: string | undefined,
  context: Context,
): Promise<void> {
  const { store, root, reader, limit, otherCharges, keepGoing } = context;
  const data = await store.readAll();
  const state = await partState.read(root);
  const status = () =>
    describeStatus(data.part_sentences.filter((row) => row.state === 'ai_checked').length, state);
  if (command === 'status') {
    console.log(status());
    return;
  }
  if (command === 'withdraw' && subject) {
    const row = data.part_sentences.find((each) => each.statement_id === subject);
    if (!row) throw new Error(`${subject} has no sentence`);
    row.state = 'withdrawn';
    await store.write('part_sentences', data.part_sentences);
    return;
  }
  if (command !== 'run' && command !== 'plan') throw new Error(`Usage:\n${PARTS_USAGE}`);
  const files = new Map<string, Promise<string | null>>();
  const writer = new PartWriter({
    data,
    state,
    // Read once, because the parts of one file are asked about several times.
    reader: {
      readSourceFile: (url, commit) => {
        const key = `${url} ${commit}`;
        const file = files.get(key) ?? reader.readSourceFile(url, commit);
        files.set(key, file);
        return file;
      },
    },
    otherCharges,
    model: createAnthropicModel(),
    log: console.log,
    ...(limit === null ? {} : { limit }),
    // Sentences first: writing one twice is better than losing one that was paid for.
    save: async () => {
      await store.write('part_sentences', data.part_sentences);
      await partState.write(root, state);
    },
  });
  if (command === 'plan') {
    const candidates = [...writer.candidates()];
    const parts = candidates.reduce((sum, [, list]) => sum + list.length, 0);
    console.log(`${parts} parts of ${candidates.length} problems have no sentence. The next:`);
    for (const [id, list] of candidates.slice(0, limit ?? 20)) {
      console.log(`${id}\t${list.length}\t${data.problems.find((row) => row.id === id)?.title}`);
    }
    return;
  }
  await keepGoing(() => writer.advance());
  console.log(status());
  console.log(await describeMoney(root));
  await tellOwner(writer.notices);
}
