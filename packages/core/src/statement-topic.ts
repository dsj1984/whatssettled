import { z } from 'zod';

const topicEntry = z.strictObject({
  name: z.string().trim().min(1),
  /** What the source says about it, or the names that belong under it. */
  text: z.string().trim().min(1).optional(),
  /** The end of its address, after `base`. */
  at: z.string().min(1).optional(),
});

/**
 * For a page about a topic instead of one question, such as a family of animals. A source with
 * hundreds of thousands of small entries would bury everything else if each had a page. They
 * are listed here, on the page of the topic that they belong to.
 */
export const statementTopic = z.strictObject({
  /** The heading over the lists. */
  title: z.string().min(1),
  /** What the lists leave out, or how to read them. */
  note: z.string().min(1).optional(),
  /** The start of the addresses of the entries. */
  base: z.url({ protocol: /^https$/ }).optional(),
  /** Whether a search for the exact name of an entry leads to this page. */
  findable: z.boolean().default(false),
  /** Empty when there is nothing to list, such as a family without a species in doubt. */
  lists: z.array(
    z.strictObject({
      /** What its entries have in common, such as "Yes: 616 languages". */
      name: z.string().min(1),
      entries: z.array(topicEntry).min(1),
    }),
  ),
});
export type StatementTopic = z.output<typeof statementTopic>;
export type StatementTopicInput = z.input<typeof statementTopic>;

/** Kept as `topic` in the context of a wording. Null for a page about one question. */
export function topicOf(context: Readonly<Record<string, unknown>>): StatementTopic | null {
  return context.topic === undefined ? null : statementTopic.parse(context.topic);
}
