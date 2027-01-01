import { type ListLeads, listLeadsSchema } from '@whatssettled/core';
import { StateFile } from '@whatssettled/explain';

export const leadState = new StateFile<ListLeads>('list-leads.json', listLeadsSchema, () => ({
  searched_at: null,
  after: null,
  leads: [],
}));
