import { RecordStore } from '@whatssettled/core/record-store';
import { buildDatabase } from './build.ts';

const [dataDir, output] = process.argv.slice(2);
if (dataDir === undefined || output === undefined) {
  console.error('Usage: pnpm build:db <data repository> <output.sqlite>');
  process.exit(1);
}

const dataset = await new RecordStore(dataDir).readAll();
await buildDatabase(dataset, output);
console.log(
  `Built ${output}: ${dataset.problems.length} problems, ${dataset.source_records.length} source records`,
);
