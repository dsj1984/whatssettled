import type { Problem } from '@whatssettled/core';
import { SERIES, type SeriesSlug } from '../explore/series.ts';
import type { SiteIndex } from './dataset.ts';

const SOURCES: Readonly<Record<string, SeriesSlug>> = {
  gwosc: 'detections',
  'ias-gravitational-waves': 'detections',
  'nasa-exoplanets': 'planets',
  'exoplanet-eu': 'planets',
  'particle-data-group': 'particles',
  gencc: 'genes',
  'mammal-diversity': 'species',
  itis: 'species',
  'smithsonian-volcanoes': 'volcanoes',
  uniprot: 'proteins',
};

/** The place of its kind in SERIES plus one, or 0 for a page that is not one of many. */
export function seriesOf(index: SiteIndex, problem: Problem): number {
  const positions = (index.statementsByProblem.get(problem.id) ?? []).flatMap(
    (s) => index.positionsByStatement.get(s.id) ?? [],
  );
  // Something that another list names too, such as a prize, is known for more than this.
  const kinds = new Set(positions.map((p) => SOURCES[p.source_id]));
  const [kind] = kinds;
  return kinds.size === 1 && kind ? SERIES.findIndex(({ slug }) => slug === kind) + 1 : 0;
}
