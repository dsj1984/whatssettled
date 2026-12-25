import type { AreaSlug } from './area-names.ts';
import { AREAS } from './areas.ts';
import type { DataInfo, SiteIndex } from './dataset.ts';
import { fieldGroups } from './lists.ts';
import { type SourceCheck, sourceChecks } from './page-dates.ts';
import { perIndex } from './per-index.ts';

export interface AreaMenu {
  slug: AreaSlug;
  name: string;
  /** Problems in any of its fields, each counted once. */
  count: number;
  /** Fields with at least one problem, largest first. */
  fields: { id: string; name: string; count: number }[];
}

export const areaMenu = perIndex((index): AreaMenu[] => {
  const wholes = fieldGroups(index).filter(({ filter }) => !filter.field?.includes('/'));
  return AREAS.map(({ slug, name, fields }) => {
    const own = wholes.filter(({ filter }) => fields.includes(filter.field ?? ''));
    return {
      slug,
      name,
      count: new Set(own.flatMap((group) => group.problems)).size,
      fields: own.map((group) => ({
        id: group.filter.field ?? '',
        name: group.name,
        count: group.problems.length,
      })),
    };
  }).filter((area) => area.fields.length > 0);
});

/** Facts about the dataset as a whole, printed on every page. */
export interface SiteInfo extends DataInfo {
  /** False until a source that records claimed proofs has been read. */
  hasClaims: boolean;
  /** The fields in the header. */
  menu: AreaMenu[];
  /** By source ID. A problem page names its sources and finds their dates here. */
  checks: Record<string, SourceCheck>;
}

export function siteInfo(index: SiteIndex): SiteInfo {
  const { asOf, sample, hasClaims } = index;
  return { asOf, sample, hasClaims, menu: areaMenu(index), checks: sourceChecks(index) };
}
