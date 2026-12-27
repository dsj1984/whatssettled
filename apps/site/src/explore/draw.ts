import type { ExploreResult } from './catalog.ts';
import { type ExploreState, hrefOf } from './state.ts';
import {
  chipsHtml,
  count,
  crumbHtml,
  familyFacets,
  fieldFacets,
  pagerHtml,
  rowHtml,
  statusFacets,
  withFacets,
} from './view.ts';

/** What a list page shows, as text and HTML by the ID of the element that holds it. */
export interface Drawn {
  text: Record<'explore-title' | 'explore-note' | 'explore-count', string>;
  html: Record<
    | 'explore-crumb'
    | 'explore-chips'
    | 'explore-rows'
    | 'explore-pages'
    | 'facet-field'
    | 'facet-group'
    | 'facet-status'
    | 'facet-with',
    string
  >;
}

/** The browser and the build both draw a filtered list with this, so they always agree. */
export function draw(asked: ExploreState, result: ExploreResult): Drawn {
  const state = { ...asked, page: result.page };
  const { name, text } = result.heading;
  const pages = pagerHtml(result.page, result.pages, (page) => hrefOf({ ...state, page }));
  return {
    text: {
      'explore-title': name,
      'explore-note': text,
      'explore-count':
        state.q && result.total === 0
          ? `No problem matches “${state.q}”${result.isNear ? '' : ' with these filters'}. That does not mean it is open or unknown.`
          : result.isNear
            ? `No problem has all of “${state.q}”. The closest ones are below.`
            : `${count(result.total)} ${result.total === 1 ? 'problem' : 'problems'}`,
    },
    html: {
      'explore-crumb': crumbHtml(state, result.fields),
      'explore-chips': chipsHtml(state, result.fields, result.ring, result.kind, result.evidence),
      'explore-rows': result.rows.map(rowHtml).join(''),
      'explore-pages': pages && `<nav aria-label="Pages">${pages}</nav>`,
      'facet-field': fieldFacets(state, result.fields),
      'facet-group': familyFacets(state, result.emptyStatuses),
      'facet-status': statusFacets(state, result.emptyStatuses),
      'facet-with': withFacets(state),
    },
  };
}
