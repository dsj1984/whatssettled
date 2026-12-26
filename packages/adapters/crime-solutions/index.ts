import { defineRatingAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * What works against crime, as CrimeSolutions of the US National Institute of Justice rates it.
 * "Promising" often rests on one study. A harmful effect says that it does not work.
 */
export const adapter = defineRatingAdapter({
  manifest,
  parserVersion: '1',
  keyPrefix: 'crime-program',
  subfield: 'own:crime',
  ratings: {
    Effective: 'confirmed',
    Promising: 'candidate',
    Ineffective: 'not_replicated',
    'Negative Effects': 'not_replicated',
  },
  guards: { minRecords: 1050, maxChangePct: 10, maxGonePct: 5 },
});
