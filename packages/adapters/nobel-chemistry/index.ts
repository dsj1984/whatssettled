import { nobelAdapter } from '@whatssettled/adapter-kit';
import { ENTRIES, LISTED_UNTIL } from './names.ts';

export const adapter = nobelAdapter({
  id: 'nobel-chemistry',
  name: 'Nobel Prize in Chemistry',
  category: 'che',
  folder: 'chemistry',
  entries: ENTRIES,
  listedUntil: LISTED_UNTIL,
  subfield: '1606',
  minRecords: 45,
});
