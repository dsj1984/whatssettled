import { defineAdapter, listedFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { FAULTS, manifest } from './manifest.ts';

const faultSchema = z.strictObject({
  id: z.int().positive(),
  name: z.string().min(1),
  /** States, the one that has most of the fault first. */
  places: z.array(z.string().min(1)).min(1),
  class: z.string(),
  age: z
    .enum([
      'historic',
      'latest Quaternary',
      'late Quaternary',
      'middle and late Quaternary',
      'undifferentiated Quaternary',
    ])
    .nullable(),
  sense: z.string().nullable(),
});
const listSchema = z.strictObject({ faults: z.array(faultSchema) });
const fieldsSchema = z.object({
  class: z.string(),
  places: z.array(z.string()),
  age: faultSchema.shape.age,
  sense: z.string().nullable(),
  /** Whether another fault of the same state has the same name. */
  namesake: z.boolean(),
});

/** Whether the survey holds that the crust moved here during the ice ages or since. */
const CLASSES = {
  A: 'confirmed',
  // The evidence is weak, or the fault may be too shallow for a strong earthquake.
  B: 'stated_open',
} as const;

/** What the survey means by the age of the latest movement that it knows of. */
const AGES = {
  historic: 'In the past 150 years',
  'latest Quaternary': 'In the past 15,000 years',
  'late Quaternary': 'In the past 130,000 years',
  'middle and late Quaternary': 'In the past 750,000 years',
  'undifferentiated Quaternary': 'In the past 1.6 million years',
} as const;

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body)).faults;
const keyOf = ({ name, places }: { name: string; places: readonly string[] }) =>
  `${name}, ${[...places].sort().join(', ')}`;

const FEATURE =
  /\b(?:faults?|zone|system|grabens?|thrust|megathrust|scarps?|\w+cline|lineament|structures?|volcano|seamount)\b/i;
const MANY = /\b(?:faults|grabens|scarps|structures|thrusts)\b(?! (?:zone|system))/i;

/** "Faults near Garcia" is "the faults near Garcia" within a sentence. */
function inSentence(name: string): string {
  if (/ (?:Volcano|Seamount)$/.test(name)) return name;
  const plain = name.replace(/^(Faults?|Graben|Secondary)(?= [a-z])/, (word) => word.toLowerCase());
  return `the ${plain}${FEATURE.test(name) ? '' : ' fault'}`;
}

/**
 * Faults and folds of the United States that have a name, with the best class that any of their
 * sections has. Those the survey calls "unnamed" are left out, because nobody could look for them.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const faults = listOf(item);
    const seen = new Map<string, number>();
    for (const fault of faults) seen.set(keyOf(fault), (seen.get(keyOf(fault)) ?? 0) + 1);
    return faults.map(({ id, name, ...fault }) => ({
      native_id: String(id),
      url: FAULTS,
      title: name,
      fields: { ...fault, namesake: (seen.get(keyOf({ name, places: fault.places })) ?? 0) > 1 },
    }));
  },

  emit(record) {
    const { class: word, places, age, sense, namesake } = fieldsSchema.parse(record.fields);
    const name = record.title ?? '';
    const where = places
      .map((place) => place.replace('WA Offshore', 'off Washington'))
      .join(' and ');
    const fault = inSentence(name);
    const number = namesake ? `, no. ${record.native_id}` : '';
    return listedFacts({
      key: `us-fault:${record.native_id}`,
      title: `${MANY.test(name) ? 'Have' : 'Has'} ${fault} (${where}${number}) moved in the past 1.6 million years?`,
      names: [name],
      label: 'The fault',
      question: `Is there good evidence that movement of the Earth’s crust made ${fault}, and that it moved in the past 1.6 million years? That is how geologists tell which faults could cause an earthquake.`,
      subfield: 'own:earthquakes',
      tier: 'empirical',
      value: readStatus(CLASSES, word),
      word: `Class ${word}`,
      url: record.url,
      article: record.url,
      facts: [
        { name: 'State', value: where },
        ...(sense ? [{ name: 'Kind of movement', value: sense.replace('; ', ', ') }] : []),
        ...(age ? [{ name: 'Latest known movement', value: AGES[age] }] : []),
        { name: 'Number in the database', value: record.native_id },
      ],
    });
  },

  shapeOf: listOf,
  guards: { minRecords: 1600, maxChangePct: 5, maxGonePct: 5 },
});
