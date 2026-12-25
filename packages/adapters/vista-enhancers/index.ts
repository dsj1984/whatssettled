import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const elementSchema = z.object({
  /** The first two letters say whether the DNA came from a human or a mouse. */
  name: z.string().regex(/^(hs|mm)\d+$/),
  chrom: z.string().regex(/^chr[\dXY]+$/),
  // The table counts from 0, and people count from 1.
  chromStart: z.int().nonnegative(),
  chromEnd: z.int().positive(),
  patternExpression: z.string().min(1),
});

const trackSchema = z.object({
  itemsReturned: z.int(),
  vistaEnhancersBb: z.array(elementSchema),
});

const fieldsSchema = z.object({
  chromosome: z.string(),
  start: z.int(),
  end: z.int(),
  /** Where in the embryo it switched a gene on. Empty when it did so nowhere. */
  seen: z.array(z.string()),
});

const NOWHERE = 'Negative';

function elementsIn(item: RawItem) {
  const { itemsReturned, vistaEnhancersBb: elements } = trackSchema.parse(JSON.parse(item.body));
  if (elements.length !== itemsReturned)
    throw new Error(`UCSC sent ${elements.length} of ${itemsReturned} stretches of DNA`);
  return elements;
}

/** Parts of the embryo, without the word that stands for no result. */
function placesOf(pattern: string): string[] {
  const places = pattern.split(',').map((place) => place.trim());
  if (!places.includes(NOWHERE)) return places;
  if (places.length > 1) throw new Error(`"${pattern}" says both yes and no`);
  return [];
}

const count = (value: number) => value.toLocaleString('en-US');

/**
 * Stretches of DNA that make no protein, each put into mouse embryos to see whether it switches
 * a gene on. One that did not may still work at another age, so it is "not found", never "refuted".
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    elementsIn(item).map(({ name, chrom, chromStart, chromEnd, patternExpression }) => ({
      native_id: name,
      url: `https://enhancer.lbl.gov/vista/element?vistaId=${name}`,
      title: name,
      fields: {
        chromosome: chrom.slice('chr'.length),
        start: chromStart + 1,
        end: chromEnd,
        seen: placesOf(patternExpression),
      },
    })),

  emit(record) {
    const { chromosome, start, end, seen } = fieldsSchema.parse(record.fields);
    const name = record.native_id;
    const animal = name.startsWith('hs') ? 'Human' : 'Mouse';
    return listedFacts({
      key: `enhancer:${name}`,
      title: `Does the DNA stretch ${name} switch genes on?`,
      names: [name],
      label: 'The stretch of DNA',
      question: `Most DNA makes no protein, and some of it works as a switch for genes. Does this stretch of ${animal.toLowerCase()} DNA switch a gene on in an embryo?`,
      subfield: 'own:gene-regulation',
      tier: 'empirical',
      value: seen.length > 0 ? 'confirmed' : 'not_replicated',
      word: seen.length > 0 ? seen.join(', ') : NOWHERE,
      url: record.url,
      article: record.url,
      facts: [
        { name: 'How it was tested', value: 'In mouse embryos, beside a gene that makes a dye' },
        ...(seen.length > 0
          ? [{ name: 'Where it switched the gene on', value: seen.join(', ') }]
          : [{ name: 'What the test leaves open', value: 'It may work at another age' }]),
        { name: 'DNA from', value: animal },
        {
          name: 'Place in the human genome',
          value: `Chromosome ${chromosome}, letters ${count(start)} to ${count(end)} (hg38)`,
        },
      ],
    });
  },

  shapeOf: elementsIn,
  guards: { minRecords: 3500, maxChangePct: 10, maxGonePct: 5 },
});
