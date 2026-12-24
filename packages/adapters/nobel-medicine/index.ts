import { nobelAdapter } from '@whatssettled/adapter-kit';
import { ENTRIES, LISTED_UNTIL } from './names.ts';

export const adapter = nobelAdapter({
  id: 'nobel-medicine',
  name: 'Nobel Prize in Physiology or Medicine',
  category: 'med',
  folder: 'medicine',
  entries: ENTRIES,
  listedUntil: LISTED_UNTIL,
  subfield: '2704',
  minRecords: 85,
});
