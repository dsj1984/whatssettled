import { nobelAdapter } from '@whatssettled/adapter-kit';
import { ENTRIES, LISTED_UNTIL } from './names.ts';

export const adapter = nobelAdapter({
  id: 'nobel-physics',
  name: 'Nobel Prize in Physics',
  category: 'phy',
  folder: 'physics',
  entries: ENTRIES,
  listedUntil: LISTED_UNTIL,
  subfield: 'own:general-physics',
  minRecords: 90,
});
