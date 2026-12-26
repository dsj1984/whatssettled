import { z } from 'zod';
import { nameActor } from './actors.ts';
import { defineAdapter } from './define.ts';
import type { SourceManifest } from './manifest.ts';
import { readStatus } from './record.ts';
import type { Adapter, RawItem } from './types.ts';
import { listedFacts } from './wikipedia.ts';

/** What the reports of expert panels share. A panel weighs the studies and says how sure it is. */

/** How sure a panel is, in our words. "Open" means that it could not answer. */
export type Rating = 'assessed_high' | 'assessed_medium' | 'assessed_low' | 'stated_open';

const statementSchema = z.strictObject({
  /** What the panel looked at, as a question in our words. */
  title: z.string().endsWith('?'),
  topic: z.string().min(1),
  /** The code of a subfield, or one of our own parts. */
  subfield: z.string().regex(/^(?:\d{4}|own:[a-z-]+)$/),
  /** As the report writes it, such as "Moderate". */
  grade: z.string().min(1),
  /** The sentence of the report, which can also say that there is no effect. */
  finding: z.string().min(1).optional(),
});

const reportSchema = z.strictObject({
  report: z.string().min(1),
  published: z.iso.date(),
  url: z.httpUrl(),
  /** By a name that is part of the key of a page. */
  statements: z.record(z.string().regex(/^[a-z0-9-]+$/), statementSchema),
});

const fieldsSchema = statementSchema
  .omit({ title: true })
  .extend(reportSchema.omit({ statements: true }).shape);

const reportOf = (item: RawItem) => reportSchema.parse(JSON.parse(item.body));

export interface AssessmentSource extends Pick<Adapter, 'guards' | 'parserVersion'> {
  readonly manifest: SourceManifest;
  /** Each grade of the panel. One that is missing here stops the run. */
  readonly grades: Readonly<Record<string, Rating>>;
}

/** An adapter for one report, copied into this repository. */
export function defineAssessmentAdapter({ grades, ...source }: AssessmentSource) {
  const { id, name, license } = source.manifest;
  return defineAdapter({
    ...source,

    parse(item) {
      const { statements, ...about } = reportOf(item);
      return Object.entries(statements).map(([place, { title, ...statement }]) => ({
        native_id: place,
        url: about.url,
        title,
        fields: { ...about, ...statement },
      }));
    },

    emit(record) {
      const { topic, subfield, grade, finding, report, published, url } = fieldsSchema.parse(
        record.fields,
      );
      const facts = listedFacts({
        key: `${id}:${record.native_id}`,
        title: record.title ?? '',
        label: 'The conclusion',
        question: null,
        subfield,
        tier: 'empirical',
        value: readStatus(grades, grade),
        word: grade,
        url,
        article: url,
        on: published,
        saidBy: nameActor(name, 'organization'),
        facts: [
          { name: 'Subject', value: topic },
          { name: 'Evidence, as the report grades it', value: grade },
          { name: 'Report', value: report, url },
        ],
      });
      if (!finding) return facts;
      // A rating is of a sentence, and some of them say that there is no link.
      return {
        ...facts,
        statements: facts.statements?.map((statement) => ({
          ...statement,
          body: finding,
          license_spdx: license.spdx,
        })),
      };
    },

    shapeOf: (item) => [reportOf(item)],
  });
}
